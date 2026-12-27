// The "lab report ready" and feedback messages: right name, details and button, only with consent. WhatsApp is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa, hospital;
const sent = [], ids = {}, sheets = {};
const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const db = async (sql, args) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  await c.query("set session_replication_role = replica"); // only the columns these messages read
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
// a separate process: loading the database module here would keep this run open
const run = (code) => promisify(execFile)(process.execPath, ["-e", code + ".then(() => process.exit(0))"], {
  cwd: new URL("../..", import.meta.url),
  env: { ...process.env, ...env, DATABASE_URL: url, WHATSAPP_API_URL: "", WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_ID: "1", WHATSAPP_GRAPH_URL: "http://localhost:6193", WHATSAPP_REPORT_TEMPLATE: "", WHATSAPP_FEEDBACK_TEMPLATE: "", FRONTEND_URLS: "http://localhost:5180" },
});
const report = (who) => run(`import("./services/reportNotify.js").then((m) => m.notifyReportReady(${sheets[who]}, ${hospital}))`);
const feedback = (who) => run(`import("./services/feedback/feedbackService.js").then((m) => m.sendFeedbackLink({ patientId: ${ids[who]}, casesheetId: ${sheets[who]}, channel: "WHATSAPP" })).catch((e) => console.log(e.message))`);
const parts = (t) => [t.name, t.components[0].parameters.map((p) => p.text), t.components[1].parameters[0].text];

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.setHeader("content-type", "application/json"); res.end('{"messages":[{"id":"wamid.1"}]}'); });
  }).listen(6193);
  await resetDb();
  server = await startServer();
  const token = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: "Rf Hospital", email: "rf.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000901", admin_first_name: "A", admin_last_name: "B", address: "1 Road" } });
  hospital = h.data.data.hospital.id;
  for (const [k, phone] of [["yes", "9000000911"], ["no", "9000000922"]]) {
    const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone } });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
    sheets[k] = (await db("insert into casesheets (hospital_id, patient_id, status) values ($1,$2,'closed') returning casesheet_id", [hospital, ids[k]]))[0].casesheet_id;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number = '9000000911'");
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

test("lab report ready: hospital name and a portal button, only with consent", async () => {
  await report("no");
  assert.equal(sent.length, 0);
  await report("yes");
  assert.equal(sent.length, 1);
  assert.deepEqual(parts(sent[0].template), ["healthxp_report_ready_v1", ["yes", "Rf Hospital"], String(hospital)]);
});

test("feedback request: hospital name and a button with the link's code, only with consent", async () => {
  sent.length = 0;
  await feedback("no");
  assert.equal(sent.length, 0);
  await feedback("yes");
  assert.equal(sent.length, 1);
  const code = (await db("select token from feedback_tokens where casesheet_id = $1", [sheets.yes]))[0].token;
  assert.deepEqual(parts(sent[0].template), ["healthxp_feedback_v1", ["yes", "Rf Hospital"], code]);
  assert.equal((await db("select count(*)::int c from message_logs where casesheet_id = $1 and status = 'SENT'", [sheets.yes]))[0].c, 1);

  // the patient opens the button's link without signing in and sends their answers
  const form = await api("GET", `/api/feedback/${code}`);
  assert.equal(form.status, 200, JSON.stringify(form.data));
  const answers = { token: code, doctorRating: 5, staffRating: 4, cleanlinessRating: 5, waitingTimeRating: 3, overallRating: 5, recommend: true };
  const done = await api("POST", "/api/feedback/submit", { body: answers });
  assert.ok(done.status < 300, JSON.stringify(done.data));
  assert.equal((await db("select count(*)::int c from feedback where casesheet_id = $1 and hospital_id = $2", [sheets.yes, hospital]))[0].c, 1);
  assert.equal((await api("POST", "/api/feedback/submit", { body: answers })).status, 409, "only once");
});
