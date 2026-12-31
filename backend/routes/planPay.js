// Clinics pay ManagerXP for their own plan and extra branches through Razorpay. This is ManagerXP's account
// (server settings below), not the clinic's own keys, which are for money from patients.
// Listed prices INCLUDE GST: the clinic pays the listed amount and the invoice shows the tax taken out of it.
// Off until these are set: PLATFORM_RAZORPAY_KEY_ID, PLATFORM_RAZORPAY_SECRET, PLATFORM_GST_PERCENT (0 to charge no GST),
// PLATFORM_LEGAL_NAME and PLATFORM_ADDRESS (printed on the invoice), and with GST also PLATFORM_GSTIN and PLATFORM_SAC.
// PLATFORM_RAZORPAY_WEBHOOK_SECRET is the backup for a browser closed right after paying.
import express from "express";
import crypto from "node:crypto";
import pool from "../config/database.js";
import { isSuperAdmin } from "../middleware/authz.js";
import { quote, activeDoctors, syncView } from "../utils/seats.js";
import { quoteBranches, billingId } from "../utils/branches.js";
import { tenant } from "../config/tenant.js";
import { CREDIT_PACKS, creditState } from "../utils/credits.js";
import { GST_STATES, stateName, isGstin, splitTax, financialYear, invoiceHtml } from "../utils/gstInvoice.js";

const base = () => process.env.RAZORPAY_BASE_URL || "https://api.razorpay.com/v1";
const hmac = (secret, text) => crypto.createHmac("sha256", secret).update(text).digest("hex");
const same = (a, b) => typeof b === "string" && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("PLAN PAY:", e.message); res.status(500).json({ success: false, message: "Something went wrong with the payment. Please try again." }); });

export function platformPay() {
  const { PLATFORM_RAZORPAY_KEY_ID: id, PLATFORM_RAZORPAY_SECRET: secret, PLATFORM_GST_PERCENT: gst,
    PLATFORM_LEGAL_NAME: name, PLATFORM_ADDRESS: address, PLATFORM_GSTIN: gstin = "", PLATFORM_SAC: sac = "" } = process.env;
  const gstPercent = Number(gst);
  if (!(id && secret && name && address && String(gst ?? "").trim() !== "" && gstPercent >= 0 && gstPercent <= 28)) return null;
  if (gstPercent > 0 && !(isGstin(gstin) && sac)) return null; // tax cannot be charged without these on the invoice
  return { id, secret, gstPercent, sac: gstPercent > 0 ? sac : "", seller: { name, address: address.replace(/\\n/g, "\n"), gstin: gstPercent > 0 ? gstin : "", state: gstPercent > 0 ? gstin.slice(0, 2) : "" } };
}

// what the pay button needs to know: the rate, the states, and the billing details used last time
export async function paymentInfo(hospitalId) {
  const k = platformPay();
  if (!k) return null;
  const last = (await pool.query("SELECT buyer_gstin, buyer_state FROM platform_payments WHERE hospital_id = $1 ORDER BY platform_payment_id DESC LIMIT 1", [hospitalId])).rows[0];
  return { gstPercent: k.gstPercent, states: GST_STATES, gstin: last?.buyer_gstin || "", state: last?.buyer_state || "" };
}

// Saved with the payment so the invoice stays as it was. Numbers have no gaps: the counter rolls back with a failed payment.
async function makeInvoice(c, p) {
  const k = platformPay();
  if (!k) return; // settings removed between order and payment: the plan still starts, the invoice is made by hand
  const info = (await c.query("SELECT hospital_name, address FROM hospital_info WHERE hospital_id = $1", [p.hospital_id])).rows[0];
  const plan = p.plan_id ? (await c.query("SELECT plan_name FROM plans WHERE plan_id = $1", [p.plan_id])).rows[0]?.plan_name : null;
  const fy = financialYear();
  const n = (await c.query("INSERT INTO platform_invoice_numbers (fy, last) VALUES ($1, 1) ON CONFLICT (fy) DO UPDATE SET last = platform_invoice_numbers.last + 1 RETURNING last", [fy])).rows[0].last;
  const amount = Number(p.amount), total = Number(p.total), rate = total > amount ? Math.round(((total - amount) / amount) * 100) : 0;
  const invoice = {
    date: new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", day: "2-digit", month: "short", year: "numeric" }).format(new Date()),
    seller: k.seller, buyer: { name: info.hospital_name, address: info.address || "", gstin: p.buyer_gstin || "", state: p.buyer_state || "" },
    description: p.kind === "credits" ? `HealthXP WhatsApp message credits, ${p.quantity.toLocaleString("en-IN")}` : p.kind === "branches" ? `HealthXP software subscription, ${p.quantity} extra branch${p.quantity > 1 ? "es" : ""}` : `HealthXP software subscription, ${plan || "plan"}${p.quantity ? `, ${p.quantity} doctors` : ""}${p.days ? "" : " (added part)"}`,
    sac: k.sac, amount, total, gstPercent: rate, taxes: rate ? splitTax(amount, total, k.seller.state, p.buyer_state) : {}, paymentId: p.gateway_payment_id,
  };
  await c.query("UPDATE platform_payments SET invoice_no = $2, invoice = $3 WHERE platform_payment_id = $1", [p.platform_payment_id, `HXP/${fy}/${String(n).padStart(4, "0")}`, JSON.stringify(invoice)]);
}

