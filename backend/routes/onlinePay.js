// Pay a bill online (Razorpay). Staff make a payment link for an invoice; the patient opens it, pays by UPI/card/netbanking
// on Razorpay's own page, and the payment is recorded on the invoice through the same code the billing desk uses.
//
//   staff  (login):   GET /api/online-pay/ready   POST /api/online-pay/link   GET /api/online-pay/invoice/:id
//   public (no login, the link's token is the key):   GET /api/pay/:token   POST /api/pay/:token/order   POST /api/pay/:token/verify
//   Razorpay calls:   POST /api/pay/webhook   (backup, if the patient closes the page after paying)
//
// Keys live in the server settings (.env), never in the database: RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET.
// Card numbers and UPI details never touch this server. One Razorpay account serves every hospital on this server.
import express from "express";
import crypto from "node:crypto";
import pool from "../config/database.js";
import { createPayment } from "../controllers/NewBill/Payment.Controller.js";

const base = () => process.env.RAZORPAY_BASE_URL || "https://api.razorpay.com/v1";
const keys = () => ({ id: process.env.RAZORPAY_KEY_ID, secret: process.env.RAZORPAY_KEY_SECRET, hook: process.env.RAZORPAY_WEBHOOK_SECRET });
const missing = () => { const k = keys(); return [!k.id && "RAZORPAY_KEY_ID", !k.secret && "RAZORPAY_KEY_SECRET"].filter(Boolean); };
const hmac = (secret, text) => crypto.createHmac("sha256", secret).update(text).digest("hex");
const same = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("ONLINE PAY:", e.message); res.status(500).json({ success: false, message: "Something went wrong. Please try again." }); });
const LIVE_DAYS = 7;

const dueOf = (inv) => Math.round(Number(inv.final_amount ?? inv.total_amount) * 100) / 100;

// the open link row plus its invoice, or null
async function load(token) {
  return (await pool.query(`SELECT o.*, i.invoice_number, i.is_paid, i.total_amount, i.final_amount, h.hospital_name, p.first_name
    FROM online_payments o JOIN billing_invoice i ON i.id=o.invoice_id JOIN hospital_info h ON h.hospital_id=o.hospital_id LEFT JOIN patients p ON p.patient_id=i.patient_id
    WHERE o.token=$1`, [String(token || "").slice(0, 80)])).rows[0] || null;
}

// money is in: record it on the invoice exactly as the billing desk would, once
export async function settle(row, paymentId) {
  const claim = await pool.query("UPDATE online_payments SET status='paid', gateway_payment_id=$2, paid_at=NOW(), updated_at=NOW() WHERE online_payment_id=$1 AND status IN ('created','ordered') RETURNING online_payment_id", [row.online_payment_id, paymentId]);
  if (!claim.rowCount) return { already: true };
  const out = {};
  await createPayment({ body: { invoice_id: row.invoice_id, hospital_id: row.hospital_id, payment_mode: "online", payment_reference: paymentId, received_by: null }, query: {}, user: {} },
    { status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } });
  if (out.code && out.code >= 400) {
    // not recorded on the invoice (already paid at the desk, say): keep the money visible for a refund check
    await pool.query("UPDATE online_payments SET status='paid_needs_review', note=$2 WHERE online_payment_id=$1", [row.online_payment_id, String(out.body?.message || "could not record").slice(0, 200)]);
    return { review: true, message: out.body?.message };
  }
  return { ok: true };
}

