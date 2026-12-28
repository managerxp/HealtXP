// Paying the consultation fee while booking, and refunds, against a pretend Razorpay.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import pg from "pg";
import jwt from "jsonwebtoken";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

const KEY = "rzp_test_fake", SECRET = "fake_secret";
let orders = 0, down = false;
const refunds = [];
const fake = http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
    res.setHeader("content-type", "application/json");
    if (req.url === "/orders") return res.end(JSON.stringify({ id: `order_${++orders}` }));
    const m = req.url.match(/^\/payments\/(\w+)\/refund$/);
    if (m && !down) { refunds.push({ payment: m[1], ...JSON.parse(b) }); return res.end(JSON.stringify({ id: `rfnd_${refunds.length}` })); }
    res.statusCode = 400; res.end("{}");
  });
});
await new Promise((r) => fake.listen(0, r));
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
await resetDb();
const server = await startServer({ extraEnv: { RAZORPAY_BASE_URL: `http://localhost:${fake.address().port}`, PAYMENT_SECRETS_KEY: "e2e-pay-key" } });
after(() => { server.stop(); fake.close(); });
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { return (await c.query(t, v)).rows; } finally { await c.end(); } };

const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Fee Clinic", email: "fee@example.test", password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor", facility_type: "clinic" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const H = made.data.data.hospital.id;
const admin = (await api("POST", "/api/auth/login", { body: { email: "fee@example.test", password: "E2e-Passw0rd!" } })).data.token;
const doctor = (await sql("SELECT employee_id FROM employees WHERE hospital_id=$1 LIMIT 1", [H]))[0].employee_id;
await sql("UPDATE employees SET role='Doctor' WHERE employee_id=$1", [doctor]);
await sql("INSERT INTO consultation_master (hospital_id, emp_id, price) VALUES ($1,$2,450)", [H, doctor]);
assert.equal((await api("PUT", "/api/portal-link", { token: admin, body: { online_booking: true } })).status, 200);
assert.equal((await api("PUT", "/api/online-pay/settings", { token: admin, body: { razorpayKeyId: KEY, razorpaySecret: SECRET } })).status, 200);
const shift = (await sql("INSERT INTO doctor_shift_master (hospital_id, employee_id, shift_date, from_time, to_time, slot_duration) VALUES ($1,$2,CURRENT_DATE+2,'10:00','12:00',15) RETURNING shift_id", [H, doctor]))[0].shift_id;
const slot = async (time, days) => (await sql("INSERT INTO doctor_slots (shift_id, employee_id, slot_date, slot_start_time, slot_end_time) VALUES ($1,$2,CURRENT_DATE+$4::int,$3,$3::time + interval '15 min') RETURNING slot_id", [shift, doctor, time, days]))[0].slot_id;
const patient = async (first, phone) => {
  const r = await api("POST", "/api/patients", { token: admin, body: { hospital_id: H, FirstName: first, LastName: "Rao", Gender: "Female", DateOfBirth: "1990-01-01", PhoneNumber: phone, PrivacyConsent: "true" } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const id = r.data.patient?.patient_id ?? r.data.data?.patient_id;
  return jwt.sign({ id, hospital_id: H, role: "patient" }, env.JWT_SECRET, { expiresIn: "1h" });
};
const asha = await patient("Asha", "9876503001"), vik = await patient("Vikram", "9876503002");
const sign = (order, pay) => crypto.createHmac("sha256", SECRET).update(`${order}|${pay}`).digest("hex");
const book = async (t, time, days) => (await api("POST", "/api/portal/bookings", { token: t, body: { slot_id: await slot(time, days) } })).data.data.appointment_id;
const payFee = (t, id) => api("POST", `/api/portal/bookings/${id}/pay`, { token: t });
const mine = async (t, id) => (await api("GET", "/api/portal/appointments", { token: t })).data.appointments.find((a) => a.appointment_id === id);
const complete = async (tk, payId) => {
  const order = (await api("POST", `/api/pay/${tk}/order`)).data.orderId;
  return api("POST", `/api/pay/${tk}/verify`, { body: { razorpay_order_id: order, razorpay_payment_id: payId, razorpay_signature: sign(order, payId) } });
};
const net = async (ref) => Number((await sql("SELECT COALESCE(SUM(amount),0) n FROM billing_payments WHERE hospital_id=$1 AND invoice_id=(SELECT invoice_id FROM online_payments WHERE gateway_payment_id=$2)", [H, ref]))[0].n);
let first;

test("BP-01 a patient pays their own booking; the bill is made only when the money arrives", async () => {
  first = await book(asha, "10:00", 2);
  assert.equal((await payFee(vik, first)).status, 404, "someone else's booking");
  const a = await payFee(asha, first); assert.equal(a.status, 200, JSON.stringify(a.data));
  assert.equal((await payFee(asha, first)).data.data.token, a.data.data.token, "same link twice");
  const tk = a.data.data.token;
  const page = (await api("GET", `/api/pay/${tk}`)).data.data;
  assert.deepEqual([page.amount, page.status], [450, "open"]); assert.match(page.booking, /^Consultation with Dr /);
  assert.equal((await sql("SELECT count(*)::int n FROM billing_invoice WHERE hospital_id=$1", [H]))[0].n, 0, "no bill before payment");
  assert.equal((await complete(tk, "pay_a")).data.paid, true);
  const [row] = await sql("SELECT o.status, i.is_paid, i.total_amount FROM online_payments o JOIN billing_invoice i ON i.id=o.invoice_id WHERE o.token=$1", [tk]);
  assert.deepEqual([row?.status, row?.is_paid, Number(row?.total_amount)], ["paid", true, 450]);
  assert.equal((await mine(asha, first)).payment, "paid");
  assert.equal((await payFee(asha, first)).status, 409, "not twice");
  const list = (await api("GET", "/api/appointments", { token: admin })).data.data;
  assert.equal(list.find((x) => x.appointment_id === first)?.fee_paid_online, 450, "the desk can see it");
});

test("BP-02 cancelling makes a refund due; only the admin can send it, once", async () => {
  assert.equal((await api("GET", "/api/online-pay/refunds", { token: admin })).data.data.length, 0);
  assert.equal((await api("POST", `/api/portal/bookings/${first}/cancel`, { token: asha })).status, 200);
  assert.equal(refunds.length, 0, "nothing goes back by itself");
  const [due] = (await api("GET", "/api/online-pay/refunds", { token: admin })).data.data;
  assert.deepEqual([due.due, due.amount], [true, 450]);
  const url = `/api/online-pay/refund/${due.online_payment_id}`;
  const desk = jwt.sign({ id: doctor, hospital_id: H, role: "Receptionist" }, env.JWT_SECRET);
  assert.equal((await api("POST", url, { token: desk })).status, 403);
  assert.equal((await api("POST", url, { token: asha })).status, 403);
  down = true;
  assert.equal((await api("POST", url, { token: admin })).status, 502);
  down = false;
  const [a, b] = await Promise.all([api("POST", url, { token: admin }), api("POST", url, { token: admin })]);
  assert.deepEqual([a.status, b.status].sort(), [200, 409], JSON.stringify([a.data, b.data]));
  assert.deepEqual(refunds, [{ payment: "pay_a", amount: 45000 }]);
  assert.match((a.status === 200 ? a : b).data.message, /^Refunded\. The money/);
  assert.equal(await net("pay_a"), 0, "taken off the day's takings");
  const posted = await sql("SELECT source_table FROM accounting_vouchers WHERE hospital_id=$1 AND status='POSTED' AND source_table IN ('billing_invoice','billing_payments')", [H]);
  assert.deepEqual(posted, [], "both accounting entries reversed");
  assert.equal((await mine(asha, first)).payment, "refunded");
  assert.equal((await api("GET", "/api/portal/bills", { token: asha })).data.data[0].refunded, true);
});

test("BP-03 money that arrives after a cancellation is not billed and shows as a refund due", async () => {
  const id = await book(vik, "10:15", 3);
  const tk = (await payFee(vik, id)).data.data.token;
  const order = (await api("POST", `/api/pay/${tk}/order`)).data.orderId;
  assert.equal((await api("POST", `/api/portal/bookings/${id}/cancel`, { token: vik })).status, 200);
  assert.equal((await api("GET", `/api/pay/${tk}`)).data.data.status, "cancelled");
  assert.equal((await api("POST", `/api/pay/${tk}/order`)).status, 400);
  await api("POST", `/api/pay/${tk}/verify`, { body: { razorpay_order_id: order, razorpay_payment_id: "pay_late", razorpay_signature: sign(order, "pay_late") } });
  const due = (await api("GET", "/api/online-pay/refunds", { token: admin })).data.data.find((r) => r.due);
  assert.equal(due?.gateway_payment_id, "pay_late");
  assert.equal((await api("POST", `/api/online-pay/refund/${due.online_payment_id}`, { token: admin })).status, 200);
  assert.equal(refunds.at(-1).payment, "pay_late");
});

test("BP-04 the desk's list shows the date and time of an online booking", async () => {
  const row = (await api("GET", "/api/appointments", { token: admin })).data.data.find((x) => x.appointment_id === first);
  assert.match(row.booked_for, /^on \d{4}-\d{2}-\d{2} at 10:00:00$/);
});

test("BP-05 each clinic's settings are its own, admin only, and secrets never come back", async () => {
  const s = (await api("GET", "/api/online-pay/settings", { token: admin })).data.data;
  assert.equal(s.razorpaySecretSaved, true);
  assert.ok(!JSON.stringify(s).includes(SECRET));
  const stored = (await sql("SELECT razorpay_secret FROM clinic_payments WHERE hospital_id=$1", [H]))[0].razorpay_secret;
  assert.ok(stored && !stored.includes(SECRET), "stored encrypted");
  const desk = jwt.sign({ id: doctor, hospital_id: H, role: "Receptionist" }, env.JWT_SECRET);
  assert.equal((await api("PUT", "/api/online-pay/settings", { token: desk, body: { upiId: "thief@bank" } })).status, 403);
  assert.equal((await api("PUT", "/api/online-pay/settings", { token: admin, body: { bankLink: "javascript:alert(1)" } })).status, 400);
  assert.equal((await api("PUT", "/api/online-pay/settings", { token: admin, body: { razorpayKeyId: "rzp_test_other" } })).status, 400, "a new key needs its secret");
});

test("BP-06 UPI: the patient says they paid, the desk confirms, and only then is it on the bill; refunds are recorded by hand", async () => {
  assert.equal((await api("PUT", "/api/online-pay/settings", { token: admin, body: { upiId: "clinic@okbank", upiName: "Fee Clinic" } })).status, 200);
  const id = await book(asha, "10:30", 4);
  const tk = (await payFee(asha, id)).data.data.token;
  const page = (await api("GET", `/api/pay/${tk}`)).data.data;
  assert.deepEqual([page.razorpay, page.upi.id], [false, "clinic@okbank"]);
  assert.equal((await api("POST", `/api/pay/${tk}/order`)).status, 503);
  assert.equal((await api("POST", `/api/pay/${tk}/claim`, { body: { reference: "12" } })).status, 400);
  assert.equal((await api("POST", `/api/pay/${tk}/claim`, { body: { reference: "UTR123456" } })).status, 200);
  assert.equal((await mine(asha, id)).payment, "checking");
  const before = (await sql("SELECT count(*)::int n FROM billing_payments WHERE hospital_id=$1", [H]))[0].n;
  const [wait] = (await api("GET", "/api/online-pay/to-check", { token: admin })).data.data;
  assert.deepEqual([wait.reference, wait.amount], ["UTR123456", 450]);
  assert.equal((await api("POST", `/api/online-pay/confirm/${wait.online_payment_id}`, { token: asha, body: { received: true } })).status, 403);
  assert.equal((await api("POST", `/api/online-pay/confirm/${wait.online_payment_id}`, { token: admin, body: { received: true } })).status, 200);
  assert.equal((await sql("SELECT count(*)::int n FROM billing_payments WHERE hospital_id=$1", [H]))[0].n, before + 1);
  assert.equal((await mine(asha, id)).payment, "paid");
  await api("POST", `/api/portal/bookings/${id}/cancel`, { token: asha });
  const sent = refunds.length;
  const due = (await api("GET", "/api/online-pay/refunds", { token: admin })).data.data.find((r) => r.due);
  assert.equal(due.gateway, "manual");
  assert.equal((await api("POST", `/api/online-pay/refund/${due.online_payment_id}`, { token: admin })).status, 200);
  assert.equal(refunds.length, sent, "nothing is sent through a gateway");
  assert.equal((await mine(asha, id)).payment, "refunded");
});

