// Pay a bill online. Staff make a payment link for an invoice; the patient opens it and pays the clinic by the clinic's own
// Razorpay (recorded by itself), UPI ID or bank payment page (the front desk checks the money arrived and records it).
//
//   staff  (login):   GET /api/online-pay/ready   POST /api/online-pay/link   GET /api/online-pay/invoice/:id
//   public (no login, the link's token is the key):   GET /api/pay/:token   POST /api/pay/:token/order   POST /api/pay/:token/verify
//   Razorpay calls:   POST /api/pay/webhook   (backup, if the patient closes the page after paying)
//   refunds (staff):  GET /api/online-pay/refunds   POST /api/online-pay/refund/:id (admin only, see middleware/authz.js)
// A consultation fee paid at booking has an appointment and no bill yet: the bill is made when the money arrives.
//
// Each clinic saves its own account (utils/clinicPayments.js). Card numbers and UPI PINs never touch this server.
//   settings (staff):  GET /api/online-pay/settings   PUT (admin only)
//   UPI / bank (staff): GET /api/online-pay/to-check   POST /api/online-pay/confirm/:id { received }
import express from "express";
import crypto from "node:crypto";
import pool from "../config/database.js";
import { createPayment } from "../controllers/NewBill/Payment.Controller.js";
import { addInvoice } from "../controllers/NewBill/Billing.Controller.js";
import { reverseVoucher } from "../services/accounting/accountingEngine.service.js";
import { payMethods, canPayOnline, settingsOf, saveSettings } from "../utils/clinicPayments.js";

const base = () => process.env.RAZORPAY_BASE_URL || "https://api.razorpay.com/v1";
const auth = (k) => ({ "Content-Type": "application/json", Authorization: "Basic " + Buffer.from(`${k.id}:${k.secret}`).toString("base64") });
const NOT_SET_UP = "Online payment is not set up yet. Add it under Patient portal link, How patients pay.";
const hmac = (secret, text) => crypto.createHmac("sha256", secret).update(text).digest("hex");
const same = (a, b) => { const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || "")); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("ONLINE PAY:", e.message); res.status(500).json({ success: false, message: "Something went wrong. Please try again." }); });
const LIVE_DAYS = 7;

const dueOf = (inv) => Math.round(Number(inv.final_amount ?? inv.total_amount ?? inv.amount) * 100) / 100;

// runs a billing-desk controller from here and returns what it answered
async function desk(handler, body) {
  const out = { code: 200 };
  await handler({ body, params: {}, query: {}, user: {} }, { status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } });
  return out;
}

// the open link row plus its invoice, or null
async function load(token) {
  return (await pool.query(`SELECT o.*, i.invoice_number, i.is_paid, i.total_amount, i.final_amount, h.hospital_name, p.first_name, a.status AS appointment_status,
      TO_CHAR(a.appointment_date, 'DD Mon YYYY') AS appointment_on, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor
    FROM online_payments o LEFT JOIN billing_invoice i ON i.id=o.invoice_id JOIN hospital_info h ON h.hospital_id=o.hospital_id
      LEFT JOIN appointments a ON a.appointment_id=o.appointment_id LEFT JOIN employees e ON e.employee_id=a.emp_id
      LEFT JOIN patients p ON p.patient_id=COALESCE(i.patient_id, a.patient_id)
    WHERE o.token=$1`, [String(token || "").slice(0, 80)])).rows[0] || null;
}