// the plan or branches waiting for money, priced again today; or a credit pack
async function owed(hospitalId, what, packCode) {
  if (what === "credits") {
    const pack = CREDIT_PACKS.find((p) => p.code === packCode);
    if (!pack) return { error: "Choose a credit pack." };
    if ((await billingId(hospitalId)) !== hospitalId) return { error: "This branch shares your main clinic's credits. Buy them from the main clinic." };
    if (!(await creditState(hospitalId))) return { error: "Start a paid plan first, then buy more credits." };
    return { qty: pack.credits, planId: null, amount: pack.price, base: null, days: 0 };
  }
  const facility = (await pool.query("SELECT facility_type FROM hospital_info WHERE hospital_id = $1", [hospitalId])).rows[0]?.facility_type === "clinic" ? "clinic" : "hospital";
  if (what === "branches") {
    const want = (await pool.query("SELECT branches FROM branch_addons WHERE hospital_id = $1 AND status = 'requested' ORDER BY addon_id DESC LIMIT 1", [hospitalId])).rows[0];
    if (!want) return { error: "There is nothing to pay for." };
    const active = (await pool.query("SELECT branches, ends_at FROM branch_addons WHERE hospital_id = $1 AND status = 'active' AND ends_at > CURRENT_TIMESTAMP ORDER BY addon_id DESC LIMIT 1", [hospitalId])).rows[0];
    const q = quoteBranches(facility, want.branches, active);
    if (q.error) return q;
    return { qty: want.branches, planId: null, amount: q.amount, base: q.kind === "new" ? null : active.ends_at, days: q.kind === "add" ? 0 : 365 };
  }
  const want = (await pool.query(
    `SELECT s.doctor_seats, p.* FROM hospital_subscriptions s JOIN plans p ON p.plan_id = s.plan_id
      WHERE s.hospital_id = $1 AND s.status = 'requested' AND p.is_active = TRUE ORDER BY s.subscription_id DESC LIMIT 1`, [hospitalId])).rows[0];
  if (!want) return { error: "There is nothing to pay for." };
  const active = (await pool.query("SELECT * FROM hospital_subscriptions WHERE hospital_id = $1 AND status = 'active' AND ends_at > CURRENT_TIMESTAMP ORDER BY ends_at DESC LIMIT 1", [hospitalId])).rows[0];
  const q = quote(want, want.doctor_seats ?? want.included_doctors, await activeDoctors(pool, hospitalId), active);
  if (q.error) return q;
  return { qty: q.seats, planId: want.plan_id, amount: q.amount, base: q.kind === "new" ? null : active.ends_at, days: q.kind === "add" ? 0 : Number(want.duration_days) };
}

