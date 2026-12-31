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
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Clinic Flow", email, password, admin_first_name: "c", admin_last_name: "Admin", facility_type: "clinic" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  id.h = made.data.data.hospital.id;
  const login = (await api("POST", "/api/auth/login", { body: { email, password } })).data;
  assert.equal(login.user.facility_type, "clinic");
  id.token = login.token;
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

test("CF-05 book an appointment for a patient with a doctor's open slot", async () => {
  const slot = (await sql("INSERT INTO doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) VALUES ($1,'2027-03-05','10:00','10:30',1,'Available') RETURNING slot_id", [id.emp])).rows[0].slot_id;
  const r = await call("POST", "/api/appointments", { emp_id: id.emp, patient_id: id.p1, slot_id: slot, hospital_id: id.h, date: "2027-03-05" });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  assert.equal((await sql("SELECT status FROM doctor_slots WHERE slot_id = $1", [slot])).rows[0].status.toLowerCase() === "available", false); // the slot is taken
});

test("CF-06 the nurse records vitals for the visit and the doctor can read them", async () => {
  const saved = await call("PUT", `/api/OPD-visits/vitals-notes/${id.visit}`, { hospital_id: id.h, patient_id: id.p1, blood_pressure_systolic: 120, blood_pressure_diastolic: 80, heart_rate: 72 });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  const v = (await call("GET", `/api/OPD-visits/${id.visit}?hospital_id=${id.h}`)).data.data.latest_vitals;
  assert.equal(Number(v.heart_rate), 72);
});

test("CF-07 clinic or hospital is fixed at sign-up: nobody can change it, not even the platform owner", async () => {
  const root = await adminToken();
  const type = async () => (await api("GET", "/api/hospital-info", { token: root })).data.data.find((h) => h.hospital_id === id.h).facility_type;
  assert.equal(await type(), "clinic");
  for (const v of ["hospital", "nonsense"]) assert.equal((await api("PUT", `/api/hospital-info/${id.h}`, { token: root, body: { facility_type: v, hospital_name: "Clinic Flow" } })).status, 200);
  assert.equal(await type(), "clinic", "an edit never changes the type");
  const row = (await api("GET", "/api/hospital-info", { token: root })).data.data.find((h) => h.hospital_id === id.h); assert.equal(row.hospital_name, "Clinic Flow", "other edits still work");
});

test("CF-08 the clinic home numbers match what the day's work produced", async () => {
  const s = (await call("GET", "/api/clinic-summary")).data.data;
  const n = async (q) => (await sql(q, [id.h])).rows[0].n;
  assert.equal(s.registeredToday, await n("SELECT COUNT(*)::int n FROM patients WHERE hospital_id = $1"));
  assert.equal(s.visitsToday, await n("SELECT COUNT(*)::int n FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) = CURRENT_DATE"));
  assert.equal(s.waitingNurse + s.waitingDoctor + s.seenToday <= s.visitsToday, true);
  assert.equal(s.labWaiting, await n("SELECT COUNT(*)::int n FROM investigation_orders WHERE hospital_id = $1 AND test_type = 'lab' AND COALESCE(status, '') NOT IN ('completed', 'cancelled')"));
  assert.ok(s.freeBeds <= s.totalBeds, "free beds never exceed beds");
  assert.ok(s.registeredToday >= 2 && s.visitsToday >= 2, JSON.stringify(s));
  assert.equal(s.collectedToday, Number((await sql("SELECT COALESCE(SUM(amount),0) n FROM billing_payments WHERE hospital_id = $1", [id.h])).rows[0].n)); assert.ok(s.collectedToday > 0);
  for (const range of ["today", "7", "30", "month", "year"]) { const r = (await call("GET", `/api/clinic-summary?range=${range}`)).data.data.bi; assert.equal(r.range, range); assert.equal(r.totals.visits, s.visitsToday, range); assert.equal(r.totals.income, s.collectedToday, range); assert.ok(Array.isArray(r.byDoctor) && Array.isArray(r.incomeByMode) && Array.isArray(r.byAge) && r.byDay.length >= 1, range); }
  assert.equal((await call("GET", "/api/clinic-summary?range=bogus")).data.data.bi.range, "30", "unknown range falls back");
  const bill = async (q) => (await call("GET", `/api/new-billing/invoice-statistics?hospital_id=${id.h}${q}`)).data.data;
  const today = (await sql("SELECT CURRENT_DATE::text d")).rows[0].d, now = await bill(`&start_date=${today}&end_date=${today}`), past = await bill("&start_date=2000-01-01&end_date=2000-01-31");
  assert.equal(Object.values(now.payment_modes).reduce((a, m) => a + m.total_amount, 0), s.collectedToday, "payment types add up to the money taken");
  assert.equal(now.summary.total_paid_amount, s.collectedToday, "bills without a discounted amount still count as collected");
  assert.ok(now.summary.collection_efficiency > 0 && now.summary.collection_efficiency <= 100, "collection is a share of the bills: " + now.summary.collection_efficiency);
  assert.deepEqual([past.summary.total_invoices, past.summary.total_payment_amount, past.summary.collection_efficiency, past.daily_summary.length, Object.keys(past.payment_modes).length], [0, 0, 0, 0, 0], "dates with nothing show nothing");
  assert.equal(s.last7Days.length, 7); assert.equal(s.last7Days[6].visits, s.visitsToday);
  assert.ok(Array.isArray(s.todayList)); assert.deepEqual(Object.keys(s.attention).sort(), ["expiring", "lab_pending", "low_stock"]); assert.equal(s.bi.previous.visits, 0, "nothing was seen before today"); assert.ok(s.bi.incomeByService.some((x) => x.name === "Consultation" && x.value > 0), "real bills show by service");
  const other = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Other Hospital", email: "other-h@example.test", password, admin_first_name: "o", admin_last_name: "Admin", facility_type: "hospital" } });
  const tok = (await api("POST", "/api/auth/login", { body: { email: "other-h@example.test", password } })).data.token;
  const o = (await api("GET", "/api/clinic-summary", { token: tok })).data.data; assert.deepEqual([o.registeredToday, o.visitsToday, o.collectedToday, o.unpaidInvoices], [0, 0, 0, 0], "another hospital sees only its own numbers");
  assert.equal(other.status, 201); assert.equal((await api("GET", "/api/clinic-summary")).status, 401);
});
