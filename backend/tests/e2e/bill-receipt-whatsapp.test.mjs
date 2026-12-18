// The bill receipt goes after a payment, under Autopilot, once, as one message for a split payment. WhatsApp is faked.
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
  if (replica) await c.query("set session_replication_role = replica");
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};
const staff = (method, path, body) => api(method, path, { token: staffToken, body });
const settle = () => new Promise((r) => setTimeout(r, 800));
const hhmm = (hours) => new Date(Date.now() + hours * 3600e3).toTimeString().slice(0, 5);
const remind = () => promisify(execFile)(process.execPath, ["-e", 'import("./services/billReceiptNotify.js").then((m) => m.sendBillReceipts()).then(() => process.exit(0))'], {
  cwd: new URL("../..", import.meta.url), // a separate process: loading the database module there would keep this run open
  env: { ...process.env, ...env, DATABASE_URL: url, WHATSAPP_API_URL: "http://localhost:6194/send", WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_BILL_RECEIPT_TEMPLATE: "bill_receipt" },
});
const setAutopilot = async (job, enabled, mode, quiet = ["00:00", "00:00"]) =>
  assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled, mode, quiet_from: quiet[0], quiet_to: quiet[1] })).status, 200);
const logs = async () => (await staff("GET", "/api/autopilot/log")).data;
const invoice = async (patient, number) => (await db("insert into billing_invoice (patient_id, hospital_id, invoice_number, total_amount) values ($1,$2,$3,1250) returning id", [patient, hospital, number], true))[0].id;
const pay = (inv, patient, amount, when = "now()") => db(`insert into billing_payments (invoice_id, patient_id, hospital_id, amount, currency, payment_mode, received_at) values ($1,$2,$3,$4,'INR','Cash',${when})`, [inv, patient, hospital, amount], true);

before(async () => {
  wa = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6194);
  await resetDb();
  server = await startServer();
  token = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: "Rc Hospital", email: "rc.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000601", admin_first_name: "A", admin_last_name: "B", address: "1 Road" } });
  hospital = h.data.data.hospital.id;
  staffToken = (await api("POST", "/api/auth/login", { body: { email: "rc.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
  for (const [k, phone] of [["yes", "9000000611"], ["no", "9000000622"]]) {
    const p = await api("POST", "/api/patients", { token, body: { hospital_id: hospital, FirstName: k, LastName: "Patient", PhoneNumber: phone } });
    ids[k] = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
  }
  await db("update communication set whatsapp_opt_in = true where phone_number = '9000000611'");
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

test("bill receipt follows Autopilot, is one message for a split payment, and goes once to opted-in patients", async () => {
  const split = await invoice(ids.yes, "INV-SPLIT-1");
  await db("insert into billing_payments (invoice_id, patient_id, hospital_id, amount, currency, payment_mode, received_at) values ($1,$2,$3,750,'INR','Cash',now()),($1,$2,$3,500,'INR','UPI',now()) returning id", [split, ids.yes, hospital], true);
  await pay(await invoice(ids.no, "INV-NO-1"), ids.no, 300);                                   // did not opt in
  await pay(await invoice(ids.yes, "INV-OLD-1"), ids.yes, 200, "now() - interval '3 days'");   // too old

  await remind(); await settle();
  assert.equal(sent.length, 0, "Autopilot is off, nothing may go out");

  await setAutopilot("all", true, "live");
  await setAutopilot("bill_receipt", true, "preview");
  await remind(); await remind(); await settle();
  assert.equal(sent.length, 0, "preview sends nothing");
  assert.equal((await logs()).filter((l) => l.action === "would_send").length, 1, "preview says so once, for the one receipt due");

  await setAutopilot("bill_receipt", true, "live", [hhmm(-1), hhmm(1)]);
  await remind(); await settle();
  assert.equal(sent.length, 0, "quiet hours hold it back");

  await setAutopilot("bill_receipt", true, "live");
  await remind(); await settle();
  assert.equal(sent.length, 1, "one receipt for the split payment");
  const t = sent[0].messages.msg[0].richContent.conversation[0].template.whatsapp;
  assert.equal(t.element_name, "bill_receipt");
  assert.deepEqual(t.components[0].parameters.map((p) => p.text).slice(0, 4), ["yes", "Rs 1,250", "Rc Hospital", "INV-SPLIT-1"]);
  assert.match(sent[0].messages.msg[0].to[0].number, /^919000000611$/);
  await remind(); await settle();
  assert.equal(sent.length, 1, "never twice");
  assert.equal((await logs()).filter((l) => l.action === "sent").length, 1);
});
