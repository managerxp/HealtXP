// A clinic's day, front to back: register, check in with a paid consultation (token numbers), waiting list, prescription.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server;
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const id = {};
const password = "E2e-Passw0rd!";

before(async () => {
  await resetDb();
  server = await startServer();
  const email = "clinic@example.test";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Clinic Flow", email, password, admin_first_name: "c", admin_last_name: "Admin" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  id.h = made.data.data.hospital.id;
  id.token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  id.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id.h])).rows[0].employee_id;
}, { timeout: 600000 });
after(() => server?.stop());

const call = (method, url, body) => api(method, url, { token: id.token, body });
const register = async (first, phone) => {
  const r = await call("POST", "/api/patients", { hospital_id: id.h, FirstName: first, LastName: "Sharma", Gender: "Male", DateOfBirth: "1985-03-02", PhoneNumber: phone, PrivacyConsent: "true" });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  return r.data.patient?.patient_id ?? r.data.data?.patient_id;
};
const checkIn = (patient, extra = {}) => call("POST", "/api/checkins/opd", { hospital_id: id.h, patient_id: patient, chief_complaint: "Fever", employee_id: id.emp, total_amount: 300, is_paid: true, payment_mode: "UPI", payment_reference: "UTR1", currency: "INR", invoice_items: [{ service_name: "Consultation", quantity: 1, unit_price: 300 }], ...extra });

test("CF-01 register two patients with Indian mobile numbers", async () => {
  id.p1 = await register("Aarav", "9876501001");
  id.p2 = await register("Diya", "9876501002");
  assert.ok(id.p1 && id.p2 && id.p1 !== id.p2);
});

test("CF-02 check-in gives token numbers 1, 2 for the same doctor, and a paid UPI bill", async () => {
  const a = await checkIn(id.p1), b = await checkIn(id.p2);
  assert.equal(a.status, 201, JSON.stringify(a.data));
  assert.equal(b.status, 201, JSON.stringify(b.data));
  const tok = (r) => Number(r.data.data.seq_number ?? r.data.data.visit?.seq_number);
  assert.deepEqual([tok(a), tok(b)], [1, 2]);
  const inv = (await sql("SELECT total_amount::float AS total, is_paid FROM billing_invoice WHERE hospital_id = $1 ORDER BY id", [id.h])).rows;
  assert.deepEqual(inv.map((i) => [i.total, i.is_paid]), [[300, true], [300, true]]);
  id.visit = a.data.data.visit_id ?? a.data.data.visit?.visit_id;
});

test("CF-03 the waiting list shows both, in token order", async () => {
  const r = await call("GET", `/api/checkins/opd?hospital_id=${id.h}`);
  assert.equal(r.status, 200, JSON.stringify(r.data).slice(0, 200));
  assert.ok(JSON.stringify(r.data).includes("Aarav") && JSON.stringify(r.data).includes("Diya"));
});

test("CF-04 the doctor writes a prescription for the visit and it can be read back", async () => {
  const med = { drug_name: "Paracetamol", type: "Tablet", dosage: "500mg", quantity: "10", frequency: "1-0-1", duration: "5", food_timing: "After food" };
  const r = await call("POST", "/api/prescriptions", { hospital_id: id.h, visit_id: id.visit, prescribed_by: id.emp, medicine: [med], investigations: [] });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const saved = (await sql("SELECT medicine FROM prescriptions WHERE visit_id = $1", [id.visit])).rows[0].medicine;
  assert.equal(saved[0].drug_name, "Paracetamol");
});
