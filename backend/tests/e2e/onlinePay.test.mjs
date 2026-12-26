// Pay a bill online, through the real server with a pretend Razorpay: link, order, signed confirmation, webhook, replays.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import pg from "pg";
import { env, resetDb, startServer, api, BASE, adminToken } from "./harness.mjs";

const KEY = "rzp_test_fake", SECRET = "fake_secret", HOOK = "fake_hook";
let orders = 0, lastOrder;
const fake = http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
    if (req.url === "/orders" && req.headers.authorization === "Basic " + Buffer.from(`${KEY}:${SECRET}`).toString("base64")) {
      lastOrder = JSON.parse(b); res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ id: `order_${++orders}` }));
    }
    res.statusCode = 401; res.end("{}");
  });
});
await new Promise((r) => fake.listen(0, r));
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
await resetDb();
const server = await startServer({ extraEnv: { RAZORPAY_BASE_URL: `http://localhost:${fake.address().port}`, PAYMENT_SECRETS_KEY: "e2e-pay-key", PORTAL_URL: "https://pay.example.test" } });
after(() => { server.stop(); fake.close(); });
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Pay Clinic", email: "pay@example.test", password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const { rows: [emp] } = await sql("SELECT hospital_id FROM employees ORDER BY employee_id LIMIT 1");
const H = emp.hospital_id;
const token = (await api("POST", "/api/auth/login", { body: { email: "pay@example.test", password: "E2e-Passw0rd!", hospital_id: H } })).data.token;
const ad = (await sql("INSERT INTO address (hospital_id) VALUES ($1) RETURNING address_id", [H])).rows[0].address_id;
const co = (await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9333344445') RETURNING contact_id", [H])).rows[0].contact_id;
const pid = (await sql("INSERT INTO patients (hospital_id, first_name, last_name, gender, address_id, contact_id) VALUES ($1,'Meera','Rao','female',$2,$3) RETURNING patient_id", [H, ad, co])).rows[0].patient_id;
const inv = async (no, amt) => (await sql("INSERT INTO billing_invoice (hospital_id, patient_id, invoice_number, total_amount, final_amount) VALUES ($1,$2,$3,$4,$4) RETURNING id", [H, pid, no, amt])).rows[0].id;
const staff = (m, p, body) => api(m, "/api/online-pay" + p, { token, body });
assert.equal((await staff("PUT", "/settings", { razorpayKeyId: KEY, razorpaySecret: SECRET, webhookSecret: HOOK })).status, 200);
const pub = (m, p, body) => api(m, "/api/pay" + p, { body });
const sign = (order, pay) => crypto.createHmac("sha256", SECRET).update(`${order}|${pay}`).digest("hex");
const tokOf = (url) => url.split("/pay/")[1];

test("staff need a login; link only for an unpaid invoice; the same link is reused", async () => {
  assert.equal((await api("POST", "/api/online-pay/link", { body: { invoiceId: 1 } })).status, 401);
  assert.equal((await staff("GET", "/ready")).data.ready, true);
  const id = await inv("INV-P1", 1250.5);
  assert.equal((await staff("POST", "/link", { invoiceId: 99999 })).status, 404);
  const a = (await staff("POST", "/link", { invoiceId: id })).data, b = (await staff("POST", "/link", { invoiceId: id })).data;
  assert.match(a.url, /^https:\/\/pay\.example\.test\/pay\//); assert.equal(a.url, b.url); assert.equal(a.amount, 1250.5);
});

test("the patient page shows the bill; paying needs a signature made with the secret", async () => {
  const id = await inv("INV-P2", 800);
  const tk = tokOf((await staff("POST", "/link", { invoiceId: id })).data.url);
  assert.equal((await pub("GET", "/nonsense")).status, 404);
  let r = await pub("GET", `/${tk}`); assert.equal(r.data.data.status, "open"); assert.equal(r.data.data.amount, 800); assert.equal(r.data.data.hospital, "Pay Clinic"); assert.ok(!JSON.stringify(r.data).includes(SECRET));
  assert.equal((await pub("POST", `/${tk}/verify`, { razorpay_order_id: "x", razorpay_payment_id: "p", razorpay_signature: "y" })).status, 404, "nothing to confirm before an order exists");
  r = await pub("POST", `/${tk}/order`); assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.amount, 80000); assert.equal(lastOrder.amount, 80000); assert.equal(lastOrder.currency, "INR");
  const order = r.data.orderId;
  assert.equal((await pub("POST", `/${tk}/verify`, { razorpay_order_id: order, razorpay_payment_id: "pay_1", razorpay_signature: "forged" })).status, 400);
  assert.equal((await sql("SELECT is_paid FROM billing_invoice WHERE id=$1", [id])).rows[0].is_paid, false, "a forged confirmation pays nothing");
  r = await pub("POST", `/${tk}/verify`, { razorpay_order_id: order, razorpay_payment_id: "pay_1", razorpay_signature: sign(order, "pay_1") });
  assert.equal(r.data.paid, true);
  assert.equal((await sql("SELECT is_paid FROM billing_invoice WHERE id=$1", [id])).rows[0].is_paid, true);
  const p = (await sql("SELECT payment_mode, payment_reference, amount FROM billing_payments WHERE invoice_id=$1", [id])).rows;
  assert.deepEqual([p.length, p[0].payment_mode, p[0].payment_reference, Number(p[0].amount)], [1, "online", "pay_1", 800]);
  // the same confirmation again, or a webhook for it, adds nothing
  await pub("POST", `/${tk}/verify`, { razorpay_order_id: order, razorpay_payment_id: "pay_1", razorpay_signature: sign(order, "pay_1") });
  assert.equal((await sql("SELECT count(*)::int n FROM billing_payments WHERE invoice_id=$1", [id])).rows[0].n, 1);
  assert.equal((await pub("GET", `/${tk}`)).data.data.status, "paid");
  assert.equal((await pub("POST", `/${tk}/order`)).status, 400, "a paid bill takes no new order");
  assert.equal((await staff("POST", "/link", { invoiceId: id })).status, 400, "no link for a paid invoice");
});

test("webhook: signed and matching amount pays the bill if the patient never came back; bad ones are ignored", async () => {
  const id = await inv("INV-P3", 300);
  const tk = tokOf((await staff("POST", "/link", { invoiceId: id })).data.url);
  const order = (await pub("POST", `/${tk}/order`)).data.orderId;
  const hook = (ev, sig) => fetch(`${BASE}/api/pay/webhook`, { method: "POST", headers: { "content-type": "application/json", "x-razorpay-signature": sig(ev) }, body: ev });
  const good = (s) => crypto.createHmac("sha256", HOOK).update(s).digest("hex");
  const ev = (amount) => JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_w1", order_id: order, amount } } } });
  assert.equal((await hook(ev(30000), () => "bad")).status, 401);
  await hook(ev(100), good);
  assert.equal((await sql("SELECT is_paid FROM billing_invoice WHERE id=$1", [id])).rows[0].is_paid, false, "wrong amount is not accepted");
  assert.equal((await hook(ev(30000), good)).status, 200);
  assert.equal((await sql("SELECT is_paid FROM billing_invoice WHERE id=$1", [id])).rows[0].is_paid, true);
  await hook(ev(30000), good);
  assert.equal((await sql("SELECT count(*)::int n FROM billing_payments WHERE invoice_id=$1", [id])).rows[0].n, 1);
  assert.equal((await staff("GET", `/invoice/${id}`)).data.data[0].status, "paid");
});

test("an invoice paid at the desk after the link was made is flagged, not double-counted", async () => {
  const id = await inv("INV-P4", 450);
  const tk = tokOf((await staff("POST", "/link", { invoiceId: id })).data.url);
  const order = (await pub("POST", `/${tk}/order`)).data.orderId;
  await sql("UPDATE billing_invoice SET is_paid=true WHERE id=$1", [id]);
  const r = await pub("POST", `/${tk}/verify`, { razorpay_order_id: order, razorpay_payment_id: "pay_late", razorpay_signature: sign(order, "pay_late") });
  assert.equal(r.status, 200); assert.match(r.data.note || "", /confirm it at the desk/);
  assert.equal((await staff("GET", `/invoice/${id}`)).data.data[0].status, "paid_needs_review");
  assert.equal((await sql("SELECT count(*)::int n FROM billing_payments WHERE invoice_id=$1", [id])).rows[0].n, 0);
});
