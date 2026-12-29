// One patient record for every desk, and the doctor's voice note in the patient login.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(t, v)).rows; } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Record Clinic", email: "record@example.test", password: pw, admin_first_name: "A", admin_last_name: "Admin" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const h = made.data.data.hospital.id, admin = (await api("POST", "/api/auth/login", { body: { email: "record@example.test", password: pw } })).data.token;
const as = (role, extra = {}) => jwt.sign({ id: 900001, role, hospital_id: h, ...extra }, env.JWT_SECRET, { expiresIn: "1h" });

test("REC-01 reception reads past visits, only clinicians record, only that patient plays it", async () => {
  const [{ patient_id: id }] = await sql("INSERT INTO patients (hospital_id, umr_no, first_name, last_name, address_id, contact_id) VALUES ($1, 'REC0001', 'Past', 'Patient', 1, 1) RETURNING patient_id", [h]);
  const [{ visit_id }] = await sql("INSERT INTO opd_visits (patient_id, hospital_id, umr_no, visit_date, visit_type, diagnosis, doctor_notes) VALUES ($1, $2, 'REC0001', CURRENT_DATE, 'new', 'Secret diagnosis', '\"secret note\"') RETURNING visit_id", [id, h]);
  await sql(`INSERT INTO prescriptions (prescription_id, hospital_id, visit_id, prescribed_by, medicine) VALUES ('REC-RX-1', $1, $2, 1, '[{"drug_name":"Paracetamol"}]')`, [h, visit_id]);
  const desk = as("receptionist");

  const r = await api("GET", `/api/patient-record/${id}`, { token: desk });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.prescriptions[0].medicine[0].drug_name, "Paracetamol");
  assert.equal(r.data.can_take_payment, true);
  assert.equal(JSON.stringify(r.data).includes("ecret"), false, "no diagnosis or doctor notes at the desk");
  assert.equal((await api("GET", `/api/patient-record/${id}`, { token: admin })).data.visits[0].diagnosis, "Secret diagnosis");
  assert.equal((await api("GET", `/api/patient-record/${id}`, { token: as("housekeeping") })).status, 403);

  const send = async (token, type) => { const form = new FormData(); form.set("audio", new Blob(["voice"], { type }), "note"); return (await fetch(`${BASE}/api/patient-record/voice/REC-RX-1`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: form })).status; };
  const play = (path, token) => fetch(BASE + path, { headers: { authorization: `Bearer ${token}` } });
  assert.equal(await send(desk, "audio/webm"), 403);
  assert.equal(await send(admin, "text/html"), 400);
  assert.equal(await send(admin, "audio/webm;codecs=opus"), 200);

  const mine = as("patient", { id, patientId: id });
  assert.equal((await api("GET", "/api/portal/prescriptions", { token: mine })).data.prescriptions[0].has_voice, true);
  const heard = await play("/api/portal/prescriptions/REC-RX-1/voice", mine);
  assert.deepEqual([heard.status, heard.headers.get("content-type"), await heard.text()], [200, "audio/webm", "voice"]);
  assert.equal((await play("/api/portal/prescriptions/REC-RX-1/voice", as("patient", { id: id + 1, patientId: id + 1 }))).status, 404);
  assert.equal((await play(`/api/patient-record/voice/REC-RX-1`, mine)).status, 403);
});
