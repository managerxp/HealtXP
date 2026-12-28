// Canteen counter: the price list, a bill per sale, and the day's takings. Prices always come from the list, never from the screen.
import express from "express";
import pool from "../config/database.js";
import { postCounterReceipt, reverseVoucher } from "../services/accounting/accountingEngine.service.js";
import { isGstin } from "../utils/gstInvoice.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("CANTEEN:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const bad = (res, message, code = 400) => res.status(code).json({ success: false, message });
const has = (u, re) => String(u?.role).toLowerCase().split(",").some((r) => re.test(r.trim()));
router.use((req, res, next) => (has(req.user, /admin|manager|canteen|kitchen|cashier|billing|reception/) ? next() : bad(res, "Only canteen, billing and front desk staff can use this.", 403)));
const priceSetter = (req, res, next) => (has(req.user, /admin|manager|canteen|kitchen/) ? next() : bad(res, "Only the admin or canteen staff can change the menu.", 403));
const managerOnly = (req, res, next) => (has(req.user, /admin|manager/) ? next() : bad(res, "Only the admin can cancel a bill.", 403));
const MODES = ["cash", "upi", "card"];

router.get("/items", wrap(async (req, res) => {
  const { rows } = await pool.query("SELECT item_id, name, price::float AS price, is_active FROM canteen_items WHERE hospital_id=$1 ORDER BY is_active DESC, name", [req.user.hospital_id]);
  res.json({ success: true, data: rows });
}));
const saveItem = wrap(async (req, res) => {
  const name = String(req.body?.name ?? "").trim().slice(0, 100), price = Number(req.body?.price);
  if (!name) return bad(res, "Type the item name.");
  if (!(price > 0 && price <= 100000)) return bad(res, "Type a price above zero.");
  const values = [req.user.hospital_id, name, price];
  try {
    const r = req.params.id
      ? await pool.query("UPDATE canteen_items SET name=$2, price=$3, is_active=$4 WHERE item_id=$5 AND hospital_id=$1 RETURNING item_id", [...values, req.body.is_active !== false, Number(req.params.id)])
      : await pool.query("INSERT INTO canteen_items (hospital_id, name, price) VALUES ($1,$2,$3) RETURNING item_id", values);
    if (!r.rowCount) return bad(res, "Item not found.", 404);
    res.status(req.params.id ? 200 : 201).json({ success: true, item_id: r.rows[0].item_id });
  } catch (e) { if (e.code === "23505") return bad(res, "That item is already on the menu.", 409); throw e; }
});
router.post("/items", priceSetter, saveItem);
router.put("/items/:id", priceSetter, saveItem);

// Menu prices include GST. The rate is what the clinic's own accountant says applies; 0 prints no GST lines.
const RATES = [0, 5, 12, 18];
const settingsOf = async (db, h) => (await db.query("SELECT gst_rate::float AS gst_rate, gstin FROM canteen_settings WHERE hospital_id=$1", [h])).rows[0] || { gst_rate: 0, gstin: null };
router.get("/settings", wrap(async (req, res) => res.json({ success: true, data: await settingsOf(pool, req.user.hospital_id), rates: RATES })));
router.put("/settings", managerOnly, wrap(async (req, res) => {
  const rate = Number(req.body?.gst_rate), gstin = String(req.body?.gstin ?? "").trim().toUpperCase();
  if (!RATES.includes(rate)) return bad(res, "Choose the GST rate from the list.");
  if ((rate > 0 || gstin) && !isGstin(gstin)) return bad(res, "Type your 15-character GST number.");
  await pool.query(`INSERT INTO canteen_settings (hospital_id, gst_rate, gstin) VALUES ($1,$2,$3)
    ON CONFLICT (hospital_id) DO UPDATE SET gst_rate=EXCLUDED.gst_rate, gstin=EXCLUDED.gstin, updated_at=NOW()`, [req.user.hospital_id, rate, gstin || null]);
  res.json({ success: true });
}));

const BILL = "sale_id, bill_no, items, total::float AS total, payment_mode, customer, cancelled, created_at, gst_rate::float AS gst_rate, gstin";
// the GST already inside a total
const gstIn = (total, rate) => Math.round(total * 100 - (total * 10000) / (100 + rate)) / 100;