// money is in: record it on the invoice exactly as the billing desk would, once
export async function settle(row, paymentId) {
  const claim = await pool.query("UPDATE online_payments SET status='paid', gateway_payment_id=$2, paid_at=NOW(), updated_at=NOW() WHERE online_payment_id=$1 AND status IN ('created','ordered','claimed') RETURNING online_payment_id", [row.online_payment_id, paymentId]);
  if (!claim.rowCount) return { already: true };
  let invoiceId = row.invoice_id, out;
  if (!invoiceId) {
    const a = (await pool.query("SELECT patient_id, status FROM appointments WHERE appointment_id=$1 AND hospital_id=$2", [row.appointment_id, row.hospital_id])).rows[0];
    if (!a || a.status === "cancelled") return { ok: true }; // nothing to bill: it shows under refunds due
    out = await desk(addInvoice, { patient_id: a.patient_id, hospital_id: row.hospital_id, items: [{ service_name: "Consultation (booked online)", quantity: 1, unit_price: Number(row.amount) }] });
    invoiceId = out.body?.data?.id ?? out.body?.data?.invoice?.id;
    if (invoiceId) await pool.query("UPDATE online_payments SET invoice_id=$2 WHERE online_payment_id=$1", [row.online_payment_id, invoiceId]);
  }
  if (invoiceId) out = await desk(createPayment, { invoice_id: invoiceId, hospital_id: row.hospital_id, payment_mode: "online", payment_reference: paymentId, received_by: null });
  if (!invoiceId || out.code >= 400) {
    // not recorded on the invoice (already paid at the desk, say): keep the money visible for a refund check
    await pool.query("UPDATE online_payments SET status='paid_needs_review', note=$2 WHERE online_payment_id=$1", [row.online_payment_id, String(out.body?.message || "could not record").slice(0, 200)]);
    return { review: true, message: out.body?.message };
  }
  return { ok: true };
}

export const staff = express.Router();
staff.get("/ready", wrap(async (req, res) => {
  const m = await payMethods(req.user?.hospital_id);
  res.json({ success: true, ready: canPayOnline(m), razorpay: !!m.razorpay, upi: !!m.upi, link: !!m.link, webhook: !!m.razorpay?.hook });
}));
const webhookUrl = (req) => `${(process.env.PORTAL_URL || req.get("origin") || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "")}/api/pay/webhook`;
staff.get("/settings", wrap(async (req, res) => res.json({ success: true, data: { ...(await settingsOf(req.user?.hospital_id)), webhookUrl: webhookUrl(req) } })));
staff.put("/settings", wrap(async (req, res) => {
  const wrong = await saveSettings(req.user?.hospital_id, req.body);
  if (wrong) return res.status(400).json({ success: false, message: wrong });
  res.json({ success: true, data: { ...(await settingsOf(req.user?.hospital_id)), webhookUrl: webhookUrl(req) } });
}));

