// HL7 v2: message reading/writing, MLLP over a real socket, messages sent out, lab results taken in, one hospital never touching another.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import net from "net";
import pg from "pg";
import jwt from "jsonwebtoken";
import { parse, get, build, frame, unframe, esc, unesc, readResult, ackResult, ack } from "../../utils/hl7.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("HL7-01 messages, escaping and framing", () => {
  assert.equal(unesc(esc("a|b^c&d~e\\f")), "a|b^c&d~e\\f");
  const m = build("A04", { facility: "HOSP1", control: "C1", patient: { umr_no: "U1", first_name: "Meena", last_name: "Rao", gender: "Female", date_of_birth: "1990-05-05", phone: "9876500044" } });
  const p = parse(m);
  assert.deepEqual([get(p.seg("MSH"), 9, 1), get(p.seg("MSH"), 9, 2), get(p.seg("MSH"), 10), get(p.seg("MSH"), 4)], ["ADT", "A04", "C1", "HOSP1"]);
  assert.deepEqual([get(p.seg("PID"), 3, 1), get(p.seg("PID"), 5, 1), get(p.seg("PID"), 5, 2), get(p.seg("PID"), 7), get(p.seg("PID"), 8)], ["U1", "Rao", "Meena", "19900505", "F"]);
  const adm = parse(build("A03", { facility: "H", control: "C2", patient: { umr_no: "U1", first_name: "M" }, admission: { admission_id: 5, admission_number: "ADM5", admission_time: "2026-12-01T10:00:00Z", discharge_time: "2026-12-03T09:30:00Z" } }));
  assert.deepEqual([get(adm.seg("PV1"), 19), get(adm.seg("PV1"), 44), get(adm.seg("PV1"), 45)], ["ADM5", "20261201100000", "20261203093000"]);
  const o = parse(build("O01", { facility: "H", control: "C3", patient: { umr_no: "U1", first_name: "M" }, order: { order_id: 42, test_id: 7, test_name: "CBC", priority: "urgent", created_at: "2026-12-01T10:00:00Z" } }));
  assert.deepEqual([get(o.seg("OBR"), 2), get(o.seg("OBR"), 4, 2), get(o.seg("OBR"), 5)], ["42", "CBC", "S"]);
  // two messages arriving in three pieces
  const bytes = Buffer.concat([frame(m), frame(adm.segments.map((s) => s.name === "MSH" ? s.f.slice(1).join("|").replace(/^\|/, "MSH|") : s.f.join("|")).join("\r") + "\r")]);
  let [got, rest] = unframe(bytes.subarray(0, 40)); assert.equal(got.length, 0);
  [got, rest] = unframe(Buffer.concat([rest, bytes.subarray(40, 300)])); [got] = unframe(bytes); assert.equal(got.length, 2);
  assert.throws(() => parse("hello"), /Not an HL7/);
  const r = readResult(parse("MSH|^~\\&|LAB|F1|||20261201||ORU^R01|X1|P|2.5\rPID|1||U1^^^X^MR||Rao^Meena\rOBR|1|42||7^CBC\rOBX|1|NM|HGB^Haemoglobin||10.2|g/dL|12-16|L|||F\rOBX|2|NM|WBC^Total WBC||7400|cells/uL|4000-11000|N|||F\r"));
  assert.deepEqual([r.umr, r.orderId, r.testName, r.results.length, r.results[0].flag, r.results[0].unit], ["U1", "42", "CBC", 2, "L", "g/dL"]);
  assert.deepEqual(ackResult(ack(parse(m), "AE", "no")), { code: "AE", text: "no" });
});

