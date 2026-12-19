// Booking and cancelling an appointment sends a WhatsApp message, only to patients who opted in. WhatsApp is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa, token;
const sent = [], ids = {};
const call = (method, url, body) => api(method, url, { token, body });
const staff = (method, url, body) => api(method, url, { token: ids.staffToken, body });
const db = async (sql, args) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
const waited = async (n) => { for (let i = 0; i < 50 && sent.length < n; i++) await new Promise((r) => setTimeout(r, 100)); };

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6197);
  await resetDb();
  server = await startServer({ extraEnv: { WHATSAPP_API_URL: "http://localhost:6197/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_APPT_CONFIRM_TEMPLATE: "appt_confirmed", WHATSAPP_APPT_CANCEL_TEMPLATE: "appt_cancelled", WHATSAPP_APPT_REMINDER_TEMPLATE: "appt_reminder", WHATSAPP_APPT_REMINDER_1H_TEMPLATE: "appt_reminder_1h", AUTOMATION_KEY: "n8n-test-key-0123456789" } });
  token = await adminToken();
  const h = await call("POST", "/api/hospital-info", { country_id: 1, hospital_name: "Wa Hospital", email: "wa.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000001", admin_first_name: "A", admin_last_name: "B", address: "1 Road" });
  ids.hospital = h.data.data.hospital.id;
  const d = await call("POST", "/api/employees", { hospital_id: ids.hospital, firstName: "Doc", lastName: "Tester", gender: "Female", dob: "1985-01-01", role: "doctor", emailId: "wa.doc@example.test", phoneNumber: "9000000003", joiningDate: "2026-01-01", employmentType: "full-time" });
  ids.doctor = d.data.employee_id ?? d.data.data?.employee_id ?? Object.values(d.data).find((v) => v?.employee_id)?.employee_id;
  ids.slots = (await db("insert into doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) values ($1,'2027-01-15','10:00','10:30',1,'Available'),($1,'2027-01-15','10:30','11:00',2,'Available') returning slot_id", [ids.doctor])).map((r) => r.slot_id);
  for (const [k, phone] of [["yes", "9000000111"], ["no", "9000000222"]]) {
    const p = await call("POST", "/api/patients", { hospital_id: ids.hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number = '9000000111'");
  ids.staffToken = (await api("POST", "/api/auth/login", { body: { email: "wa.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

const book = (patient, slot) => call("POST", "/api/appointments", { emp_id: ids.doctor, patient_id: patient, slot_id: slot, hospital_id: ids.hospital, date: "2027-01-15" });
const params = (m) => m.messages.msg[0].richContent.conversation[0].template.whatsapp;

test("booking messages an opted-in patient with the doctor, date and time", async () => {
  assert.ok(ids.slots.length >= 2 && ids.yes, JSON.stringify(ids));
  const r = await book(ids.yes, ids.slots[0]);
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  ids.appt = r.data.data.appointment.appointment_id;
  await waited(1);
  assert.equal(sent.length, 1);
  const t = params(sent[0]);
  assert.equal(t.element_name, "appt_confirmed");
  assert.deepEqual(t.components[0].parameters.map((p) => p.text).slice(0, 3), ["yes", "Wa Hospital", "Dr Doc Tester"]);
  assert.match(sent[0].messages.msg[0].to[0].number, /^919000000111$/);
});

test("a patient who did not opt in gets nothing", async () => {
  assert.equal((await book(ids.no, ids.slots[1])).status, 201);
  await new Promise((r) => setTimeout(r, 1000));
  assert.equal(sent.length, 1);
});

test("cancelling messages the patient", async () => {
  assert.equal((await call("PUT", `/api/appointments/${ids.appt}/cancel`, {})).status, 200);
  await waited(2);
  assert.equal(params(sent[1]).element_name, "appt_cancelled");
});

test("the 24-hour reminder follows Autopilot: off, preview, quiet hours, then live and only once", async () => {
  const slot = (await db("insert into doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) values ($1,(now() + interval '23 hours 30 minutes')::date,(now() + interval '23 hours 30 minutes')::time,'23:59',9,'Available') returning slot_id", [ids.doctor]))[0].slot_id;
  const r = await call("POST", "/api/appointments", { emp_id: ids.doctor, patient_id: ids.yes, slot_id: slot, hospital_id: ids.hospital, date: new Date(Date.now() + 23.5 * 3600e3).toISOString().slice(0, 10) });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  await waited(3); // its confirmation
  const remind = () => promisify(execFile)(process.execPath, ["-e", 'import("./services/appointmentNotify.js").then((m) => m.sendDueReminders()).then(() => process.exit(0))'], {
    cwd: new URL("../..", import.meta.url), // a separate process: loading the database module there would keep this run open
    env: { ...process.env, ...env, DATABASE_URL: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href, WHATSAPP_API_URL: "http://localhost:6197/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_APPT_REMINDER_TEMPLATE: "appt_reminder" },
  });
  const settle = () => new Promise((r) => setTimeout(r, 800));
  const hhmm = (hours) => new Date(Date.now() + hours * 3600e3).toTimeString().slice(0, 5);
  const setAutopilot = async (job, enabled, mode, quiet = ["00:00", "00:00"]) =>
    assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled, mode, quiet_from: quiet[0], quiet_to: quiet[1] })).status, 200);
  const logs = async () => (await staff("GET", "/api/autopilot/log")).data;

  await remind(); await settle();
  assert.equal(sent.length, 3, "Autopilot is off, nothing may go out");

  await setAutopilot("all", true, "live");
  await setAutopilot("appointment_reminder", true, "preview");
  await remind(); await remind(); await settle();
  assert.equal(sent.length, 3, "preview sends nothing");
  assert.equal((await logs()).filter((l) => l.action === "would_send").length, 1, "preview says so once");

  await setAutopilot("appointment_reminder", true, "live", [hhmm(-1), hhmm(1)]);
  await remind(); await settle();
  assert.equal(sent.length, 3, "quiet hours hold it back");

  await setAutopilot("appointment_reminder", true, "live");
  await remind(); await waited(4);
  assert.equal(params(sent[3]).element_name, "appt_reminder");
  await remind(); await settle();
  assert.equal(sent.length, 4, "never twice");
  assert.equal((await logs()).filter((l) => l.action === "sent").length, 1);
});

test("n8n can run the 1-hour reminder: key needed, Autopilot obeyed, sent only once", async () => {
  const slot = (await db("insert into doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) values ($1,(now() + interval '1 hour')::date,(now() + interval '1 hour')::time,'23:59',10,'Available') returning slot_id", [ids.doctor]))[0].slot_id;
  const today = (await db("select (now() + interval '1 hour')::date::text as d"))[0].d;
  assert.equal((await call("POST", "/api/appointments", { emp_id: ids.doctor, patient_id: ids.yes, slot_id: slot, hospital_id: ids.hospital, date: today })).status, 201);
  const run = (job, key = "n8n-test-key-0123456789") => fetch(`http://localhost:6199/api/automation/run/${job}`, { method: "POST", headers: key ? { "x-automation-key": key } : {} });
  const count = () => sent.filter((m) => params(m).element_name === "appt_reminder_1h").length;
  assert.equal((await run("appointment_reminder_1h", "")).status, 401, "no key");
  assert.equal((await run("appointment_reminder_1h", "wrong-key-wrong-key-1")).status, 401, "wrong key");
  assert.equal((await run("nothing")).status, 404);
  assert.equal((await run("appointment_reminder_1h")).status, 200);
  assert.equal(count(), 0, "its own Autopilot switch is off");
  assert.equal((await staff("PUT", "/api/autopilot/appointment_reminder_1h", { enabled: true, mode: "live", quiet_from: "00:00", quiet_to: "00:00" })).status, 200);
  assert.equal((await run("appointment_reminder_1h")).status, 200);
  await new Promise((r) => setTimeout(r, 1000));
  assert.equal(count(), 1);
  await run("appointment_reminder_1h");
  await new Promise((r) => setTimeout(r, 800));
  assert.equal(count(), 1, "never twice");
});
