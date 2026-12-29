// A clinic pays for its plan and extra branches, through the real server with a pretend Razorpay.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import crypto from "node:crypto";
import pg from "pg";
import { env, resetDb, startServer, api, BASE, adminToken } from "./harness.mjs";

const KEY = "rzp_test_platform", SECRET = "platform_secret", HOOK = "platform_hook";
let orders = 0;
const fake = http.createServer((req, res) => {
  let b = ""; req.on("data", (d) => (b += d)); req.on("end", () => {
    if (req.url === "/orders" && req.headers.authorization === "Basic " + Buffer.from(`${KEY}:${SECRET}`).toString("base64")) {
      res.setHeader("content-type", "application/json"); return res.end(JSON.stringify({ id: `order_${++orders}` }));
    }
    res.statusCode = 401; res.end("{}");
  });
});
await new Promise((r) => fake.listen(0, r));
await resetDb();
const server = await startServer({ extraEnv: { RAZORPAY_BASE_URL: `http://localhost:${fake.address().port}`, PLATFORM_RAZORPAY_KEY_ID: KEY, PLATFORM_RAZORPAY_SECRET: SECRET, PLATFORM_GST_PERCENT: "18", PLATFORM_RAZORPAY_WEBHOOK_SECRET: HOOK, PLATFORM_LEGAL_NAME: "Seller <Test>", PLATFORM_ADDRESS: "1 Test Road", PLATFORM_GSTIN: "29ABCDE1234F1Z5", PLATFORM_SAC: "000000" } });
after(() => { server.stop(); fake.close(); });

const PASSWORD = "E2e-Passw0rd!";
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Paying Clinic", facility_type: "clinic", email: "paying@example.test", password: PASSWORD, admin_first_name: "Pa", admin_last_name: "Yer" } });
const H = made.data.data.hospital.id;
const token = (await api("POST", "/api/auth/login", { body: { email: "paying@example.test", password: PASSWORD } })).data.token;
const plan = (await api("GET", "/api/plans/active", { token })).data.data.find((p) => p.plan_code === "CLINIC_Y");
const state = async () => (await api("GET", `/api/plans/subscription/${H}`, { token })).data.data;
const seats = async () => (await api("GET", "/api/plans/seats", { token })).data.data;
const post = (path, body) => api("POST", `/api/plans/${path}`, { token, body: path === "pay" ? { state: "29", ...body } : body });
const sign = (secret, text) => crypto.createHmac("sha256", secret).update(text).digest("hex");
const paid = (orderId, payId, secret = SECRET) => post("pay/verify", { razorpay_order_id: orderId, razorpay_payment_id: payId, razorpay_signature: sign(secret, `${orderId}|${payId}`) });

test("PP-01 nothing to pay until a plan is asked for; asking does not start it", async () => {
  assert.equal((await post("pay", { what: "plan" })).status, 400);
  assert.equal((await post("subscribe", { hospital_id: H, plan_id: plan.plan_id })).status, 202);
  assert.equal((await state()).has_active_subscription, false);
  assert.equal((await seats()).payment.gstPercent, 18);
});

test("PP-02 the order is exactly the listed price; a forged confirmation is refused; a real one switches it on once", async () => {
  const o = (await post("pay", { what: "plan" })).data;
  assert.equal(o.amount, 3598800, JSON.stringify(o));
  assert.equal((await post("pay", { what: "plan" })).data.orderId, o.orderId, "asking twice gives one order");
  assert.equal((await paid(o.orderId, "pay_1", "wrong")).status, 400);
  assert.equal((await state()).has_active_subscription, false);
  assert.equal((await paid(o.orderId, "pay_1")).status, 200);
  assert.equal((await paid(o.orderId, "pay_1")).status, 200);
  const s = await state();
  assert.equal(s.active_subscription.plan_code, "CLINIC_Y");
  assert.equal(Number(s.active_subscription.amount_paid), 35988);
  assert.equal(s.history.filter((h) => h.status === "active").length, 1);
  assert.equal(s.days_remaining, 365);
  assert.equal((await seats()).requested, null);
  const list = (await api("GET", "/api/plans/invoices", { token })).data.data;
  assert.equal(list.length, 1, "paying twice makes one invoice");
  assert.match(list[0].invoice_no, /^HXP\/\d\d-\d\d\/0001$/);
  const page = await (await fetch(`${BASE}/api/plans/invoices/${list[0].id}`, { headers: { Authorization: `Bearer ${token}` } })).text();
  for (const part of ["Tax Invoice", "Seller &lt;Test&gt;", "CGST 9%", "SGST 9%", "30,498.31", "2,744.84", "2,744.85", "35,988.00", "Thirty Five Thousand"]) assert.ok(page.includes(part), part);
  assert.ok(!page.includes("IGST"));
  assert.equal((await fetch(`${BASE}/api/plans/invoices/${list[0].id}`)).status, 401);
});

