// The "discharge summary ready" note goes after a summary is saved, under Autopilot, once. WhatsApp is faked.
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
const run = (portal = "https://portal.example.test/") => promisify(execFile)(process.execPath, ["-e", 'import("./services/dischargeNotify.js").then((m) => m.sendDischargeNotes()).then(() => process.exit(0))'], {
  cwd: new URL("../..", import.meta.url), // a separate process: loading the database module there would keep this run open
  env: { ...process.env, ...env, DATABASE_URL: url, WHATSAPP_API_URL: "http://localhost:6192/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_DISCHARGE_TEMPLATE: "discharge_ready", PORTAL_URL: portal },
});
const setAutopilot = async (job, enabled, mode, quiet = ["00:00", "00:00"]) =>
  assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled, mode, quiet_from: quiet[0], quiet_to: quiet[1] })).status, 200);
const logs = async () => (await staff("GET", "/api/autopilot/log")).data;
const discharge = (patient, createdAt = "now()") => db(
  `insert into discharge_summaries (hospital_id, patient_id, casesheet_id, admission_id, created_at) values ($1,$2,1,1,${createdAt}) returning summary_id`,
  [hospital, patient], true);

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6192);
  await resetDb();
  server = await startServer();
  token = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: "Ds Hospital", email: "ds.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000801", admin_first_name: "A", admin_last_name: "B", address: "1 Road" } });
  hospital = h.data.data.hospital.id;
  staffToken = (await api("POST", "/api/auth/login", { body: { email: "ds.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
  for (const [k, phone] of [["yes", "9000000811"], ["no", "9000000822"]]) {
    const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone } });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number = '9000000811'");
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

test("discharge-ready note follows Autopilot, goes once, to opted-in patients, with the portal link", async () => {
  const fresh = (await discharge(ids.yes))[0].summary_id;
  await discharge(ids.no);                                  // did not opt in
  await discharge(ids.yes, "now() - interval '3 days'");    // too old

  await run(); await settle();
  assert.equal(sent.length, 0, "Autopilot is off, nothing may go out");

  await setAutopilot("all", true, "live");
  await setAutopilot("discharge_ready", true, "preview");
  await run(); await run(); await settle();
  assert.equal(sent.length, 0, "preview sends nothing");
  assert.equal((await logs()).filter((l) => l.action === "would_send").length, 1, "preview says so once");

  await setAutopilot("discharge_ready", true, "live", [hhmm(-1), hhmm(1)]);
  await run(); await settle();
  assert.equal(sent.length, 0, "quiet hours hold it back");

  await run(""); await settle();
  assert.equal(sent.length, 0, "no portal address, no message with a broken link");

  await setAutopilot("discharge_ready", true, "live");
  await run(); await settle();
  assert.equal(sent.length, 1);
  const t = sent[0].messages.msg[0].richContent.conversation[0].template.whatsapp;
  assert.equal(t.element_name, "discharge_ready");
  assert.deepEqual(t.components[0].parameters.map((p) => p.text), ["yes", "Ds Hospital", `https://portal.example.test/patient-login?h=${hospital}`]);
  assert.match(sent[0].messages.msg[0].to[0].number, /^919000000811$/);
  await run(); await settle();
  assert.equal(sent.length, 1, "never twice");
  const done = (await logs()).filter((l) => l.action === "sent");
  assert.equal(done.length, 1);
  assert.equal(done[0].entity_id, fresh);
});