// money the patient says they sent by UPI or the bank page: someone at the desk looks at the bank and answers
staff.get("/to-check", wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT o.online_payment_id, o.amount::float AS amount, o.claim_reference AS reference, o.updated_at, TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient,
      i.invoice_number, TO_CHAR(a.appointment_date, 'DD Mon') AS appointment_on
    FROM online_payments o LEFT JOIN appointments a ON a.appointment_id=o.appointment_id LEFT JOIN billing_invoice i ON i.id=o.invoice_id
      LEFT JOIN patients p ON p.patient_id=COALESCE(a.patient_id, i.patient_id)
    WHERE o.hospital_id=$1 AND o.status='claimed' AND a.status IS DISTINCT FROM 'cancelled' ORDER BY o.updated_at`, [req.user?.hospital_id]);
  res.json({ success: true, data: rows });
}));
staff.post("/confirm/:id", wrap(async (req, res) => {
  const found = (await pool.query("SELECT * FROM online_payments WHERE online_payment_id=$1 AND hospital_id=$2 AND status='claimed'", [Number(req.params.id) || 0, req.user?.hospital_id])).rows[0];
  if (!found) return res.status(409).json({ success: false, message: "This payment is no longer waiting." });
  if (req.body?.received !== true) {
    await pool.query("UPDATE online_payments SET status='created', claim_reference=NULL, updated_at=NOW() WHERE online_payment_id=$1 AND status='claimed'", [found.online_payment_id]);
    return res.json({ success: true, message: "Marked as not received. The patient can pay again." });
  }
  const s = await settle(found, found.claim_reference || `desk-${found.online_payment_id}`);
  if (s.already) return res.status(409).json({ success: false, message: "This payment is no longer waiting." });
  res.json({ success: true, message: s.review ? "Received, but it could not be put on the bill. It is listed under refunds to check." : "Marked as paid." });
}));
staff.post("/link", wrap(async (req, res) => {
  const h = req.user?.hospital_id, id = Number(req.body?.invoiceId);
  const inv = (await pool.query("SELECT id, invoice_number, is_paid, total_amount, final_amount FROM billing_invoice WHERE id=$1 AND hospital_id=$2", [id, h])).rows[0];
  if (!inv) return res.status(404).json({ success: false, message: "Invoice not found" });
  if (inv.is_paid) return res.status(400).json({ success: false, message: "This invoice is already paid." });
  if (!(dueOf(inv) > 0)) return res.status(400).json({ success: false, message: "The invoice amount must be more than 0." });
  if (!canPayOnline(await payMethods(h))) return res.status(400).json({ success: false, message: NOT_SET_UP });
  // reuse a link still open for this invoice
  let row = (await pool.query("SELECT * FROM online_payments WHERE hospital_id=$1 AND invoice_id=$2 AND status IN ('created','ordered','claimed') AND created_at > NOW() - ($3 || ' days')::interval ORDER BY online_payment_id DESC LIMIT 1", [h, id, String(LIVE_DAYS)])).rows[0];
  if (!row) row = (await pool.query("INSERT INTO online_payments (hospital_id, invoice_id, token, amount, status, created_by) VALUES ($1,$2,$3,$4,'created',$5) RETURNING *", [h, id, crypto.randomBytes(18).toString("base64url"), dueOf(inv), req.user?.id || null])).rows[0];
  const origin = (process.env.PORTAL_URL || req.get("origin") || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
  res.json({ success: true, url: `${origin}/pay/${row.token}`, amount: Number(row.amount), invoiceNumber: inv.invoice_number });
}));
staff.get("/invoice/:id", wrap(async (req, res) => {
  const rows = (await pool.query("SELECT online_payment_id, status, amount, gateway_payment_id, paid_at, note, created_at FROM online_payments WHERE hospital_id=$1 AND invoice_id=$2 ORDER BY online_payment_id DESC", [req.user?.hospital_id, Number(req.params.id)])).rows;
  res.json({ success: true, data: rows });
}));

// money to give back: a paid booking that was cancelled, or a payment that could not be put on its bill
const REFUND_DUE = "(o.status='paid_needs_review' OR (o.status IN ('paid','claimed') AND a.status='cancelled'))";
staff.get("/refunds", wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT o.online_payment_id, o.status, o.amount::float AS amount, o.paid_at, o.refunded_at, o.gateway_payment_id,
      TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient, i.invoice_number, o.gateway, ${REFUND_DUE} AS due
    FROM online_payments o LEFT JOIN appointments a ON a.appointment_id=o.appointment_id LEFT JOIN billing_invoice i ON i.id=o.invoice_id
      LEFT JOIN patients p ON p.patient_id=COALESCE(a.patient_id, i.patient_id)
    WHERE o.hospital_id=$1 AND (${REFUND_DUE} OR o.status IN ('refunding','refunded')) ORDER BY due DESC, o.online_payment_id DESC LIMIT 100`, [req.user?.hospital_id]);
  res.json({ success: true, data: rows });
}));

// take the money off the bill and reverse its accounting entries
async function recordRefund(row, refundId, by) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const paid = (await c.query("SELECT * FROM billing_payments WHERE invoice_id=$1 AND hospital_id=$2 AND payment_reference=$3 AND amount > 0", [row.invoice_id, row.hospital_id, row.gateway_payment_id])).rows;
    for (const p of paid) await c.query("INSERT INTO billing_payments (invoice_id, patient_id, hospital_id, amount, payment_mode, payment_reference, is_clear, received_by) VALUES ($1,$2,$3,$4,'refund',$5,TRUE,$6)",
      [p.invoice_id, p.patient_id, p.hospital_id, -p.amount, refundId, by]);
    if (paid.length) {
      // the receipt is always reversed; the sale too when this was a booking fee (the visit is not happening)
      const vouchers = (await c.query(`SELECT voucher_id FROM accounting_vouchers WHERE hospital_id=$1 AND status='POSTED'
        AND ((source_table='billing_payments' AND source_id::text = ANY($2)) OR ($3 AND source_table='billing_invoice' AND source_id::text=$4))`,
        [row.hospital_id, paid.map((p) => String(p.id)), !!row.appointment_id, String(row.invoice_id)])).rows;
      for (const v of vouchers) await reverseVoucher({ hospitalId: row.hospital_id, voucherId: v.voucher_id, reason: `Online refund ${refundId}`, reversedBy: by }, c);
    }
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}

