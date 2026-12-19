// Patient replies on WhatsApp (1 confirm / 2 reschedule) and the "prescription ready" note. Meta is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHmac } from "node:crypto";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, meta, staffToken;
const sent = [], id = {};
const SECRET = "app-secret-for-tests", KEY = "n8n-test-key-0123456789", BASE = "http://localhost:6199";
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const staff = (method, url, body) => api(method, url, { token: staffToken, body });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const post = (messages, secret = SECRET) => {
  const body = JSON.stringify({ entry: [{ changes: [{ value: { messages } }] }] });
  return fetch(`${BASE}/api/whatsapp/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": `sha256=${createHmac("sha256", secret).update(body).digest("hex")}` }, body });
};
const replied = (n) => sql("SELECT action FROM automation_log WHERE job = 'patient_reply' ORDER BY log_id").then((r) => r.rows.map((x) => x.action).slice(0, n));

before(async () => {
  meta = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push(JSON.parse(body)); res.end("{}"); });
  }).listen(6196);
  await resetDb();
  server = await startServer({ extraEnv: { WHATSAPP_GRAPH_URL: "http://localhost:6196", WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_ID: "123", WHATSAPP_APP_SECRET: SECRET, WHATSAPP_VERIFY_TOKEN: "verify-me", WHATSAPP_PRESCRIPTION_TEMPLATE: "rx_ready", AUTOMATION_KEY: KEY } });
  const email = "reply@example.test", password = "E2e-Passw0rd!";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Reply Hospital", email, password, admin_first_name: "r", admin_last_name: "Admin" } });
  id.h = made.data.data.hospital.id;
  staffToken = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  id.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id.h])).rows[0].employee_id;
  const p = await staff("POST", "/api/patients", { hospital_id: id.h, FirstName: "Meera", LastName: "Iyer", Gender: "Female", DateOfBirth: "1990-01-01", PhoneNumber: "9876501234", PrivacyConsent: "true" });
  id.p = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  await sql("UPDATE communication SET whatsapp_opt_in = true WHERE phone_number = '9876501234'");
  const slot = (await sql("INSERT INTO doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) VALUES ($1,(now() + interval '2 days')::date,'10:00','10:30',1,'Available') RETURNING slot_id", [id.emp])).rows[0].slot_id;
  const when = (await sql("SELECT (now() + interval '2 days')::date::text AS d")).rows[0].d;
  const a = await staff("POST", "/api/appointments", { emp_id: id.emp, patient_id: id.p, slot_id: slot, hospital_id: id.h, date: when });
  assert.equal(a.status, 201, JSON.stringify(a.data).slice(0, 200));
  id.appt = a.data.data.appointment.appointment_id;
}, { timeout: 600000 });
after(() => { server?.stop(); meta?.close(); });

test("Meta's set-up check works only with the right token", async () => {
  const ok = await fetch(`${BASE}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=4242`);
  assert.equal(await ok.text(), "4242");
  assert.equal((await fetch(`${BASE}/api/whatsapp/webhook?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=1`)).status, 403);
});

test("a message with a wrong signature is refused and changes nothing", async () => {
  assert.equal((await post([{ from: "919876501234", id: "wamid.bad", text: { body: "1" } }], "wrong-secret")).status, 401);
  assert.deepEqual(await replied(5), []);
});

test("reply 1 confirms the next appointment, once, and the patient is answered", async () => {
  const msg = { from: "919876501234", id: "wamid.1", type: "text", text: { body: "1" } };
  assert.equal((await post([msg])).status, 200);
  assert.equal((await post([msg])).status, 200); // Meta retries
  await wait(500);
  assert.deepEqual(await replied(5), ["confirmed"]);
  const text = sent.filter((m) => m.type === "text");
  assert.equal(text.length, 1);
  assert.match(text[0].text.body, /confirmed/);
  assert.equal(text[0].to, "919876501234");
});

test("reply 2 asks the clinic to reschedule; other words are ignored; strangers get nothing", async () => {
  assert.equal((await post([{ from: "919876501234", id: "wamid.2", type: "text", text: { body: "2" } }])).status, 200);
  assert.equal((await post([{ from: "919876501234", id: "wamid.3", type: "text", text: { body: "thanks doctor" } }])).status, 200);
  assert.equal((await post([{ from: "919000000000", id: "wamid.4", type: "text", text: { body: "1" } }])).status, 200);
  await wait(500);
  assert.deepEqual(await replied(5), ["confirmed", "reschedule"]);
  const log = (await staff("GET", "/api/autopilot/log")).data;
  assert.ok(log.some((l) => l.action === "reschedule" && l.entity_id === id.appt));
});

test("prescription ready: sent once under Autopilot, 10 minutes after saving", async () => {
  const visit = await staff("POST", "/api/checkins/opd", { hospital_id: id.h, patient_id: id.p, chief_complaint: "Cough", employee_id: id.emp, total_amount: 300, is_paid: true, payment_mode: "UPI", payment_reference: "U1", invoice_items: [{ service_name: "Consultation", quantity: 1, unit_price: 300 }] });
  assert.equal(visit.status, 201, JSON.stringify(visit.data));
  const rx = await staff("POST", "/api/prescriptions", { hospital_id: id.h, visit_id: visit.data.data.visit_id ?? visit.data.data.visit?.visit_id, prescribed_by: id.emp, medicine: [{ drug_name: "Paracetamol", dosage: "500mg" }], investigations: [] });
  assert.equal(rx.status, 201, JSON.stringify(rx.data));
  const run = () => fetch(`${BASE}/api/automation/run/prescription_ready`, { method: "POST", headers: { "x-automation-key": KEY } });
  const count = () => sent.filter((m) => m.template?.name === "rx_ready").length;
  for (const [job, mode] of [["all", "live"], ["prescription_ready", "live"]]) assert.equal((await staff("PUT", `/api/autopilot/${job}`, { enabled: true, mode, quiet_from: "00:00", quiet_to: "00:00" })).status, 200);
  await run(); await wait(500);
  assert.equal(count(), 0, "too soon: the doctor may still correct it");
  await sql("UPDATE prescriptions SET created_at = now() - interval '20 minutes'");
  await run(); await wait(800);
  assert.equal(count(), 1);
  const m = sent.find((x) => x.template?.name === "rx_ready");
  assert.deepEqual(m.template.components.find((c) => c.type === "body").parameters.map((p) => p.text), ["Meera", "Reply Hospital"]);
  assert.equal(m.template.components.find((c) => c.type === "button").parameters[0].text, String(id.h));
  await run(); await wait(500);
  assert.equal(count(), 1, "never twice");
});