// Switches on what was paid for, once. The row is claimed first, so the browser and the webhook cannot both apply it.
async function settle(orderId, paymentId) {
  const c = await pool.connect();
  let paidPlanFor = null;
  try {
    await c.query("BEGIN");
    const p = (await c.query("UPDATE platform_payments SET status = 'paid', gateway_payment_id = $2, paid_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE order_id = $1 AND status = 'created' RETURNING *", [orderId, paymentId])).rows[0];
    if (p?.kind === "branches") {
      await c.query("DELETE FROM branch_addons WHERE hospital_id = $1 AND status = 'requested'", [p.hospital_id]);
      await c.query("UPDATE branch_addons SET status = 'replaced', updated_at = CURRENT_TIMESTAMP WHERE hospital_id = $1 AND status = 'active'", [p.hospital_id]);
      await c.query("INSERT INTO branch_addons (hospital_id, branches, status, amount, ends_at) VALUES ($1, $2, 'active', $3, COALESCE($4::timestamptz, CURRENT_TIMESTAMP) + $5 * INTERVAL '1 day')",
        [p.hospital_id, p.quantity, p.total, p.base_ends_at, p.days]);
    } else if (p?.kind === "plan") {
      await c.query("DELETE FROM hospital_subscriptions WHERE hospital_id = $1 AND status = 'requested'", [p.hospital_id]);
      await c.query("UPDATE hospital_subscriptions SET status = 'replaced', updated_at = CURRENT_TIMESTAMP WHERE hospital_id = $1 AND status = 'active'", [p.hospital_id]);
      // base_ends_at is text so the database's own clock format comes back unchanged
      await c.query(`INSERT INTO hospital_subscriptions (hospital_id, plan_id, plan_name, is_free_trial, status, starts_at, ends_at, amount_paid, doctor_seats)
        SELECT $1, plan_id, plan_name, FALSE, 'active', CURRENT_TIMESTAMP, COALESCE($3::timestamptz::timestamp, CURRENT_TIMESTAMP) + $4 * INTERVAL '1 day', $5, $6 FROM plans WHERE plan_id = $2`,
        [p.hospital_id, p.plan_id, p.base_ends_at, p.days, p.total, p.quantity]);
    }
    if (p) await makeInvoice(c, p);
    await c.query("COMMIT");
    if (p?.kind === "plan") paidPlanFor = p.hospital_id;
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
  if (paidPlanFor) await syncView(paidPlanFor);
}

// signed-in routes, mounted under /api/plans
const myHospital = (req) => {
  const admin = String(req.user?.role || "").toLowerCase().split(",").some((r) => r.trim() === "admin");
  return admin ? Number(req.user.hospital_id) : 0;
};

export const startPlanPayment = wrap(async (req, res) => {
  const h = myHospital(req), k = platformPay(), what = ["branches", "credits"].includes(req.body?.what) ? req.body.what : "plan";
  if (!h) return res.status(403).json({ success: false, message: "Only an administrator can pay for the plan." });
  if (!k) return res.status(503).json({ success: false, message: "Online payment is not set up yet. We will contact you about payment." });
  const o = await owed(h, what, req.body?.pack);
  if (o.error) return res.status(400).json({ success: false, message: o.error });
  const gstin = String(req.body?.gstin || "").trim().toUpperCase(), state = gstin ? gstin.slice(0, 2) : String(req.body?.state || "");
  if (gstin && !isGstin(gstin)) return res.status(400).json({ success: false, message: "That GSTIN does not look right. It has 15 letters and numbers, or leave it empty." });
  if (k.gstPercent > 0 && !stateName(state)) return res.status(400).json({ success: false, message: "Choose your state. It is needed for the GST invoice." });
  // what is paid is the listed price; the part before tax is worked back from it
  const total = o.amount, taxable = Math.round((total * 10000) / (100 + k.gstPercent)) / 100, paise = Math.round(total * 100);
  if (!(paise >= 100)) return res.status(400).json({ success: false, message: "There is nothing to pay for." });
  const done = (orderId) => res.json({ success: true, orderId, amount: paise, total, keyId: k.id });
  // the same purchase asked twice gets the same order, and Razorpay takes money for an order only once
  const open = (await pool.query(`SELECT order_id FROM platform_payments WHERE hospital_id = $1 AND kind = $2 AND status = 'created' AND total = $3 AND quantity IS NOT DISTINCT FROM $4
      AND plan_id IS NOT DISTINCT FROM $5 AND base_ends_at IS NOT DISTINCT FROM $6::timestamptz ORDER BY platform_payment_id DESC LIMIT 1`, [h, what, total, o.qty, o.planId, o.base])).rows[0];
  if (open) {
    await pool.query("UPDATE platform_payments SET buyer_gstin = $2, buyer_state = $3 WHERE order_id = $1", [open.order_id, gstin, state]);
    return done(open.order_id);
  }
  const g = await fetch(`${base()}/orders`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(`${k.id}:${k.secret}`).toString("base64") },
    body: JSON.stringify({ amount: paise, currency: "INR", receipt: `hxp-${what}-${h}-${Date.now()}`.slice(0, 40), notes: { hospital_id: String(h), what } }), signal: AbortSignal.timeout(15000) }).catch(() => null);
  const order = g && g.ok ? await g.json().catch(() => null) : null;
  if (!order?.id) return res.status(502).json({ success: false, message: "The payment service did not respond. Please try again." });
  await pool.query("INSERT INTO platform_payments (hospital_id, kind, plan_id, quantity, amount, total, base_ends_at, days, order_id, status, buyer_gstin, buyer_state) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'created',$10,$11)",
    [h, what, o.planId, o.qty, taxable, total, o.base, o.days, order.id, gstin, state]);
  done(order.id);
});

