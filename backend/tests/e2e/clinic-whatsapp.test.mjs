// A clinic with its own WhatsApp number sends and receives on it; other clinics keep the server's number. Meta is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { createHmac, createCipheriv, createHash, randomBytes } from "node:crypto";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, meta;
const id = {}, tok = {}, sent = [];
const SECRET = "app-secret-for-tests", KEY = "token-key-for-tests", BASE = "http://localhost:6199", password = "E2e-Passw0rd!";
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const seal = (text) => { // same format as services/clinicWhatsapp.js
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", createHash("sha256").update(KEY).digest(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// a patient writes "1" to the number identified by numberId
const reply = (from, numberId, msgId) => {
  const body = JSON.stringify({ entry: [{ changes: [{ value: { metadata: { phone_number_id: numberId }, messages: [{ from, id: msgId, type: "text", text: { body: "1" } }] } }] }] });
  return fetch(`${BASE}/api/whatsapp/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-hub-signature-256": `sha256=${createHmac("sha256", SECRET).update(body).digest("hex")}` }, body });
};
const logged = () => sql("SELECT hospital_id FROM automation_log WHERE job = 'patient_reply' ORDER BY log_id").then((r) => r.rows.map((x) => x.hospital_id));

before(async () => {
  meta = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { sent.push({ url: req.url, auth: req.headers.authorization, body: JSON.parse(body) }); res.end("{}"); });
  }).listen(6195);
  await resetDb();
  server = await startServer({ extraEnv: { WHATSAPP_GRAPH_URL: "http://localhost:6195", WHATSAPP_TOKEN: "env-token", WHATSAPP_PHONE_ID: "111", WHATSAPP_APP_SECRET: SECRET, WHATSAPP_TOKEN_KEY: KEY } });
  const root = await adminToken();
  for (const [h, day] of [["a", "2027-03-01"], ["b", "2027-03-02"]]) {
    const email = `${h}.wa@example.test`;
    const r = await api("POST", "/api/hospital-info", { token: root, body: { country_id: 1, hospital_name: `Clinic ${h.toUpperCase()}`, email, password, admin_first_name: h, admin_last_name: "Owner" } });
    assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
    id[h] = r.data.data.hospital.id;
    tok[h] = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
    const emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id[h]])).rows[0].employee_id;
    const p = await api("POST", "/api/patients", { token: tok[h], body: { hospital_id: id[h], FirstName: "Pat" + h, LastName: "X", Gender: "Male", DateOfBirth: "1990-01-01", PhoneNumber: h === "a" ? "9000000501" : "9000000502", PrivacyConsent: "true" } });
    const slot = (await sql("INSERT INTO doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) VALUES ($1,$2,'10:00','10:30',1,'Available') RETURNING slot_id", [emp, day])).rows[0].slot_id;
    const a = await api("POST", "/api/appointments", { token: tok[h], body: { emp_id: emp, patient_id: p.data.patient?.patient_id ?? p.data.data?.patient_id, slot_id: slot, hospital_id: id[h], date: day } });
    assert.equal(a.status, 201, JSON.stringify(a.data).slice(0, 200));
  }
  // clinic B connects its own number
  await sql("INSERT INTO clinic_whatsapp (hospital_id, phone_number_id, access_token) VALUES ($1, '222', $2)", [id.b, seal("clinic-b-token")]);
}, { timeout: 600000 });
after(() => { server?.stop(); meta?.close(); });

test("a reply to clinic B's own number confirms B's appointment and is answered from that number", async () => {
  assert.equal((await reply("919000000502", "222", "wamid.b1")).status, 200);
  await wait(600);
  assert.deepEqual(await logged(), [id.b]);
  const m = sent.at(-1);
  assert.match(m.url, /\/222\/messages$/);
  assert.equal(m.auth, "Bearer clinic-b-token");
});

test("a patient of clinic A writing to B's number changes nothing", async () => {
  assert.equal((await reply("919000000501", "222", "wamid.b2")).status, 200);
  await wait(600);
  assert.deepEqual(await logged(), [id.b]);
});

test("a reply to the server's own number still works, and is answered with the server's token", async () => {
  assert.equal((await reply("919000000501", "111", "wamid.s1")).status, 200);
  await wait(600);
  assert.deepEqual(await logged(), [id.b, id.a]);
  const m = sent.at(-1);
  assert.match(m.url, /\/111\/messages$/);
  assert.equal(m.auth, "Bearer env-token");
});
