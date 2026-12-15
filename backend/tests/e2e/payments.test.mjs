// Split payments (ported from FlowXP): one bill paid by several methods, and the thermal receipt that shows them.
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
const items = [{ service_name: "OPD Consultation", quantity: 1, unit_price: 500, total_price: 500 }, { service_name: "Dressing", quantity: 1, unit_price: 30, total_price: 30 }];

before(async () => {
  await resetDb();
  server = await startServer();
  const email = "payments@example.test";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Payments A", email, password, admin_first_name: "p", admin_last_name: "Admin" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  id.h = made.data.data.hospital.id;
  id.token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  id.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id.h])).rows[0].employee_id;
  const p = await api("POST", "/api/patients", { token: id.token, body: { hospital_id: id.h, FirstName: "Kavya", LastName: "Iyer", Gender: "Female", DateOfBirth: "1990-05-01", PhoneNumber: "9876500031", PrivacyConsent: "true" } });
  id.patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
}, { timeout: 600000 });
after(() => server?.stop());

const bill = (extra) => api("POST", "/api/new-billing/create-invoice-with-payment", { token: id.token, body: { hospital_id: id.h, patient_id: id.patient, items, created_by: id.emp, ...extra } });
const paidRows = async (invoiceId) => (await sql("SELECT payment_mode, amount::float AS amount, payment_reference FROM billing_payments WHERE invoice_id = $1 ORDER BY id", [invoiceId])).rows;

test("PY-01 a bill paid part cash, part UPI saves both payments and is paid", async () => {
  const r = await bill({ payments: [{ mode: "cash", amount: 300 }, { mode: "UPI", amount: 230, reference: "UTR555" }] });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  id.split = r.data.data.id;
  assert.deepEqual(await paidRows(id.split), [{ payment_mode: "cash", amount: 300, payment_reference: null }, { payment_mode: "upi", amount: 230, payment_reference: "UTR555" }]);
  assert.equal((await sql("SELECT is_paid FROM billing_invoice WHERE id = $1", [id.split])).rows[0].is_paid, true);
});

test("PY-02 payments that do not add up to the bill are refused and nothing is saved", async () => {
  const before = (await sql("SELECT count(*)::int AS n FROM billing_invoice WHERE hospital_id = $1", [id.h])).rows[0].n;
  const r = await bill({ payments: [{ mode: "cash", amount: 100 }] });
  assert.equal(r.status, 400, JSON.stringify(r.data));
  assert.match(r.data.message, /add up/);
  assert.equal((await sql("SELECT count(*)::int AS n FROM billing_invoice WHERE hospital_id = $1", [id.h])).rows[0].n, before);
});

test("PY-03 the old single payment mode still works", async () => {
  const r = await bill({ payment_mode: "Card" });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.deepEqual(await paidRows(r.data.data.id), [{ payment_mode: "card", amount: 530, payment_reference: null }]);
});

test("PY-04 an unpaid bill can be settled later by two methods", async () => {
  const made = await api("POST", "/api/new-billing/create-invoice", { token: id.token, body: { hospital_id: id.h, patient_id: id.patient, items, total_amount: 530, final_amount: 530, created_by: id.emp } });
  assert.ok([200, 201].includes(made.status), JSON.stringify(made.data));
  const invoiceId = made.data.data?.id ?? made.data.data?.invoice_id;
  const r = await api("POST", "/api/invoice-payments", { token: id.token, body: { invoice_id: invoiceId, patient_id: id.patient, hospital_id: id.h, received_by: id.emp, payments: [{ mode: "card", amount: 500 }, { mode: "cash", amount: 30 }] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  assert.deepEqual((await paidRows(invoiceId)).map((p) => [p.payment_mode, p.amount]), [["card", 500], ["cash", 30]]);
});

test("PY-05 the thermal receipt lists each payment, and opens the drawer only when asked", async () => {
  const r = await api("GET", `/api/print/invoice/${id.split}?paper=58`, { token: id.token });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const bytes = Buffer.from(r.data.data.data, "base64");
  const text = bytes.toString("latin1");
  assert.match(text, /Paid by Cash/);
  assert.match(text, /Paid by UPI \(UTR555\)/);
  assert.match(text, /Kavya Iyer/);
  assert.ok(!text.includes("\x1bp"), "no drawer kick unless asked");
  const withDrawer = Buffer.from((await api("GET", `/api/print/invoice/${id.split}?drawer=1`, { token: id.token })).data.data.data, "base64").toString("latin1");
  assert.ok(withDrawer.includes("\x1bp"), "drawer kick when asked");
});

test("PY-06 another hospital cannot print this hospital's bill", async () => {
  const email = "payments-b@example.test";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Payments B", email, password, admin_first_name: "q", admin_last_name: "Admin" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const other = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  const r = await api("GET", `/api/print/invoice/${id.split}`, { token: other });
  assert.equal(r.status, 404);
});

test("PY-07 OPD check-in takes the consultation fee in two methods", async () => {
  const body = { hospital_id: id.h, patient_id: id.patient, employee_id: id.emp, chief_complaint: "Fever", total_amount: 400, is_paid: true, payment_mode: "cash",
    invoice_items: [{ service_name: "Consultation", quantity: 1, unit_price: 400 }] };
  const bad = await api("POST", "/api/checkins/opd", { token: id.token, body: { ...body, payments: [{ mode: "cash", amount: 100 }] } });
  assert.equal(bad.status, 400, JSON.stringify(bad.data));
  const r = await api("POST", "/api/checkins/opd", { token: id.token, body: { ...body, payments: [{ mode: "cash", amount: 150 }, { mode: "upi", amount: 250, reference: "UTR777" }] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const invoiceId = r.data.data.invoice.id;
  assert.equal(r.data.data.invoice.is_paid, true);
  assert.deepEqual((await paidRows(invoiceId)).map((p) => [p.payment_mode, p.amount]), [["cash", 150], ["upi", 250]]);
});

test("PY-08 IPD admission takes a split deposit, and the deposit receipt lists both", async () => {
  const bed = (await sql("INSERT INTO beds (hospital_id, asset_id, bed_number, status) VALUES ($1, 1, 'PY-1', 'Available') RETURNING bed_id", [id.h])).rows[0].bed_id;
  const r = await api("POST", "/api/ipd/admission", { token: id.token, body: { hospital_id: id.h, patient_id: id.patient, bed_id: bed, admitted_by: id.emp, admission_type: "Planned Admission",
    initial_deposit: 5000, payment_mode: "Cash", payments: [{ mode: "card", amount: 3000 }, { mode: "Cash", amount: 2000 }] } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const admissionId = r.data.data.admission.admission_id;
  const rows = (await sql("SELECT payment_mode, amount::float AS amount FROM advance_payments WHERE admission_id = $1 ORDER BY advance_payment_id", [admissionId])).rows;
  assert.deepEqual(rows.map((d) => [d.payment_mode, d.amount]), [["card", 3000], ["cash", 2000]]);
  const p = await api("GET", `/api/print/advance/${admissionId}`, { token: id.token });
  assert.equal(p.status, 200, JSON.stringify(p.data));
  const text = Buffer.from(p.data.data.data, "base64").toString("latin1");
  assert.match(text, /Deposit /);
  assert.match(text, /Paid by Card/);
  assert.match(text, /Paid by Cash/);
});
