// Consultation: tests the doctor picks become real lab orders; medicines keep exactly what the doctor entered.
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
  const email = "consult@example.test";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Consult A", email, password, admin_first_name: "c", admin_last_name: "Admin" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  id.h = made.data.data.hospital.id;
  id.token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  id.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id.h])).rows[0].employee_id;
  const p = await api("POST", "/api/patients", { token: id.token, body: { hospital_id: id.h, FirstName: "Meera", LastName: "Nair", Gender: "Female", DateOfBirth: "1988-01-01", PhoneNumber: "9876500021", PrivacyConsent: "true" } });
  id.patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  id.visit = "e2e-consult-1";
  await sql("INSERT INTO opd_visits (visit_id, hospital_id, patient_id, umr_no, created_by) VALUES ($1,$2,$3,$4,$5)", [id.visit, id.h, id.patient, "E2E1", id.emp]);
  const t = await api("POST", "/api/lab-test-master/create", { token: id.token, body: { hospital_id: id.h, test_name: "Complete Blood Count (CBC)", parameters: [] } });
  assert.ok([200, 201].includes(t.status), JSON.stringify(t.data));
}, { timeout: 600000 });
after(() => server?.stop());

const rx = (body) => api("POST", "/api/prescriptions", { token: id.token, body: { hospital_id: id.h, visit_id: id.visit, prescribed_by: id.emp, ...body } });

test("CO-01 a lab test from the Rx becomes a lab order, once", async () => {
  const body = { investigations: [{ order_type: "Lab Test", order_name: "complete blood count (cbc)", instructions: "Fasting, urgent" }, { order_type: "ECG", order_name: "ECG", instructions: "" }], medicine: [] };
  const r = await rx(body);
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.equal(r.data.lab_orders.length, 1);
  await rx(body); // saving again must not double the order
  const { rows } = await sql("SELECT test_name, status, priority, patient_id, visit_id FROM investigation_orders WHERE visit_id = $1", [id.visit]);
  assert.deepEqual(rows, [{ test_name: "Complete Blood Count (CBC)", status: "ordered", priority: "urgent", patient_id: id.patient, visit_id: id.visit }]);
});

test("CO-02 a test the lab does not offer stays on the prescription only", async () => {
  const r = await rx({ investigations: [{ order_type: "Lab Test", order_name: "Some unlisted panel" }], medicine: [] });
  assert.equal(r.status, 201);
  assert.equal(r.data.lab_orders.length, 0);
});

test("CO-03 medicine frequency, days and food timing are stored as entered", async () => {
  const med = { drug_name: "Paracetamol", type: "Tablet", dosage: "500mg", quantity: "10", frequency: "1-0-1", duration: "5", food_timing: "After food" };
  const r = await rx({ medicine: [med] });
  assert.equal(r.status, 201);
  const saved = (await sql("SELECT medicine FROM prescriptions WHERE prescription_id = $1", [r.data.data.prescription_id])).rows[0].medicine;
  assert.deepEqual(saved[0], med);
});

test("CO-04 a priced lab test lands on the visit's unpaid invoice", async () => {
  const t = (await sql("INSERT INTO master_lab_tests (hospital_id, test_name) VALUES ($1, 'Lipid Profile') RETURNING test_id", [id.h])).rows[0].test_id;
  await sql("INSERT INTO service_item_mapping (hospital_id, service_name, service_type, service_ref_id, price, currency) VALUES ($1, 'Lipid Profile', 'labtest', $2, 450, 'INR')", [id.h, t]);
  const r = await rx({ investigations: [{ order_type: "Lab Test", order_name: "Lipid Profile" }], medicine: [] });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const inv = (await sql("SELECT i.invoice_number, i.total_amount::float AS total, i.is_paid, (SELECT count(*) FROM billing_invoice_items WHERE invoice_id = i.id)::int AS items FROM billing_invoice i WHERE i.visits_id = $1", [id.visit])).rows;
  assert.equal(inv.length, 1);
  assert.deepEqual([inv[0].total, inv[0].is_paid, inv[0].items], [450, false, 1]);
  const o = (await sql("SELECT invoice_id FROM investigation_orders WHERE test_id = $1", [t])).rows[0];
  assert.equal(o.invoice_id, inv[0].invoice_number);
});

test("CO-05 an invoice made at the billing desk stays on today's visit", async () => {
  const r = await api("POST", "/api/new-billing/create-invoice", { token: id.token, body: { hospital_id: id.h, patient_id: id.patient, items: [{ service_name: "OPD Consultation", quantity: 1, unit_price: 500, total_price: 500 }], total_amount: 500, final_amount: 500, created_by: id.emp } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const { rows } = await sql("SELECT visits_id FROM billing_invoice ORDER BY id DESC LIMIT 1");
  assert.equal(rows[0].visits_id, id.visit);
});

test("CO-06 the admin's drug licence number is saved and returned with the hospital", async () => {
  const saved = await api("PUT", `/api/hospital-info/${id.h}`, { token: id.token, body: { drug_license_no: "TN-21B-00001" } });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const got = await api("GET", `/api/hospital-info/${id.h}`, { token: id.token });
  assert.equal(got.data.data.drug_license_no, "TN-21B-00001");
  assert.equal(got.data.data.hospital_name, "Consult A"); // nothing else overwritten
});

test("CO-07 a prescription names its writer and carries their signature", async () => {
  await sql("UPDATE employees SET first_name = 'Anita', last_name = 'Rao', specialization = 'Paediatrics', signature_url = '/uploads/signatures/a.png' WHERE employee_id = $1", [id.emp]);
  const made = await rx({ investigations: [], medicine: [{ drug_name: "Paracetamol" }] });
  const got = await api("GET", `/api/prescriptions/${made.data.data.prescription_id}`, { token: id.token });
  assert.equal(got.status, 200, JSON.stringify(got.data));
  const d = got.data.data;
  assert.deepEqual([d.prescriber_name, d.prescriber_specialization, d.prescriber_signature], ["Anita Rao", "Paediatrics", "/uploads/signatures/a.png"]);
});

test("CO-08 the hospital picks its vitals; the doctor gets only what was recorded, pain 0 included", async () => {
  assert.deepEqual((await api("GET", "/api/OPD-visits/vitals-settings", { token: id.token })).data.data.fields.slice(0, 2), ["bp", "heart_rate"]);
  assert.equal((await api("PUT", "/api/OPD-visits/vitals-settings", { token: id.token, body: { fields: [] } })).status, 400);
  const put = await api("PUT", "/api/OPD-visits/vitals-settings", { token: id.token, body: { fields: ["pain_score", "bp", "nonsense"] } });
  assert.deepEqual(put.data.data.fields, ["bp", "pain_score"]);
  assert.deepEqual((await api("GET", "/api/OPD-visits/vitals-settings", { token: id.token })).data.data.fields, ["bp", "pain_score"]);
  const saved = await api("PUT", `/api/OPD-visits/vitals-notes/${id.visit}`, { token: id.token, body: { hospital_id: id.h, patient_id: id.patient, blood_pressure_systolic: 130, blood_pressure_diastolic: 85, pain_score: 0, blood_glucose: 142 } });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const v = (await api("GET", `/api/OPD-visits/${id.visit}?hospital_id=${id.h}`, { token: id.token })).data.data.latest_vitals;
  assert.equal(v.pain_score, 0);
  assert.equal(Number(v.blood_glucose), 142);
  assert.equal(v.heart_rate, null);
});