test("PP-03 extra branches: Razorpay's own call switches them on, only with the right signature and amount", async () => {
  assert.equal((await post("branches", { branches: 1 })).status, 202);
  assert.equal((await post("pay", { what: "branches", gstin: "wrong" })).status, 400);
  assert.equal((await post("pay", { what: "branches", state: "" })).status, 400, "state is needed for the invoice");
  const o = (await post("pay", { what: "branches", gstin: "27abcde1234f1z5" })).data;
  assert.equal(o.amount, 999900, JSON.stringify(o));
  const call = async (amount, secret) => {
    const raw = JSON.stringify({ event: "payment.captured", payload: { payment: { entity: { id: "pay_2", order_id: o.orderId, amount } } } });
    return (await fetch(`${BASE}/api/plan-pay/webhook`, { method: "POST", body: raw, headers: { "x-razorpay-signature": sign(secret, raw), "content-type": "application/json" } })).status;
  };
  assert.equal(await call(o.amount, "wrong"), 401);
  assert.equal(await call(100, HOOK), 200);
  assert.equal((await seats()).branches.active, null, "a smaller amount does not switch it on");
  assert.equal(await call(o.amount, HOOK), 200);
  assert.equal((await seats()).branches.active.branches, 1);
  const newest = (await api("GET", "/api/plans/invoices", { token })).data.data[0];
  assert.match(newest.invoice_no, /0002$/);
  const page = await (await fetch(`${BASE}/api/plans/invoices/${newest.id}`, { headers: { Authorization: `Bearer ${token}` } })).text();
  assert.ok(page.includes("IGST 18%") && !page.includes("CGST") && page.includes("27ABCDE1234F1Z5"), "another state is charged IGST");
});

test("PP-04 more doctors mid-year: pay the difference, the end date stays", async () => {
  const before = (await state()).active_subscription.ends_at;
  assert.equal((await post("subscribe", { hospital_id: H, plan_id: plan.plan_id, seats: 6 })).status, 202);
  const o = (await post("pay", { what: "plan" })).data;
  assert.ok(Math.abs(o.total - 7191) < 50, o.total);
  assert.equal((await paid(o.orderId, "pay_3")).status, 200);
  const now = (await state()).active_subscription;
  assert.equal(now.doctor_seats, 6);
  assert.equal(now.ends_at, before);
});

test("PP-05 credit packs: paid for, used only after the free ones, and addable by the super admin", async () => {
  assert.equal((await post("pay", { what: "credits", pack: "nope" })).status, 400);
  const before = (await state()).history.length;
  const o = (await post("pay", { what: "credits", pack: "W5K" })).data;
  assert.equal(o.amount, 175000, "the pack price includes GST");
  assert.equal((await seats()).credits.extra, 0, "nothing before it is paid");
  assert.equal((await paid(o.orderId, "pay_4")).status, 200);
  assert.equal((await paid(o.orderId, "pay_4")).status, 200);
  assert.equal((await seats()).credits.extra, 5000);
  assert.equal((await state()).history.length, before, "a pack does not touch the plan");
  const bill = (await api("GET", "/api/plans/invoices", { token })).data.data[0];
  assert.match(bill.description, /WhatsApp message credits, 5,000/);
  assert.equal(bill.total, 1750);
  const sheet = await (await fetch(`${BASE}/api/plans/invoices/${bill.id}`, { headers: { Authorization: `Bearer ${token}` } })).text();
  for (const part of ["1,483.05", "133.47", "133.48", "1,750.00"]) assert.ok(sheet.includes(part), part);
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  await c.query("INSERT INTO whatsapp_usage (hospital_id, kind, ok) SELECT $1, 'template', TRUE FROM generate_series(1, 1200)", [H]);
  await c.end();
  const now = (await seats()).credits;
  assert.deepEqual([now.left, now.extra, now.over], [0, 4800, 0]);
  const admin = await adminToken(), add = (who, pack) => api("POST", "/api/plans/credits", { token: who, body: { hospital_id: H, pack } });
  assert.equal((await add(token, "W10K")).status, 403);
  assert.equal((await add(admin, "W10K")).status, 201);
  assert.equal((await seats()).credits.extra, 14800);
  // any number agreed with the clinic
  const custom = (credits, amount) => api("POST", "/api/plans/credits", { token: admin, body: { hospital_id: H, credits, amount } });
  assert.equal((await custom(-5, 0)).status, 400);
  assert.equal((await custom(1.5, 0)).status, 400);
  assert.equal((await custom(700, undefined)).status, 400);
  assert.equal((await custom(700, 250)).status, 201);
  assert.equal((await seats()).credits.extra, 15500);
  assert.equal((await seats()).creditOffer.packs.length, 3);
  assert.equal((await api("GET", "/api/public-plans")).data.packs.length, 3);
});

