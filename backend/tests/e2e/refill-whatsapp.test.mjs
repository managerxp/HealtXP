// The refill reminder goes before a long course of medicine runs out, under Autopilot, once. WhatsApp is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa, token, staffToken, hospital;
const sent = [], ids = {}, umr = {};
const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const db = async (sql, args, replica) => {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  if (replica) await c.query("set session_replication_role = replica"); // no doctor or visit rows needed here
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
const staff = (method, path, body) => api(method, path, { token: staffToken, body });
const settle = () => new Promise((r) => setTimeout(r, 800));
const hhmm = (hours) => new Date(Date.now() + hours * 3600e3).toTimeString().slice(0, 5);
const run = () => promisify(execFile)(process.execPath, ["-e", 'import("./services/refillNotify.js").then((m) => m.sendRefillReminders()).then(() => process.exit(0))'], {
  cwd: new URL("../..", import.meta.url), // a separate process: loading the database module there would keep this run open
  env: { ...process.env, ...env, DATABASE_URL: url, WHATSAPP_API_URL: "http://localhost:6191/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_REFILL_TEMPLATE: "refill_reminder" },
});
const setAutopilot = async (job, enabled, mode, quiet = ["00:00", "00:00"]) =>
  assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled, mode, quiet_from: quiet[0], quiet_to: quiet[1] })).status, 200);
const logs = async () => (await staff("GET", "/api/autopilot/log")).data;
let n = 0;
// a prescription written `daysAgo` days ago for a course of `days` days
const prescribe = (who, daysAgo, days) => db(
  `insert into prescriptions (prescription_id, hospital_id, prescribed_by, umr_no, prescription_date, medicine) values ($1,$2,1,$3, now() - ($4 || ' days')::interval, $5::jsonb)`,
  [`RX-T-${++n}`, hospital, umr[who], String(daysAgo), JSON.stringify([{ generic_name: "Metformin", no_of_days: String(days) }, { generic_name: "Aspirin", no_of_days: "5" }])], true);

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6191);
  await resetDb();
  server = await startServer();
  token = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: "Rf Hospital", email: "rf.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000901", admin_first_name: "A", admin_last_name: "B", address: "1 Road" } });
  hospital = h.data.data.hospital.id;
  staffToken = (await api("POST", "/api/auth/login", { body: { email: "rf.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
  for (const [k, phone] of [["yes", "9000000911"], ["short", "9000000912"], ["done", "9000000913"], ["early", "9000000914"], ["no", "9000000915"]]) {
    const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone } });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
    umr[k] = (await db("select umr_no from patients where patient_id = $1", [ids[k]]))[0].umr_no;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number in ('9000000911','9000000912','9000000913','9000000914')");
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

test("refill reminder follows Autopilot, goes once, only for long courses ending soon with no newer prescription", async () => {
  await prescribe("yes", 28, 30);    // 30-day course, ends in 2 days: due
  await prescribe("short", 3, 5);    // 5-day course: not a refill case
  await prescribe("done", 28, 30);   // ends soon, but refilled already
  await prescribe("done", 1, 30);
  await prescribe("early", 5, 30);   // ends in 25 days: too early
  await prescribe("no", 28, 30);     // did not opt in

  await run(); await settle();
  assert.equal(sent.length, 0, "Autopilot is off, nothing may go out");

  await setAutopilot("all", true, "live");
  await setAutopilot("refill_reminder", true, "preview");
  await run(); await run(); await settle();
  assert.equal(sent.length, 0, "preview sends nothing");
  const would = (await logs()).filter((l) => l.action === "would_send");
  assert.equal(would.length, 1, "preview names only the one patient due");
  assert.equal(would[0].entity_id, ids.yes);

  await setAutopilot("refill_reminder", true, "live", [hhmm(-1), hhmm(1)]);
  await run(); await settle();
  assert.equal(sent.length, 0, "quiet hours hold it back");

  await setAutopilot("refill_reminder", true, "live");
  await run(); await settle();
  assert.equal(sent.length, 1);
  const t = sent[0].messages.msg[0].richContent.conversation[0].template.whatsapp;
  assert.equal(t.element_name, "refill_reminder");
  assert.deepEqual(t.components[0].parameters.map((p) => p.text).slice(0, 2), ["yes", "Rf Hospital"]);
  assert.match(sent[0].messages.msg[0].to[0].number, /^919000000911$/);
  await run(); await settle();
  assert.equal(sent.length, 1, "never twice");
});