router.post("/sales", wrap(async (req, res) => {
  const h = req.user.hospital_id, b = req.body || {};
  const ref = String(b.ref ?? "").slice(0, 60);
  const wanted = (Array.isArray(b.items) ? b.items : []).map((x) => ({ id: Number(x.item_id), qty: Number(x.qty) }));
  if (!ref) return bad(res, "The bill has no reference. Reload the page.");
  if (!wanted.length || wanted.some((x) => !Number.isInteger(x.qty) || x.qty < 1 || x.qty > 500)) return bad(res, "Add at least one item with a quantity.");
  if (!MODES.includes(b.payment_mode)) return bad(res, "Choose cash, UPI or card.");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext('canteen'), $1)", [h]); // one bill number at a time
    const again = (await client.query(`SELECT ${BILL} FROM canteen_sales WHERE hospital_id=$1 AND client_ref=$2`, [h, ref])).rows[0];
    if (again) { await client.query("COMMIT"); return res.json({ success: true, data: again }); } // the same press sent twice
    const menu = new Map((await client.query("SELECT item_id, name, price::float AS price FROM canteen_items WHERE hospital_id=$1 AND is_active AND item_id = ANY($2)", [h, wanted.map((x) => x.id)])).rows.map((i) => [i.item_id, i]));
    if (wanted.some((x) => !menu.has(x.id))) { await client.query("ROLLBACK"); return bad(res, "An item is no longer on the menu. Reload the page.", 409); }
    const lines = wanted.map((x) => ({ ...menu.get(x.id), qty: x.qty }));
    const total = Math.round(lines.reduce((sum, l) => sum + l.price * l.qty, 0) * 100) / 100;
    const gst = await settingsOf(client, h);
    const { rows } = await client.query(`INSERT INTO canteen_sales (hospital_id, bill_no, items, total, payment_mode, customer, client_ref, sold_by, gst_rate, gstin)
      SELECT $1, COALESCE(MAX(bill_no),0)+1, $2, $3, $4, $5, $6, $7, $8, $9 FROM canteen_sales WHERE hospital_id=$1 RETURNING ${BILL}`,
      [h, JSON.stringify(lines), total, b.payment_mode, String(b.customer ?? "").trim().slice(0, 100), ref, req.user.id, gst.gst_rate, gst.gst_rate ? gst.gstin : null]);
    await postCounterReceipt(client, { hospitalId: h, incomeCode: "INCOME_CANTEEN", amount: total, tax: gstIn(total, gst.gst_rate), paymentMode: b.payment_mode,
      sourceModule: "CANTEEN", sourceTable: "canteen_sales", sourceId: rows[0].sale_id, narration: `Canteen bill ${rows[0].bill_no}` });
    await client.query("COMMIT");
    res.status(201).json({ success: true, data: rows[0] });
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); if (/Financial period/.test(e.message)) return bad(res, e.message, 409); throw e; } finally { client.release(); }
}));

router.get("/sales", wrap(async (req, res) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : new Date().toLocaleDateString("en-CA");
  const { rows } = await pool.query(`SELECT ${BILL} FROM canteen_sales WHERE hospital_id=$1 AND created_at::date=$2::date ORDER BY bill_no DESC`, [req.user.hospital_id, day]);
  const totals = Object.fromEntries(MODES.map((m) => [m, rows.filter((r) => !r.cancelled && r.payment_mode === m).reduce((s, r) => s + r.total, 0)]));
  res.json({ success: true, data: rows, totals });
}));
router.post("/sales/:id/cancel", managerOnly, wrap(async (req, res) => {
  const h = req.user.hospital_id, client = await pool.connect();
  try {
    await client.query("BEGIN");
    const sale = (await client.query("UPDATE canteen_sales SET cancelled=TRUE, cancelled_by=$3 WHERE sale_id=$1 AND hospital_id=$2 AND cancelled IS NOT TRUE RETURNING sale_id, bill_no", [Number(req.params.id) || 0, h, req.user.id])).rows[0];
    if (!sale) { await client.query("ROLLBACK"); return bad(res, "Bill not found or already cancelled.", 404); }
    const voucher = (await client.query("SELECT voucher_id FROM accounting_vouchers WHERE hospital_id=$1 AND source_module='CANTEEN' AND source_table='canteen_sales' AND source_id=$2 AND status='POSTED'", [h, String(sale.sale_id)])).rows[0];
    if (voucher) await reverseVoucher({ hospitalId: h, voucherId: voucher.voucher_id, reversalDate: new Date().toLocaleDateString("en-CA"), reason: `Canteen bill ${sale.bill_no} cancelled`, reversedBy: req.user.id }, client);
    await client.query("COMMIT");
    res.json({ success: true });
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); if (/Financial period/.test(e.message)) return bad(res, e.message, 409); throw e; } finally { client.release(); }
}));

export default router;
