// First-visit (registration) fee on the check-in bill and the thermal receipt, card reference, and the public token page (QR on the slip / at the counter).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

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
  const email = "fees@example.test";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Fees Clinic", email, password, admin_first_name: "f", admin_last_name: "Admin", contact_number: "9000000701", facility_type: "clinic" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  id.h = made.data.data.hospital.id;
  id.token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  id.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id.h])).rows[0].employee_id;
  const p = await api("POST", "/api/patients", { token: id.token, body: { hospital_id: id.h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-01", PhoneNumber: "9876500077", PrivacyConsent: "true" } });
  id.patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  await sql("UPDATE hospital_info SET registration_fee = 100 WHERE hospital_id = $1", [id.h]);
}, { timeout: 600000 });
after(() => { if (process.env.VF_LOG) console.log(server?.log.slice(-1500)); server?.stop(); });

const fee = async () => { const r = await api("GET", `/api/checkins/fees/${id.patient}?hospital_id=${id.h}`, { token: id.token }); assert.equal(r.status, 200, JSON.stringify(r.data)); return r.data.registration_fee; };
const open = (path, body) => fetch(`${BASE}${path}`, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : undefined).then(async (r) => ({ status: r.status, data: await r.json() }));

test("FE-01 the registration fee is asked once, is on the bill, and the receipt prints it with the card slip number", async () => {
  assert.equal(await fee(), 100, "a new patient pays the registration fee");
  assert.equal((await api("GET", `/api/checkins/registration-fee?hospital_id=${id.h}`, { token: id.token })).data.registration_fee, 100, "the clinic setting");
  const r = await api("POST", "/api/checkins/opd", { token: id.token, body: { hospital_id: id.h, patient_id: id.patient, employee_id: id.emp, department_name: "General", chief_complaint: "Fever", total_amount: 500, is_paid: true, payment_mode: "card", payment_reference: "APP4821",
    invoice_items: [{ service_name: "Registration fee", quantity: 1, unit_price: 100 }, { service_name: "Consultation", quantity: 1, unit_price: 400 }] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  id.visit = r.data.data.visit_id ?? r.data.data.visit?.visit_id;
  assert.equal(await fee(), 0, "not charged again");
  const text = Buffer.from((await api("GET", `/api/print/invoice/${r.data.data.invoice.id}?paper=80`, { token: id.token })).data.data.data, "base64").toString("latin1");
  for (const word of ["Registration fee", "Consultation", "APP4821"]) assert.ok(text.includes(word), `receipt shows ${word}`);
});

test("FE-02 the token page works without a login, by visit and by phone, and shows no name", async () => {
  assert.ok(id.visit, "visit id");
  const one = await open(`/api/public-queue/${id.visit}`);
  assert.equal(one.status, 200, JSON.stringify(one.data));
  assert.equal(one.data.visits.length, 1);
  assert.equal(one.data.visits[0].hospital_name, "Fees Clinic");
  assert.ok(one.data.visits[0].nurse_queue_no || one.data.visits[0].doctor_queue_no, "has a token number");
  const byPhone = await open("/api/public-queue/lookup", { hospital_id: id.h, phone: "+91 98765 00077" });
  assert.equal(byPhone.data.visits.length, 1);
  assert.ok(!/Meena|Rao/.test(JSON.stringify(byPhone.data)), "no patient name");
  assert.equal((await open("/api/public-queue/lookup", { hospital_id: id.h, phone: "9000011111" })).data.visits.length, 0, "another number finds nothing");
  assert.equal((await open("/api/public-queue/lookup", { hospital_id: id.h + 1, phone: "9876500077" })).data.visits.length, 0, "another clinic finds nothing");
  assert.equal((await open("/api/public-queue/NOPE")).data.visits.length, 0);
  assert.equal((await open("/api/public-queue/lookup", { hospital_id: id.h, phone: "123" })).status, 400);
});