export const verifyPlanPayment = wrap(async (req, res) => {
  const h = myHospital(req), k = platformPay(), b = req.body || {};
  const row = h && (await pool.query("SELECT order_id FROM platform_payments WHERE order_id = $1 AND hospital_id = $2", [String(b.razorpay_order_id || ""), h])).rows[0];
  // the ids come from the browser: only a signature made with our secret proves Razorpay sent them
  if (!k || !row || !b.razorpay_payment_id || !same(hmac(k.secret, `${row.order_id}|${b.razorpay_payment_id}`), b.razorpay_signature))
    return res.status(400).json({ success: false, message: "We could not confirm this payment. If money was taken, contact us." });
  await settle(row.order_id, String(b.razorpay_payment_id).slice(0, 60));
  res.json({ success: true, message: "Payment received. It is switched on." });
});

// money taken outside the app: the super admin adds a pack, or any number of credits agreed with the clinic (no invoice is made here)
export const addCredits = wrap(async (req, res) => {
  if (!isSuperAdmin(req.user)) return res.status(403).json({ success: false, message: "Super admin only" });
  const custom = req.body?.pack ? null : { credits: Number(req.body?.credits), price: Number(req.body?.amount) };
  const pack = custom || CREDIT_PACKS.find((p) => p.code === req.body.pack), id = Number(req.body?.hospital_id) || 0;
  const valid = pack && Number.isInteger(pack.credits) && pack.credits > 0 && pack.credits <= 1000000 && pack.price >= 0 && pack.price < 10000000;
  const found = id && (await pool.query("SELECT 1 FROM hospital_info WHERE hospital_id = $1", [id])).rowCount;
  if (!valid || !found) return res.status(400).json({ success: false, message: "Choose a clinic, and a credit pack or a number of credits with the amount paid." });
  const main = await tenant.exit(() => billingId(id));
  await pool.query("INSERT INTO platform_payments (hospital_id, kind, quantity, amount, total, days, order_id, status, paid_at) VALUES ($1,'credits',$2,$3,$3,0,$4,'paid',CURRENT_TIMESTAMP)",
    [main, pack.credits, pack.price, `manual-${crypto.randomUUID()}`]);
  res.status(201).json({ success: true, message: `${pack.credits.toLocaleString("en-IN")} credits added.` });
});

// invoices: a clinic's administrator sees their own, the super admin sees all
const invoiceScope = (req) => (isSuperAdmin(req.user) ? null : myHospital(req));

export const listInvoices = wrap(async (req, res) => {
  const h = invoiceScope(req);
  if (h === 0) return res.status(403).json({ success: false, message: "Only an administrator can see invoices." });
  const { rows } = await pool.query(`SELECT platform_payment_id AS id, invoice_no, total::float AS total, invoice->>'date' AS date, invoice->'buyer'->>'name' AS clinic, invoice->>'description' AS description
      FROM platform_payments WHERE invoice_no IS NOT NULL AND ($1::int IS NULL OR hospital_id = $1) ORDER BY paid_at DESC`, [h]);
  res.json({ success: true, data: rows });
});

export const showInvoice = wrap(async (req, res) => {
  const h = invoiceScope(req);
  const row = h !== 0 && (await pool.query("SELECT invoice_no, invoice FROM platform_payments WHERE platform_payment_id = $1 AND invoice_no IS NOT NULL AND ($2::int IS NULL OR hospital_id = $2)", [Number(req.params.id) || 0, h])).rows[0];
  if (!row) return res.status(404).json({ success: false, message: "Invoice not found" });
  res.type("html").send(invoiceHtml(row.invoice_no, row.invoice));
});

// Razorpay's own call: no login, mounted before the JSON parser because the signature needs the raw body
export const planPayWebhook = express.Router();
planPayWebhook.post("/webhook", express.raw({ type: "*/*", limit: "1mb" }), wrap(async (req, res) => {
  const hook = process.env.PLATFORM_RAZORPAY_WEBHOOK_SECRET, raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  if (!hook || !same(hmac(hook, raw), req.get("x-razorpay-signature"))) return res.status(401).json({ message: "Bad signature" });
  const ev = JSON.parse(raw), pay = ev?.payload?.payment?.entity;
  const row = pay?.order_id ? (await pool.query("SELECT order_id, total FROM platform_payments WHERE order_id = $1", [String(pay.order_id)])).rows[0] : null;
  if (row && ["payment.captured", "order.paid"].includes(ev.event) && pay.id && pay.amount === Math.round(Number(row.total) * 100)) await settle(row.order_id, pay.id);
  res.json({ ok: true });
}));
