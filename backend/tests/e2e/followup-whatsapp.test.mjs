// The follow-up reminder goes the day before the date set at discharge, under Autopilot, once. WhatsApp is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa, token, staffToken, hospital;
const sent = [], ids = {};
const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const db = async (sql, args, replica) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  if (replica) await c.query("set session_replication_role = replica"); // skip the admission and case sheet rows this test does not need
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
const staff = (method, path, body) => api(method, path, { token: staffToken, body });
const settle = () => new Promise((r) => setTimeout(r, 800));
const hhmm = (hours) => new Date(Date.now() + hours * 3600e3).toTimeString().slice(0, 5);
const remind = () => promisify(execFile)(process.execPath, ["-e", 'import("./services/followUpNotify.js").then((m) => m.sendFollowUpReminders()).then(() => process.exit(0))'], {
  cwd: new URL("../..", import.meta.url), // a separate process: loading the database module there would keep this run open
  env: { ...process.env, ...env, DATABASE_URL: url, WHATSAPP_API_URL: "http://localhost:6195/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_FOLLOWUP_TEMPLATE: "followup_reminder" },
});
const setAutopilot = async (job, enabled, mode, quiet = ["00:00", "00:00"]) =>
  assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled, mode, quiet_from: quiet[0], quiet_to: quiet[1] })).status, 200);
const logs = async () => (await staff("GET", "/api/autopilot/log")).data;
const discharge = (patient, date) => db(
  "insert into discharge_summaries (hospital_id, patient_id, casesheet_id, admission_id, follow_up_required, follow_up_date) values ($1,$2,1,1,true,$3) returning summary_id",
  [hospital, patient, date], true);

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6195);
  await resetDb();
  server = await startServer();
  token = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: "Fu Hospital", email: "fu.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000501", admin_first_name: "A", admin_last_name: "B", address: "1 Road" } });
  hospital = h.data.data.hospital.id;
  staffToken = (await api("POST", "/api/auth/login", { body: { email: "fu.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
  for (const [k, phone] of [["yes", "9000000511"], ["no", "9000000522"]]) {
    const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone } });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number = '9000000511'");
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

test("follow-up reminder follows Autopilot: off, preview, quiet hours, then live and only once, to opted-in patients only", async () => {
  const tomorrow = new Date(Date.now() + 86400e3).toLocaleDateString("en-CA");
  const yes = (await discharge(ids.yes, tomorrow))[0].summary_id;
  await discharge(ids.no, tomorrow);
  await discharge(ids.yes, "2030-01-01"); // not due tomorrow

  await remind(); await settle();
  assert.equal(sent.length, 0, "Autopilot is off, nothing may go out");

  await setAutopilot("all", true, "live");
  await setAutopilot("followup_reminder", true, "preview");
  await remind(); await remind(); await settle();
  assert.equal(sent.length, 0, "preview sends nothing");
  assert.equal((await logs()).filter((l) => l.action === "would_send").length, 1, "preview says so once, for the opted-in patient only");

  await setAutopilot("followup_reminder", true, "live", [hhmm(-1), hhmm(1)]);
  await remind(); await settle();
  assert.equal(sent.length, 0, "quiet hours hold it back");

  await setAutopilot("followup_reminder", true, "live");
  await remind(); await settle();
  assert.equal(sent.length, 1);
  const t = sent[0].messages.msg[0].richContent.conversation[0].template.whatsapp;
  assert.equal(t.element_name, "followup_reminder");
  assert.deepEqual(t.components[0].parameters.map((p) => p.text).slice(0, 2), ["yes", "Fu Hospital"]);
  assert.match(sent[0].messages.msg[0].to[0].number, /^919000000511$/);
  await remind(); await settle();
  assert.equal(sent.length, 1, "never twice");
  const done = (await logs()).filter((l) => l.action === "sent");
  assert.equal(done.length, 1);
  assert.equal(done[0].entity_id, yes);
});

test("a clinic visit's \"come back on\" date on the prescription is reminded the day before, once", async () => {
  const tomorrow = new Date(Date.now() + 86400e3).toLocaleDateString("en-CA");
  // the prescription saves the date
  await db("insert into opd_visits (visit_id, hospital_id, patient_id) values ('V-FU-1',$1,$2)", [hospital, ids.yes], true);
  const emp = (await db("select employee_id from employees where hospital_id = $1 limit 1", [hospital]))[0].employee_id;
  const saved = await api("POST", "/api/prescriptions", { token: staffToken, body: { hospital_id: hospital, visit_id: "V-FU-1", prescribed_by: emp, medicine: [{ drug_name: "Paracetamol" }], follow_up_date: tomorrow } });
  assert.equal(saved.status, 201, JSON.stringify(saved.data).slice(0, 300));
  assert.equal((await db("select follow_up_date::text d from prescriptions where visit_id = 'V-FU-1'"))[0].d, tomorrow);
  const before = sent.length;
  await remind(); await settle();
  assert.equal(sent.length, before + 1, "one reminder for the clinic visit");
  assert.match(sent.at(-1).messages.msg[0].to[0].number, /^919000000511$/);
  await remind(); await settle();
  assert.equal(sent.length, before + 1, "never twice");
});