staff.post("/refund/:id", wrap(async (req, res) => {
  const h = req.user?.hospital_id, by = req.user?.id || null;
  // claimed first, so two people pressing Refund cannot send the money twice
  const row = (await pool.query(`UPDATE online_payments o SET status='refunding', updated_at=NOW()
    FROM (SELECT o.online_payment_id, o.status AS was FROM online_payments o LEFT JOIN appointments a ON a.appointment_id=o.appointment_id
           WHERE o.online_payment_id=$1 AND o.hospital_id=$2 AND ${REFUND_DUE} FOR UPDATE OF o) x
    WHERE o.online_payment_id=x.online_payment_id AND o.status=x.was RETURNING o.*, x.was`, [Number(req.params.id) || 0, h])).rows[0];
  if (!row) return res.status(409).json({ success: false, message: "There is no refund waiting for this payment." });
  const back = (code, message) => pool.query("UPDATE online_payments SET status=$2 WHERE online_payment_id=$1", [row.online_payment_id, row.was]).then(() => res.status(code).json({ success: false, message }));
  let out;
  if (row.gateway === "manual") out = { id: `manual-${row.online_payment_id}` }; // UPI or bank: the clinic sends it back itself and records it here
  else {
    const k = (await payMethods(h)).razorpay;
    if (!k) return back(400, "Razorpay is not set up, so the refund cannot be sent from here.");
    const g = await fetch(`${base()}/payments/${encodeURIComponent(row.gateway_payment_id)}/refund`, { method: "POST", headers: auth(k),
      body: JSON.stringify({ amount: Math.round(Number(row.amount) * 100) }), signal: AbortSignal.timeout(15000) }).catch(() => null);
    out = g ? await g.json().catch(() => null) : null;
    if (!g?.ok || !out?.id) return back(502, out?.error?.description || "The payment service did not respond. Check the Razorpay dashboard before trying again.");
  }
  await pool.query("UPDATE online_payments SET status='refunded', refund_id=$2, refunded_at=NOW(), refunded_by=$3 WHERE online_payment_id=$1", [row.online_payment_id, String(out.id).slice(0, 60), by]);
  // the money has gone back whatever happens next, so a bookkeeping problem is reported and never undoes the refund
  if (row.was === "paid" && row.invoice_id) { // a payment never confirmed by the desk was never on a bill
    try { await recordRefund(row, String(out.id).slice(0, 60), by); }
    catch (e) {
      console.error("REFUND BOOKKEEPING:", e.message);
      return res.json({ success: true, message: "Refunded. It could not be entered in the accounts, so please enter it by hand." });
    }
  }
  res.json({ success: true, message: row.gateway === "manual" ? "Recorded as refunded." : "Refunded. The money reaches the patient in a few working days." });
}));

export const publicPay = express.Router();
// Razorpay's own call: needs the raw body to check the signature
publicPay.post("/webhook", express.raw({ type: "*/*", limit: "1mb" }), wrap(async (req, res) => {
  const raw = Buffer.isBuffer(req.body) ? req.body.toString("utf8") : "";
  let ev; try { ev = JSON.parse(raw); } catch { return res.status(400).json({ message: "Bad body" }); }
  const pay = ev?.payload?.payment?.entity;
  const row = pay?.order_id ? (await pool.query("SELECT * FROM online_payments WHERE gateway_order_id=$1", [String(pay.order_id)])).rows[0] : null;
  const hook = row ? (await payMethods(row.hospital_id)).razorpay?.hook : null;
  if (!hook || !same(hmac(hook, raw), req.get("x-razorpay-signature"))) return res.status(401).json({ message: "Bad signature" });
  if (["payment.captured", "order.paid"].includes(ev.event) && pay.id && pay.amount === Math.round(Number(row.amount) * 100)) await settle(row, pay.id);
  res.json({ ok: true });
}));