await resetDb();
const PORT = 6197;
const server = await startServer({ extraEnv: { HL7_PORT: String(PORT), HL7_SYNC_SECONDS: "0" } });
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(q, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function hosp(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ad", admin_last_name: "Min" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { h: made.data.data.hospital.id, token: (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token };
}
const A = await hosp("Hl7 Hospital A", "ha@example.test"), B = await hosp("Hl7 Hospital B", "hb@example.test");
const patient = async (T, first) => { const p = await api("POST", "/api/patients", { token: T.token, body: { hospital_id: T.h, FirstName: first, LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500077" } }); return p.data.patient?.patient_id ?? p.data.data?.patient_id; };

// a receiving system we can watch and tell what to answer
const seen = []; let reply = "AA";
const far = net.createServer((sock) => { let b = Buffer.alloc(0); sock.on("data", (d) => { const [ms, rest] = unframe((b = Buffer.concat([b, d]))); b = rest; for (const m of ms) { seen.push(m); sock.write(frame(ack(parse(m), reply, reply === "AA" ? "" : "nope"))); } }); });
await new Promise((r) => far.listen(0, "127.0.0.1", r));
after(() => far.close());
const farPort = far.address().port;

const send = (msg) => new Promise((resolve, reject) => { const s = net.connect({ host: "127.0.0.1", port: PORT }); let b = Buffer.alloc(0); s.on("connect", () => s.write(frame(msg))); s.on("data", (d) => { const [ms] = unframe((b = Buffer.concat([b, d]))); if (ms.length) { s.end(); resolve(ackResult(ms[0])); } }); s.on("error", reject); });
const oru = (facility, umr, order, flag = "L") => `MSH|^~\\&|LAB|${facility}|HEALTHXP|X|20261201||ORU^R01|R${Date.now()}|P|2.5\rPID|1||${umr}^^^X^MR||Rao^Meena\rOBR|1|${order}||7^CBC\rOBX|1|NM|HGB^Haemoglobin||10.2|g/dL|12-16|${flag}|||F\rOBX|2|NM|WBC^Total WBC||7400|cells/uL|4000-11000|N|||F\r`;

test("HL7-02 settings: validation, unique facility name, admin only", async () => {
  const put = (T, body) => api("PUT", "/api/hl7/settings", { token: T.token, body });
  assert.equal((await put(A, { facility: "x" })).status, 400);
  assert.equal((await put(A, { facility: "HOSP_A", out_host: "127.0.0.1" })).status, 400, "address without a port");
  assert.equal((await put(A, { facility: "HOSP_A", out_host: "127.0.0.1", out_port: 99999 })).status, 400);
  const clerk = jwt.sign({ id: 9, hospital_id: A.h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
  assert.equal((await api("GET", "/api/hl7/settings", { token: clerk })).status, 403, "staff who are not admins are refused");
  assert.equal((await put(B, { facility: "HOSP_B" })).status, 200);
  assert.equal((await put(A, { facility: "HOSP_B" })).status, 409, "another hospital already has that name");
  assert.equal((await put(A, { facility: "HOSP_A" })).status, 200);
  assert.equal((await api("POST", "/api/hl7/sync", { token: A.token })).status, 400, "no address yet");
  const s = await api("GET", "/api/hl7/settings", { token: A.token }); assert.equal(s.data.data.facility, "HOSP_A"); assert.equal(s.data.listener_port, PORT);
});

test("HL7-03 out: new records go to the other system once; a refusal is logged and retried", async () => {
  assert.equal((await api("PUT", "/api/hl7/settings", { token: A.token, body: { facility: "HOSP_A", out_host: "127.0.0.1", out_port: farPort } })).status, 200);
  const old = await sql("SELECT COUNT(*) FROM patients WHERE hospital_id=$1", [A.h]); assert.equal(old.rows[0].count, "0");
  const pid = await patient(A, "Meena"), umr = (await sql("SELECT umr_no FROM patients WHERE patient_id=$1", [pid])).rows[0].umr_no;
  await sql("INSERT INTO admissions (admission_id, hospital_id, patient_id, admission_number, admission_time, status) VALUES (1,$1,$2,'ADM1',NOW(),'Admitted')", [A.h, pid]);
  await sql("INSERT INTO investigation_orders (order_id, hospital_id, test_id, patient_id, umr_no, test_type, test_name, status) VALUES (501,$1,7,$2,$3,'lab','CBC','pending'), (502,$1,0,$2,$3,'xray','Chest','pending')", [A.h, pid, umr]);
  const first = await api("POST", "/api/hl7/sync", { token: A.token });
  assert.deepEqual(first.data.data, { sent: 3, failed: 0 }); // A04, A01, O01 (the x-ray is not a lab order)
  const types = seen.map((m) => get(parse(m).seg("MSH"), 9, 1) + "^" + get(parse(m).seg("MSH"), 9, 2)).sort();
  assert.deepEqual(types, ["ADT^A01", "ADT^A04", "ORM^O01"]);
  assert.equal(get(parse(seen.find((m) => m.includes("ORM^O01"))).seg("OBR"), 2), "501");
  assert.deepEqual((await api("POST", "/api/hl7/sync", { token: A.token })).data.data, { sent: 0, failed: 0 }, "nothing is sent twice");
  await sql("UPDATE admissions SET discharge_time=NOW(), status='Discharged' WHERE admission_id=1");
  reply = "AE";
  assert.deepEqual((await api("POST", "/api/hl7/sync", { token: A.token })).data.data, { sent: 0, failed: 1 });
  reply = "AA";
  assert.deepEqual((await api("POST", "/api/hl7/sync", { token: A.token })).data.data, { sent: 1, failed: 0 }, "the refused one is retried");
  assert.ok(seen.some((m) => m.includes("ADT^A03")));
  const log = (await api("GET", "/api/hl7/log", { token: A.token })).data.data;
  assert.ok(log.some((l) => l.status === "failed" && /nope/.test(l.detail))); assert.ok(log.filter((l) => l.status === "sent").length === 4);
  assert.equal((await api("GET", "/api/hl7/log", { token: B.token })).data.data.length, 0, "B sees none of A's log");
  // a dead address fails cleanly
  await api("PUT", "/api/hl7/settings", { token: B.token, body: { facility: "HOSP_B", out_host: "127.0.0.1", out_port: 1 } });
  await patient(B, "Zoya");
  const dead = await api("POST", "/api/hl7/sync", { token: B.token }); assert.deepEqual(dead.data.data, { sent: 0, failed: 1 });
});

test("HL7-04 in: a lab result is filed against the open order, once, for the right hospital only", async () => {
  const pid = (await sql("SELECT patient_id, umr_no FROM patients WHERE hospital_id=$1 LIMIT 1", [A.h])).rows[0];
  await sql("INSERT INTO master_lab_tests (test_id, hospital_id, test_name) VALUES (9007,$1,'CBC')", [A.h]);
  await sql("INSERT INTO investigation_orders (order_id, hospital_id, test_id, patient_id, umr_no, test_type, test_name, status) VALUES (601,$1,9007,$2,$3,'lab','CBC','pending')", [A.h, pid.patient_id, pid.umr_no]);
  assert.equal((await send(oru("NOBODY", pid.umr_no, 601))).code, "AR", "unknown facility");
  assert.equal((await send(oru("HOSP_B", pid.umr_no, 601))).code, "AE", "B cannot file against A's patient");
  assert.equal((await send(oru("HOSP_A", "NOPE-1", 601))).code, "AE");
  assert.equal((await send("MSH|^~\\&|X|HOSP_A|||20261201||ADT^A08|Z1|P|2.5\rPID|1||U1\r")).code, "AR", "only results are taken in");
  assert.equal((await send("garbage")).code, "AR");
  const ok = await send(oru("HOSP_A", pid.umr_no, 601)); assert.equal(ok.code, "AA", ok.text + server.log.slice(-500));
  const row = (await sql("SELECT * FROM lab_test_result_entry WHERE test_order_id=601")).rows[0];
  assert.deepEqual([row.result_data.Haemoglobin.value, row.result_data.Haemoglobin.result, row.result_data["Total WBC"].result, row.ranges_data.Haemoglobin, row.umr_no], ["10.2", "abnormal", "normal", "12-16", pid.umr_no]);
  assert.equal((await sql("SELECT status FROM investigation_orders WHERE order_id=601")).rows[0].status, "completed");
  const again = await send(oru("HOSP_A", pid.umr_no, 601)); assert.equal(again.code, "AE"); assert.match(again.text, /already recorded/);
  assert.ok((await api("GET", "/api/hl7/log", { token: A.token })).data.data.some((l) => l.direction === "in" && l.status === "filed"));
  // without an order number it matches the open order by test name
  await sql("INSERT INTO investigation_orders (order_id, hospital_id, test_id, patient_id, umr_no, test_type, test_name, status) VALUES (602,$1,9007,$2,$3,'lab','CBC','pending')", [A.h, pid.patient_id, pid.umr_no]);
  assert.equal((await send(oru("HOSP_A", pid.umr_no, "", "N"))).code, "AA"); assert.equal((await sql("SELECT status FROM investigation_orders WHERE order_id=602")).rows[0].status, "completed");
});
