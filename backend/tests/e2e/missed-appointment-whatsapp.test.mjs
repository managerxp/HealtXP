// The missed-appointment note goes to opted-in patients who did not come, under Autopilot, once. WhatsApp is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa, token, staffToken, hospital, doctor;
const sent = [], ids = {};
const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const db = async (sql, args, replica) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  if (replica) await c.query("set session_replication_role = replica");
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
const staff = (method, path, body) => api(method, path, { token: staffToken, body });
const settle = () => new Promise((r) => setTimeout(r, 800));
const hhmm = (hours) => new Date(Date.now() + hours * 3600e3).toTimeString().slice(0, 5);
const run = () => promisify(execFile)(process.execPath, ["-e", 'import("./services/missedAppointmentNotify.js").then((m) => m.sendMissedAppointmentNotes()).then(() => process.exit(0))'], {
  cwd: new URL("../..", import.meta.url), // a separate process: loading the database module there would keep this run open
  env: { ...process.env, ...env, DATABASE_URL: url, WHATSAPP_API_URL: "http://localhost:6193/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_MISSED_APPT_TEMPLATE: "missed_appt" },
});
const setAutopilot = async (job, enabled, mode, quiet = ["00:00", "00:00"]) =>
  assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled, mode, quiet_from: quiet[0], quiet_to: quiet[1] })).status, 200);
const logs = async () => (await staff("GET", "/api/autopilot/log")).data;
let queue = 0;
// a booked appointment whose slot started `hoursAgo` hours ago
const book = async (patient, hoursAgo, status = "scheduled") => {
  const start = `(now() - interval '${hoursAgo} hours')`;
  const slot = (await db(`insert into doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) values ($1, ${start}::date, ${start}::time, '23:59', $2, 'Booked') returning slot_id`, [doctor, ++queue], true))[0].slot_id;
  return (await db(`insert into appointments (emp_id, patient_id, slot_id, hospital_id, appointment_date, overall_queue_no, doctor_queue_no, status) values ($1,$2,$3,$4, ${start}::date, $5, $5, $6) returning appointment_id`, [doctor, patient, slot, hospital, queue, status], true))[0].appointment_id;
};

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6193);
  await resetDb();
  server = await startServer();
  token = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: "Ma Hospital", email: "ma.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000701", admin_first_name: "A", admin_last_name: "B", address: "1 Road" } });
  hospital = h.data.data.hospital.id;
  staffToken = (await api("POST", "/api/auth/login", { body: { email: "ma.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
  const d = await api("POST", "/api/employees", { token, body: { hospital_id: hospital, firstName: "Doc", lastName: "Tester", gender: "Female", dob: "1985-01-01", role: "doctor", emailId: "ma.doc@example.test", phoneNumber: "9000000703", joiningDate: "2026-01-01", employmentType: "full-time" } });
  doctor = d.data.employee_id ?? d.data.data?.employee_id ?? Object.values(d.data).find((v) => v?.employee_id)?.employee_id;
  for (const [k, phone] of [["yes", "9000000711"], ["walkin", "9000000722"], ["no", "9000000733"]]) {
    const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone } });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number in ('9000000711','9000000722')");
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

test("missed-appointment note follows Autopilot and goes once, only to opted-in patients who really did not come", async () => {
  const missed = await book(ids.yes, 5);                  // slot 5 hours ago, nobody came
  await book(ids.no, 5);                                   // did not opt in
  await book(ids.walkin, 5);                               // came as a walk-in: has an OPD visit today
  await db("insert into opd_visits (visit_id, patient_id, hospital_id, visit_date) values ('V-WALKIN-1', $1, $2, now() - interval '5 hours')", [ids.walkin, hospital], true);
  await book(ids.yes, 1);                                  // slot only 1 hour ago: too soon
  await book(ids.yes, 5, "cancelled");                     // cancelled: not missed
  await book(ids.yes, 5, "checked_in");                    // came

  await run(); await settle();
  assert.equal(sent.length, 0, "Autopilot is off, nothing may go out");

  await setAutopilot("all", true, "live");
  await setAutopilot("missed_appointment", true, "preview");
  await run(); await run(); await settle();
  assert.equal(sent.length, 0, "preview sends nothing");
  const would = (await logs()).filter((l) => l.action === "would_send");
  assert.equal(would.length, 1, "preview names only the one patient who truly missed");
  assert.equal(would[0].entity_id, missed);

  await setAutopilot("missed_appointment", true, "live", [hhmm(-1), hhmm(1)]);
  await run(); await settle();
  assert.equal(sent.length, 0, "quiet hours hold it back");

  await setAutopilot("missed_appointment", true, "live");
  await run(); await settle();
  assert.equal(sent.length, 1);
  const t = sent[0].messages.msg[0].richContent.conversation[0].template.whatsapp;
  assert.equal(t.element_name, "missed_appt");
  assert.deepEqual(t.components[0].parameters.map((p) => p.text).slice(0, 2), ["yes", "Ma Hospital"]);
  assert.match(sent[0].messages.msg[0].to[0].number, /^919000000711$/);
  await run(); await settle();
  assert.equal(sent.length, 1, "never twice");
});
