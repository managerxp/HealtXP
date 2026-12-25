// HL7 v2 for hospital machines and other systems.
//   out: every minute, new patients, admissions, discharges and lab orders are sent to the hospital's address (MLLP over TCP)
//   in:  a listener (HL7_PORT, off unless set) takes lab results (ORU^R01) and files them against the open lab order
// A message is matched to a hospital by its sending facility name (MSH-4), set on the HL7 settings page.
// ponytail: MLLP has no login, so keep HL7_PORT on a private network or VPN; the facility name is a label, not a password.
import net from "net";
import crypto from "crypto";
import pool from "../config/database.js";
import { tenant } from "../config/tenant.js";
import { frame, unframe, parse, get, build, ack, ackResult, readResult } from "../utils/hl7.js";

const log = (h, direction, type, control, status, detail) =>
  pool.query("INSERT INTO hl7_log (hospital_id, direction, message_type, control_id, status, detail) VALUES ($1,$2,$3,$4,$5,$6)", [h, direction, type, control, status, String(detail || "").slice(0, 500)]).catch(() => {});

// send one framed message and wait for the other side's acknowledgement
export const sendMllp = (host, port, msg, timeoutMs = 10000) => new Promise((resolve, reject) => {
  const sock = net.connect({ host, port }), t = setTimeout(() => { sock.destroy(); reject(new Error("No answer from the receiving system")); }, timeoutMs);
  let buf = Buffer.alloc(0);
  sock.on("connect", () => sock.write(frame(msg)));
  sock.on("data", (d) => { const [msgs] = unframe((buf = Buffer.concat([buf, d]))); if (msgs.length) { clearTimeout(t); sock.end(); resolve(msgs[0]); } });
  sock.on("error", (e) => { clearTimeout(t); reject(new Error(`Could not reach ${host}:${port} (${e.code || e.message})`)); });
});

// ---- out ----
const CONTROL = () => crypto.randomBytes(6).toString("hex");
async function sendOne(s, kind, entity, data) {
  const control = CONTROL(), msg = build(kind, { ...data, control, facility: s.facility || `HOSPITAL${s.hospital_id}` });
  const type = kind === "O01" ? "ORM^O01" : `ADT^${kind}`;
  try {
    const a = ackResult(await sendMllp(s.out_host, s.out_port, msg));
    if (!["AA", "CA"].includes(a.code)) throw new Error(`The other system refused it (${a.code} ${a.text})`);
    await pool.query("INSERT INTO hl7_sent (hospital_id, kind, entity_id) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING", [s.hospital_id, kind, String(entity)]);
    await log(s.hospital_id, "out", type, control, "sent", `${kind} ${entity}`);
    return { ok: true };
  } catch (e) { await log(s.hospital_id, "out", type, control, "failed", `${kind} ${entity}: ${e.message}`); return { ok: false, error: e.message }; }
}

const PAT = `p.patient_id, p.umr_no, p.first_name, p.last_name, p.gender, p.date_of_birth, (SELECT c.phone_number FROM communication c WHERE c.contact_id=p.contact_id) AS phone`;
const ADM = `a.admission_id, a.admission_number, a.admission_time, a.discharge_time, a.bed_id::text AS bed, (SELECT TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) FROM employees e WHERE e.employee_id=a.doctor_id) AS doctor`;
const unsent = (kind, key) => `NOT EXISTS (SELECT 1 FROM hl7_sent s WHERE s.hospital_id=$1 AND s.kind='${kind}' AND s.entity_id=${key}::text)`;

// what is new since the settings were saved and not yet sent; stops at the first failure so a dead address is tried once a minute, not once a message
export async function syncHospital(s) {
  if (!s.out_host || !s.out_port) return { sent: 0, failed: 0 };
  const h = s.hospital_id, since = s.enabled_at || new Date(), q = (sql, v = []) => pool.query(sql, [h, since, ...v]).then((r) => r.rows);
  const jobs = [
    ...(await q(`SELECT ${PAT} FROM patients p WHERE p.hospital_id=$1 AND p.created_at>$2 AND ${unsent("A04", "p.patient_id")} ORDER BY p.patient_id LIMIT 50`)).map((p) => ["A04", p.patient_id, { patient: p }]),
    ...(await q(`SELECT ${PAT}, ${ADM} FROM admissions a JOIN patients p ON p.patient_id=a.patient_id WHERE a.hospital_id=$1 AND a.created_at>$2 AND ${unsent("A01", "a.admission_id")} ORDER BY a.admission_id LIMIT 50`)).map((r) => ["A01", r.admission_id, { patient: r, admission: r }]),
    ...(await q(`SELECT ${PAT}, ${ADM} FROM admissions a JOIN patients p ON p.patient_id=a.patient_id WHERE a.hospital_id=$1 AND a.discharge_time>$2 AND ${unsent("A03", "a.admission_id")} ORDER BY a.admission_id LIMIT 50`)).map((r) => ["A03", r.admission_id, { patient: r, admission: r }]),
    ...(await q(`SELECT ${PAT}, o.order_id, o.test_id, o.test_name, o.priority, o.created_at FROM investigation_orders o JOIN patients p ON p.patient_id=o.patient_id WHERE o.hospital_id=$1 AND o.created_at>$2 AND o.test_type='lab' AND ${unsent("O01", "o.order_id")} ORDER BY o.order_id LIMIT 50`)).map((r) => ["O01", r.order_id, { patient: r, order: r }]),
  ];
  let sent = 0, failed = 0;
  for (const [kind, id, data] of jobs) {
    const r = await sendOne(s, kind, id, data);
    if (r.ok) sent++; else { failed++; break; }
  }
  return { sent, failed };
}
export const syncAll = async () => {
  for (const s of (await pool.query("SELECT * FROM hl7_settings WHERE out_host IS NOT NULL AND out_port IS NOT NULL")).rows) await syncHospital(s).catch((e) => console.error("HL7 sync:", e.message));
};
export function startSync() { if (process.env.HL7_SYNC_SECONDS !== "0") setInterval(syncAll, (Number(process.env.HL7_SYNC_SECONDS) || 60) * 1000).unref(); }