publicPay.use(express.json({ limit: "20kb" }));
publicPay.get("/:token", wrap(async (req, res) => {
  const r = await load(req.params.token);
  if (!r) return res.status(404).json({ success: false, message: "This payment link is not valid." });
  const expired = r.status !== "paid" && Date.now() - new Date(r.created_at) > LIVE_DAYS * 864e5;
  const status = r.status.startsWith("refund") ? "refunded" : r.is_paid || r.status.startsWith("paid") ? "paid" : r.appointment_status === "cancelled" ? "cancelled" : r.status === "claimed" ? "checking" : expired ? "expired" : "open";
  const m = await payMethods(r.hospital_id);
  res.json({ success: true, data: { hospital: r.hospital_name, patient: r.first_name, invoiceNumber: r.invoice_number, amount: Number(r.amount), status, razorpay: !!m.razorpay, upi: m.upi, bankLink: m.link,
    booking: r.appointment_id ? `Consultation with Dr ${r.doctor} on ${r.appointment_on}` : null } });
}));
publicPay.post("/:token/order", wrap(async (req, res) => {
  const r = await load(req.params.token);
  if (!r) return res.status(404).json({ success: false, message: "This payment link is not valid." });
  if (r.is_paid || r.status !== "created" && r.status !== "ordered") return res.status(400).json({ success: false, message: "This bill is already paid." });
  if (r.appointment_status === "cancelled") return res.status(400).json({ success: false, message: "This booking was cancelled." });
  if (Date.now() - new Date(r.created_at) > LIVE_DAYS * 864e5) return res.status(400).json({ success: false, message: "This link has expired. Ask the hospital for a new one." });
  const k = (await payMethods(r.hospital_id)).razorpay;
  if (!k) return res.status(503).json({ success: false, message: "Card payment is not available. Please pay another way or at the hospital." });
  const paise = Math.round(dueOf(r) * 100);
  if (paise !== Math.round(Number(r.amount) * 100)) return res.status(409).json({ success: false, message: "The bill changed. Ask the hospital for a new link." });
  const g = await fetch(`${base()}/orders`, { method: "POST", headers: auth(k),
    body: JSON.stringify({ amount: paise, currency: "INR", receipt: String(r.invoice_number || `booking-${r.appointment_id}`).slice(0, 40), notes: r.invoice_number ? { invoice: r.invoice_number } : { appointment: r.appointment_id } }), signal: AbortSignal.timeout(15000) }).catch(() => null);
  const o = g && g.ok ? await g.json().catch(() => null) : null;
  if (!o?.id) return res.status(502).json({ success: false, message: "The payment service did not respond. Please try again." });
  await pool.query("UPDATE online_payments SET gateway_order_id=$2, status='ordered', updated_at=NOW() WHERE online_payment_id=$1", [r.online_payment_id, o.id]);
  res.json({ success: true, orderId: o.id, amount: paise, keyId: k.id, name: r.hospital_name });
}));
publicPay.post("/:token/verify", wrap(async (req, res) => {
  const r = await load(req.params.token), b = req.body || {};
  if (!r || !r.gateway_order_id) return res.status(404).json({ success: false, message: "This payment link is not valid." });
  // the order and payment ids come from the browser: only a signature made with the clinic's secret proves Razorpay sent them
  const secret = (await payMethods(r.hospital_id)).razorpay?.secret;
  if (!secret || b.razorpay_order_id !== r.gateway_order_id || !b.razorpay_payment_id || !same(hmac(secret, `${r.gateway_order_id}|${b.razorpay_payment_id}`), b.razorpay_signature))
    return res.status(400).json({ success: false, message: "We could not confirm this payment. If money was taken, it will be matched automatically." });
  const s = await settle(r, String(b.razorpay_payment_id).slice(0, 60));
  res.json({ success: true, paid: true, ...(s.review ? { note: "Payment received. The hospital will confirm it at the desk." } : {}) });
}));
// paid by UPI or on the bank's page: nothing proves it here, so it waits for the desk to check
publicPay.post("/:token/claim", wrap(async (req, res) => {
  const r = await load(req.params.token);
  if (!r) return res.status(404).json({ success: false, message: "This payment link is not valid." });
  const m = await payMethods(r.hospital_id);
  if (!m.upi && !m.link) return res.status(400).json({ success: false, message: "This way of paying is not available." });
  const reference = String(req.body?.reference ?? "").replace(/[^A-Za-z0-9-]/g, "").slice(0, 30);
  if (reference.length < 6) return res.status(400).json({ success: false, message: "Enter the transaction number from your payment app or bank (at least 6 characters)." });
  if (r.is_paid || r.appointment_status === "cancelled" || Date.now() - new Date(r.created_at) > LIVE_DAYS * 864e5) return res.status(400).json({ success: false, message: "This bill cannot be paid with this link." });
  const done = await pool.query("UPDATE online_payments SET status='claimed', gateway='manual', claim_reference=$2, updated_at=NOW() WHERE online_payment_id=$1 AND status IN ('created','ordered')", [r.online_payment_id, reference]);
  if (!done.rowCount) return res.status(409).json({ success: false, message: "This payment was already sent for checking." });
  res.json({ success: true });
}));
