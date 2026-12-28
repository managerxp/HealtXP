// A second doctor verifies a signed scan report; a patient sees only their own readings.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(q, v)).rows; } finally { await c.end(); } };
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Scan Clinic", email: "sc@example.test", password: "E2e-Passw0rd!", admin_first_name: "Sc", admin_last_name: "An" } });
const h = made.data.data.hospital.id;
const staff = (await api("POST", "/api/auth/login", { body: { email: "sc@example.test", password: "E2e-Passw0rd!" } })).data.token;
const patient = async (first, phone) => {
  const r = await api("POST", "/api/patients", { token: staff, body: { hospital_id: h, FirstName: first, LastName: "Das", Gender: "Male", DateOfBirth: "1985-01-01", PhoneNumber: phone, PrivacyConsent: "true" } });
  return r.data.patient?.patient_id ?? r.data.data?.patient_id;
};
const p1 = await patient("Ravi", "9876503001"), p2 = await patient("Sunil", "9876503002");
const as = (id, role) => jwt.sign({ id, hospital_id: h, role }, env.JWT_SECRET, { expiresIn: "1h" });

test("FU-01 verification: a doctor other than the writer, once, after signing", async () => {
  const order = (await sql("INSERT INTO investigation_orders (hospital_id, patient_id, test_type, test_name, status, reported_by, impression) VALUES ($1,$2,'xray','Chest X-ray','in_progress',901,'Clear') RETURNING order_id", [h, p1]))[0].order_id;
  const verify = (t) => api("POST", `/api/radiology/${order}/verify`, { token: t, body: { note: "Agree" } });
  assert.equal((await verify(as(902, "doctor"))).status, 409, "not signed yet");
  await sql("UPDATE investigation_orders SET status = 'completed' WHERE order_id = $1", [order]);
  assert.equal((await verify(as(903, "nurse"))).status, 403);
  assert.equal((await verify(as(901, "doctor"))).status, 409, "the writer");
  assert.equal((await verify(as(902, "doctor"))).status, 200);
  assert.equal((await verify(as(904, "doctor"))).status, 409, "once");
  assert.deepEqual((await sql("SELECT verified_by, verify_note FROM investigation_orders WHERE order_id = $1", [order]))[0], { verified_by: 902, verify_note: "Agree" });
});

test("FU-02 a patient sees only their own readings", async () => {
  await sql("INSERT INTO opd_vitals (hospital_id, patient_id, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, notes) VALUES ($1,$2,120,80,72,'private note'), ($1,$3,150,95,90,NULL)", [h, p1, p2]);
  const r = await api("GET", "/api/portal/vitals", { token: as(p1, "patient") });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.data.map((v) => [v.sys, v.dia, v.pulse]), [[120, 80, 72]]);
  assert.ok(!JSON.stringify(r.data).includes("private note"));
  assert.equal((await api("GET", "/api/portal/vitals", { token: staff })).status >= 400, true, "patients only");
});