// ---- in ----
const refuse = (m, code, text, h, type, control) => (log(h, "in", type, control, "refused", text), ack(m, code, text));

export async function receive(raw) {
  let m;
  try { m = parse(raw); } catch (e) { return ack(null, "AR", e.message); }
  const msh = m.seg("MSH"), type = `${get(msh, 9, 1)}^${get(msh, 9, 2)}`, control = get(msh, 10), facility = get(msh, 4);
  const s = facility && (await pool.query("SELECT hospital_id FROM hl7_settings WHERE facility=$1", [facility])).rows[0];
  if (!s) return refuse(m, "AR", "Unknown sending facility. Set it on the HL7 settings page.", null, type, control);
  const h = s.hospital_id;
  if (type !== "ORU^R01") return refuse(m, "AR", `Only lab results (ORU^R01) are accepted, not ${type}`, h, type, control);
  try {
    const out = await tenant.run(h, () => fileResult(h, readResult(m)));
    await log(h, "in", type, control, "filed", out);
    return ack(m, "AA", out);
  } catch (e) { if (!e.expected) console.error("HL7 in:", e.message); return refuse(m, "AE", e.expected ? e.message : "Could not file the result", h, type, control); }
}

const no = (text) => Object.assign(new Error(text), { expected: true });
async function fileResult(h, r) {
  if (!r.umr) throw no("PID-3 (the patient's record number) is missing");
  if (!r.results.length) throw no("The result has no OBX lines with values");
  const orderId = /^\d+$/.test(r.orderId) ? Number(r.orderId) : null;
  const o = (await pool.query(`SELECT * FROM investigation_orders WHERE hospital_id=$1 AND umr_no=$2 AND test_type='lab' AND COALESCE(status,'')<>'completed'
    AND (($3::int IS NOT NULL AND order_id=$3) OR ($3::int IS NULL AND test_name ILIKE $4)) ORDER BY order_id DESC LIMIT 1`, [h, r.umr, orderId, r.testName || ""])).rows[0];
  if (!o) {
    const done = orderId && (await pool.query("SELECT 1 FROM lab_test_result_entry WHERE hospital_id=$1 AND test_order_id=$2", [h, orderId])).rows[0];
    throw no(done ? `A result is already recorded for order ${orderId}` : `No open lab order found for patient ${r.umr}${r.testName ? ` and test ${r.testName}` : ""}`);
  }
  const data = {}, ranges = {};
  for (const x of r.results) {
    data[x.name] = { value: x.value, ...(x.unit ? { unit: x.unit } : {}), result: !x.flag || x.flag === "N" ? "normal" : "abnormal" };
    if (x.range) ranges[x.name] = x.range;
  }
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query(`INSERT INTO lab_test_result_entry (test_order_id, test_id, patient_id, casesheet_id, visit_id, hospital_id, umr_no, result_data, ranges_data, remarks)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'Received over HL7')`, [o.order_id, o.test_id, o.patient_id, o.casesheet_id, o.visit_id, h, o.umr_no, JSON.stringify(data), JSON.stringify(ranges)]);
    await c.query("UPDATE investigation_orders SET status='completed', completed_at=NOW(), updated_at=NOW() WHERE order_id=$1 AND hospital_id=$2", [o.order_id, h]);
    await c.query("UPDATE lab_test_sample_collection SET status='completed' WHERE test_order_id=$1 AND hospital_id=$2", [o.order_id, h]);
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
  return `Filed ${r.results.length} values against order ${o.order_id}`;
}

export function startListener(port) {
  const server = net.createServer((sock) => {
    let buf = Buffer.alloc(0);
    sock.setTimeout(60000, () => sock.destroy());
    sock.on("error", () => {});
    sock.on("data", async (d) => {
      const [msgs, rest] = unframe((buf = Buffer.concat([buf, d])));
      buf = rest;
      for (const raw of msgs) sock.write(frame(await receive(raw).catch(() => ack(null, "AE", "Could not process the message"))));
    });
  });
  server.listen(port, () => console.log(`HL7 listener on port ${port}`));
  return server;
}
