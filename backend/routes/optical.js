// Optical shop: spectacle prescriptions, frame stock, orders (job cards) and follow-ups.
import express from "express";
import pool from "../config/database.js";
import { validateRx, validateOrder, canMove, STATUSES, total, balance, followUps } from "../utils/optical.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("OPTICAL:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|optom|ophthal|optical|receptionist|front|manager|consultant|nurse)/.test(r)) ? next() : bad(res, "Only clinic staff can open the optical shop.", 403)));
const money = (v) => (v === undefined || v === null ? 0 : Number(v));

router.get("/patient/:id/prescriptions", wrap(async (req, res) => {
  res.json({ success: true, data: (await pool.query("SELECT rx_id, rx, issued_on::text AS issued_on, created_at FROM optical_prescriptions WHERE hospital_id = $1 AND patient_id = $2 ORDER BY rx_id DESC LIMIT 50", [req.user.hospital_id, Number(req.params.id)])).rows });
}));
router.post("/patient/:id/prescriptions", wrap(async (req, res) => {
  const v = validateRx(req.body); if (v.error) return bad(res, v.error);
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1", [Number(req.params.id)])).rowCount) return bad(res, "Patient not found.", 404);
  const r = await pool.query("INSERT INTO optical_prescriptions (hospital_id, patient_id, rx, issued_on, issued_by) VALUES ($1,$2,$3,COALESCE($4::date, CURRENT_DATE),$5) RETURNING rx_id", [req.user.hospital_id, Number(req.params.id), JSON.stringify(v.value), req.body.issued_on || null, req.user.id ?? null]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));

router.get("/frames", wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT frame_id, sku, brand, model, colour, price, qty FROM optical_frames WHERE hospital_id = $1 ORDER BY brand, model", [req.user.hospital_id])).rows })));
router.post("/frames", wrap(async (req, res) => {
  const b = req.body || {}, price = money(b.price), qty = Math.floor(money(b.qty));
  if (!String(b.sku ?? "").trim() || !String(b.brand ?? "").trim()) return bad(res, "Write the frame code and brand.");
  if (price < 0 || qty < 0 || isNaN(price)) return bad(res, "Price and quantity cannot be negative.");
  // same code again adds to the stock
  const r = await pool.query(`INSERT INTO optical_frames (hospital_id, sku, brand, model, colour, price, qty) VALUES ($1,$2,$3,$4,$5,$6,$7)
    ON CONFLICT (hospital_id, sku) DO UPDATE SET qty = optical_frames.qty + EXCLUDED.qty, price = EXCLUDED.price, updated_at = NOW() RETURNING frame_id, qty`,
    [req.user.hospital_id, String(b.sku).trim().slice(0, 40), String(b.brand).trim().slice(0, 60), String(b.model ?? "").trim().slice(0, 60) || null, String(b.colour ?? "").trim().slice(0, 40) || null, price, qty]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));

const ORD = `SELECT o.*, TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient, p.umr_no, f.brand, f.model, f.sku FROM optical_orders o JOIN patients p ON p.patient_id = o.patient_id LEFT JOIN optical_frames f ON f.frame_id = o.frame_id`;
const shape = (o) => ({ ...o, total: total(o), balance: balance(o) });
router.get("/orders", wrap(async (req, res) => {
  const st = STATUSES.includes(req.query.status) ? req.query.status : null;
  const rows = (await pool.query(`${ORD} WHERE o.hospital_id = $1 AND ($2::text IS NULL OR o.status = $2) AND ($2::text IS NOT NULL OR o.status NOT IN ('delivered','cancelled')) ORDER BY o.order_id DESC LIMIT 300`, [req.user.hospital_id, st])).rows;
  res.json({ success: true, data: rows.map(shape) });
}));
router.post("/orders", wrap(async (req, res) => {
  const v = validateOrder(req.body); if (v.error) return bad(res, v.error);
  const x = v.value, h = req.user.hospital_id;
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1", [x.patient_id])).rowCount) return bad(res, "Patient not found.", 404);
  if (x.prescription_id && !(await pool.query("SELECT 1 FROM optical_prescriptions WHERE rx_id = $1 AND patient_id = $2 AND hospital_id = $3", [x.prescription_id, x.patient_id, h])).rowCount) return bad(res, "That prescription is not this patient's.", 404);
  let framePrice = 0;
  if (x.frame_id) {  // take one frame out of stock, only if there is one
    const f = await pool.query("UPDATE optical_frames SET qty = qty - 1, updated_at = NOW() WHERE frame_id = $1 AND hospital_id = $2 AND qty > 0 RETURNING price", [x.frame_id, h]);
    if (!f.rowCount) return bad(res, "That frame is out of stock or not found.", 409);
    framePrice = money(f.rows[0].price);
  }
  if (x.advance > framePrice + x.lens_price) { if (x.frame_id) await pool.query("UPDATE optical_frames SET qty = qty + 1 WHERE frame_id = $1", [x.frame_id]); return bad(res, "The advance is more than the total."); }
  const r = await pool.query("INSERT INTO optical_orders (hospital_id, patient_id, prescription_id, frame_id, lens_type, frame_price, lens_price, advance, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING order_id",
    [h, x.patient_id, x.prescription_id, x.frame_id, x.lens_type, framePrice, x.lens_price, x.advance, req.user.id ?? null]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.put("/orders/:id/status", wrap(async (req, res) => {
  const o = (await pool.query("SELECT * FROM optical_orders WHERE order_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!o) return bad(res, "Order not found.", 404);
  const to = req.body?.status;
  if (!canMove(o.status, to)) return bad(res, `An order that is ${o.status.replace("_", " ")} cannot become ${String(to).replace("_", " ")}.`, 409);
  if (to === "delivered" && balance(o) > 0 && req.body.collect !== true) return bad(res, `Collect the balance of ${balance(o)} before handing over.`, 409);
  await pool.query(`UPDATE optical_orders SET status = $2::text, ready_at = CASE WHEN $2::text = 'ready' THEN NOW() ELSE ready_at END, delivered_at = CASE WHEN $2::text = 'delivered' THEN NOW() ELSE delivered_at END,
    paid_later = CASE WHEN $2::text = 'delivered' THEN paid_later + GREATEST(frame_price + lens_price - advance - paid_later, 0) ELSE paid_later END, updated_at = NOW() WHERE order_id = $1`, [o.order_id, to]);
  if (to === "cancelled" && o.frame_id) await pool.query("UPDATE optical_frames SET qty = qty + 1, updated_at = NOW() WHERE frame_id = $1", [o.frame_id]);
  res.json({ success: true });
}));
router.get("/followups", wrap(async (req, res) => {
  const rows = (await pool.query(`${ORD} WHERE o.hospital_id = $1 AND o.status IN ('ready','delivered')`, [req.user.hospital_id])).rows;
  const names = new Map(rows.map((r) => [r.order_id, r]));
  res.json({ success: true, data: followUps(rows).map((f) => ({ ...f, patient: names.get(f.order_id).patient, umr_no: names.get(f.order_id).umr_no })) });
}));
export default router;