export const staff = express.Router();
staff.get("/ready", (req, res) => {
  const m = missing();
  res.json({ success: true, ready: !m.length, missing: m, webhook: !!keys().hook });
});
staff.post("/link", wrap(async (req, res) => {
  const h = req.user?.hospital_id, id = Number(req.body?.invoiceId);
  const inv = (await pool.query("SELECT id, invoice_number, is_paid, total_amount, final_amount FROM billing_invoice WHERE id=$1 AND hospital_id=$2", [id, h])).rows[0];
  if (!inv) return res.status(404).json({ success: false, message: "Invoice not found" });
  if (inv.is_paid) return res.status(400).json({ success: false, message: "This invoice is already paid." });
  if (!(dueOf(inv) > 0)) return res.status(400).json({ success: false, message: "The invoice amount must be more than 0." });
  const m = missing();
  if (m.length) return res.status(400).json({ success: false, message: `Online payment is not set up yet (missing ${m.join(", ")}).` });
  // reuse a link still open for this invoice
  let row = (await pool.query("SELECT * FROM online_payments WHERE hospital_id=$1 AND invoice_id=$2 AND status IN ('created','ordered') AND created_at > NOW() - ($3 || ' days')::interval ORDER BY online_payment_id DESC LIMIT 1", [h, id, String(LIVE_DAYS)])).rows[0];
  if (!row) row = (await pool.query("INSERT INTO online_payments (hospital_id, invoice_id, token, amount, status, created_by) VALUES ($1,$2,$3,$4,'created',$5) RETURNING *", [h, id, crypto.randomBytes(18).toString("base64url"), dueOf(inv), req.user?.id || null])).rows[0];
  const origin = (process.env.PORTAL_URL || req.get("origin") || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
  res.json({ success: true, url: `${origin}/pay/${row.token}`, amount: Number(row.amount), invoiceNumber: inv.invoice_number });
}));
staff.get("/invoice/:id", wrap(async (req, res) => {
  const rows = (await pool.query("SELECT online_payment_id, status, amount, gateway_payment_id, paid_at, note, created_at FROM online_payments WHERE hospital_id=$1 AND invoice_id=$2 ORDER BY online_payment_id DESC", [req.user?.hospital_id, Number(req.params.id)])).rows;
  res.json({ success: true, data: rows });
}));

export const publicPay = express.Router();
// Razorpay's own call: needs the raw body to check the signature
publicPay.post("/webhook", express.raw({ type: "*/*", limit: "1mb" }), wrap(async (req, res) => {
  const k = keys();
  if (!k.hook) return res.status(503).json({ message: "Webhook not set up" });
  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  if (!same(hmac(k.hook, raw), req.get("x-razorpay-signature"))) return res.status(401).json({ message: "Bad signature" });
  let ev; try { ev = JSON.parse(raw); } catch { return res.status(400).json({ message: "Bad body" }); }
  const pay = ev?.payload?.payment?.entity;
  if (["payment.captured", "order.paid"].includes(ev?.event) && pay?.order_id && pay?.id) {
    const row = (await pool.query("SELECT * FROM online_payments WHERE gateway_order_id=$1", [pay.order_id])).rows[0];
    if (row && pay.amount === Math.round(Number(row.amount) * 100)) await settle(row, pay.id);
  }
  res.json({ ok: true });
}));

publicPay.use(express.json({ limit: "20kb" }));
publicPay.get("/:token", wrap(async (req, res) => {
  const r = await load(req.params.token);
  if (!r) return res.status(404).json({ success: false, message: "This payment link is not valid." });
  const expired = r.status !== "paid" && Date.now() - new Date(r.created_at) > LIVE_DAYS * 864e5;
  res.json({ success: true, data: { hospital: r.hospital_name, patient: r.first_name, invoiceNumber: r.invoice_number, amount: Number(r.amount), status: r.is_paid || r.status.startsWith("paid") ? "paid" : expired ? "expired" : "open", keyId: keys().id } });
}));
publicPay.post("/:token/order", wrap(async (req, res) => {
  const r = await load(req.params.token);
  if (!r) return res.status(404).json({ success: false, message: "This payment link is not valid." });
  if (r.is_paid || r.status !== "created" && r.status !== "ordered") return res.status(400).json({ success: false, message: "This bill is already paid." });
  if (Date.now() - new Date(r.created_at) > LIVE_DAYS * 864e5) return res.status(400).json({ success: false, message: "This link has expired. Ask the hospital for a new one." });
  if (missing().length) return res.status(503).json({ success: false, message: "Online payment is not available right now." });
  const k = keys(), paise = Math.round(dueOf(r) * 100);
  if (paise !== Math.round(Number(r.amount) * 100)) return res.status(409).json({ success: false, message: "The bill changed. Ask the hospital for a new link." });
  const g = await fetch(`${base()}/orders`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(`${k.id}:${k.secret}`).toString("base64") },
    body: JSON.stringify({ amount: paise, currency: "INR", receipt: String(r.invoice_number).slice(0, 40), notes: { invoice: r.invoice_number } }), signal: AbortSignal.timeout(15000) }).catch(() => null);
  const o = g && g.ok ? await g.json().catch(() => null) : null;
  if (!o?.id) return res.status(502).json({ success: false, message: "The payment service did not respond. Please try again." });
  await pool.query("UPDATE online_payments SET gateway_order_id=$2, status='ordered', updated_at=NOW() WHERE online_payment_id=$1", [r.online_payment_id, o.id]);
  res.json({ success: true, orderId: o.id, amount: paise, keyId: k.id, name: r.hospital_name });
}));
publicPay.post("/:token/verify", wrap(async (req, res) => {
  const r = await load(req.params.token), b = req.body || {};
  if (!r || !r.gateway_order_id) return res.status(404).json({ success: false, message: "This payment link is not valid." });
  // the order and payment ids come from the browser: only a signature made with our secret proves Razorpay sent them
  if (b.razorpay_order_id !== r.gateway_order_id || !b.razorpay_payment_id || !same(hmac(keys().secret || "", `${r.gateway_order_id}|${b.razorpay_payment_id}`), b.razorpay_signature))
    return res.status(400).json({ success: false, message: "We could not confirm this payment. If money was taken, it will be matched automatically." });
  const s = await settle(r, String(b.razorpay_payment_id).slice(0, 60));
  res.json({ success: true, paid: true, ...(s.review ? { note: "Payment received. The hospital will confirm it at the desk." } : {}) });
}));
