// Online booking: the clinic's page is private until switched on; a patient books, moves and cancels only their own slot.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import jwt from "jsonwebtoken";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server;
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return (await c.query(text, values)).rows; } finally { await c.end(); }
};
const x = {};
const token = (patient, hospital) => jwt.sign({ id: patient, hospital_id: hospital, role: "patient" }, env.JWT_SECRET, { expiresIn: "1h" });
const clinic = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor", facility_type: "clinic" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id;
  const admin = (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token;
  const doctor = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [h]))[0].employee_id;
  await sql("UPDATE employees SET role = 'Doctor' WHERE employee_id = $1", [doctor]);
  await sql("INSERT INTO consultation_master (hospital_id, emp_id, price) VALUES ($1, $2, 450)", [h, doctor]);
  const shift = (await sql("INSERT INTO doctor_shift_master (hospital_id, employee_id, shift_date, from_time, to_time, slot_duration) VALUES ($1, $2, CURRENT_DATE + 2, '10:00', '12:00', 15) RETURNING shift_id", [h, doctor]))[0].shift_id;
  const slots = [];
  for (const [t, n] of [["10:00", 1], ["10:15", 2], ["10:30", 3], ["10:45", 4]])
    slots.push((await sql("INSERT INTO doctor_slots (shift_id, employee_id, slot_date, slot_start_time, slot_end_time, slot_no) VALUES ($1, $2, CURRENT_DATE + 2, $3, $3::time + interval '15 min', $4) RETURNING slot_id", [shift, doctor, t, n]))[0].slot_id);
  return { h, admin, doctor, shift, slots };
};
const patient = async (c, first, phone) => {
  const r = await api("POST", "/api/patients", { token: c.admin, body: { hospital_id: c.h, FirstName: first, LastName: "Rao", Gender: "Male", DateOfBirth: "1990-01-01", PhoneNumber: phone, PrivacyConsent: "true" } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const id = r.data.patient?.patient_id ?? r.data.data?.patient_id;
  return { id, token: token(id, c.h) };
};

before(async () => {
  await resetDb();
  server = await startServer();
  x.a = await clinic("Booking Clinic", "bk1@example.test");
  x.b = await clinic("Other Clinic", "bk2@example.test");
  x.p1 = await patient(x.a, "Asha", "9876502001");
  x.p2 = await patient(x.a, "Vikram", "9876502002");
}, { timeout: 600000 });
after(() => server?.stop());

const call = (method, url, t, body) => api(method, url, { token: t, body });

test("PB-01 nothing is public until the clinic switches booking on; only its admin can", async () => {
  assert.equal((await call("GET", `/api/public-clinic/${x.a.h}`)).status, 404);
  assert.equal((await call("GET", `/api/public-clinic/${x.a.h}/slots?doctor=${x.a.doctor}`)).status, 404);
  assert.equal((await call("POST", "/api/portal/bookings", x.p1.token, { slot_id: x.a.slots[0] })).status, 403);
  const nurse = jwt.sign({ id: 9, hospital_id: x.a.h, role: "nurse" }, env.JWT_SECRET);
  assert.equal((await call("PUT", "/api/portal-link", nurse, { online_booking: true })).status, 403);
  const on = await call("PUT", "/api/portal-link", x.a.admin, { online_booking: true });
  assert.equal(on.data.online_booking, true, JSON.stringify(on.data));
  const page = await call("GET", `/api/public-clinic/${x.a.h}`);
  assert.equal(page.status, 200, JSON.stringify(page.data));
  assert.deepEqual(page.data.data.doctors.map((d) => d.fee), [450]);
  assert.ok(!JSON.stringify(page.data).includes("@example.test"), "no staff email on a public page");
  assert.equal((await call("GET", `/api/public-clinic/${x.a.h}/slots?doctor=${x.a.doctor}`)).data.data.length, 4);
  assert.equal((await call("GET", `/api/public-clinic/${x.a.h}/slots?doctor=${x.b.doctor}`)).data.data.length, 0, "another clinic's doctor");
  assert.equal((await call("GET", `/api/public-clinic/${x.b.h}`)).status, 404);
});

test("PB-02 book: token number, once per slot, once a day per doctor, not another clinic's slot", async () => {
  const r = await call("POST", "/api/portal/bookings", x.p1.token, { slot_id: x.a.slots[0], patient_id: x.p2.id });
  assert.ok([201, 403].includes(r.status));
  const first = r.status === 201 ? r : await call("POST", "/api/portal/bookings", x.p1.token, { slot_id: x.a.slots[0] });
  assert.equal(first.status, 201, JSON.stringify(first.data)); assert.equal(first.data.data.token, 1);
  x.booking = first.data.data.appointment_id;
  assert.equal((await sql("SELECT patient_id FROM appointments WHERE appointment_id = $1", [x.booking]))[0].patient_id, x.p1.id, "the token decides who it is for");
  assert.equal((await call("POST", "/api/portal/bookings", x.p2.token, { slot_id: x.a.slots[0] })).status, 409, "taken");
  assert.equal((await call("POST", "/api/portal/bookings", x.p1.token, { slot_id: x.a.slots[1] })).status, 409, "same doctor, same day");
  assert.equal((await call("POST", "/api/portal/bookings", x.p2.token, { slot_id: x.b.slots[0] })).status, 409, "other clinic's slot");
  assert.equal((await call("POST", "/api/portal/bookings", x.a.admin, { slot_id: x.a.slots[1] })).status, 403, "staff use the staff screens");
  assert.equal((await call("GET", `/api/public-clinic/${x.a.h}/slots?doctor=${x.a.doctor}`)).data.data.length, 3);
});

test("PB-03 two people, one slot: exactly one gets it", async () => {
  const p3 = await patient(x.a, "Nina", "9876502003");
  const rs = await Promise.all([x.p2, p3].map((p) => call("POST", "/api/portal/bookings", p.token, { slot_id: x.a.slots[1] })));
  assert.deepEqual(rs.map((r) => r.status).sort(), [201, 409], JSON.stringify(rs.map((r) => r.data)));
});

test("PB-04 move and cancel only your own", async () => {
  assert.equal((await call("POST", `/api/portal/bookings/${x.booking}/cancel`, x.p2.token)).status, 404, "someone else's");
  assert.equal((await call("POST", `/api/portal/bookings/${x.booking}/reschedule`, x.p2.token, { slot_id: x.a.slots[2] })).status, 404);
  const moved = await call("POST", `/api/portal/bookings/${x.booking}/reschedule`, x.p1.token, { slot_id: x.a.slots[2] });
  assert.equal(moved.status, 200, JSON.stringify(moved.data));
  const status = async (id) => (await sql("SELECT status FROM doctor_slots WHERE slot_id = $1", [id]))[0].status;
  assert.deepEqual([await status(x.a.slots[0]), await status(x.a.slots[2])], ["Available", "Booked"]);
  assert.equal((await call("POST", `/api/portal/bookings/${x.booking}/cancel`, x.p1.token)).status, 200);
  assert.equal(await status(x.a.slots[2]), "Available");
  assert.equal((await call("POST", `/api/portal/bookings/${x.booking}/cancel`, x.p1.token)).status, 404, "already cancelled");
});

test("PB-05 bills and payments are the patient's own", async () => {
  const inv = (await sql("INSERT INTO billing_invoice (patient_id, hospital_id, invoice_number, total_amount, is_paid) VALUES ($1, $2, 'INV-PB-1', 450, true) RETURNING id", [x.p1.id, x.a.h]))[0].id;
  await sql("INSERT INTO billing_payments (invoice_id, patient_id, hospital_id, amount, payment_mode) VALUES ($1, $2, $3, 450, 'UPI')", [inv, x.p1.id, x.a.h]);
  const mine = await call("GET", "/api/portal/bills", x.p1.token);
  assert.equal(mine.status, 200, JSON.stringify(mine.data));
  assert.deepEqual(mine.data.data.map((b) => [b.invoice_number, b.amount, b.paid, b.modes]), [["INV-PB-1", 450, 450, "UPI"]]);
  assert.equal((await call("GET", "/api/portal/bills", x.p2.token)).data.data.length, 0);
});

test("PB-06 add a family member under the same number", async () => {
  const r = await call("POST", "/api/portal/family", x.p1.token, { first_name: "Mira", last_name: "Rao", relationship: "child", gender: "Female", date_of_birth: "2018-05-05", hospital_id: x.b.h, parent_patient_id: x.p2.id });
  assert.ok([200, 201].includes(r.status), JSON.stringify(r.data));
  const row = (await sql("SELECT hospital_id, parent_patient_id, relationship FROM patients WHERE first_name = 'Mira'"))[0];
  assert.deepEqual(row, { hospital_id: x.a.h, parent_patient_id: x.p1.id, relationship: "child" });
  assert.equal((await call("POST", "/api/portal/family", x.p1.token, { first_name: "Z", last_name: "Q", relationship: "boss" })).status, 400);
});

test("PB-07 no online booking on the clinic's holiday", async () => {
  await sql("INSERT INTO holidays (hospital_id, holiday_date, name) VALUES ($1, CURRENT_DATE + 2, 'Closed')", [x.a.h]);
  assert.equal((await call("GET", `/api/public-clinic/${x.a.h}/slots?doctor=${x.a.doctor}`)).data.data.length, 0);
  assert.equal((await call("POST", "/api/portal/bookings", x.p2.token, { slot_id: x.a.slots[3] })).status, 409);
});
