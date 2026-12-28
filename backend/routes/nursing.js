// Nursing: ward list, vitals with early warning score, medicine rounds, care plans (for admitted patients).
import express from "express";
import pool from "../config/database.js";
import { validateVitals, newsOf, validateOrder, slots, slotStatus, validateDose, allergyWarning, validateCarePlan, CONSCIOUSNESS, ROUTES } from "../utils/nursing.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("NURSING:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|ward|consultant)/.test(r)) ? next() : bad(res, "Only clinical staff can open nursing records.", 403)));
const tzOf = (v) => { const n = Number(v); return Number.isFinite(n) && Math.abs(n) <= 840 ? n : -330; };
const localDate = (tz, now = new Date()) => new Date(now.getTime() - tz * 60000).toISOString().slice(0, 10);

const admission = (id, h) => pool.query(`SELECT a.admission_id, a.patient_id, a.status, a.admission_time, a.diagnosis, p.first_name, p.last_name, p.umr_no, p.allergies, p.gender, p.age FROM admissions a JOIN patients p ON p.patient_id = a.patient_id WHERE a.admission_id = $1 AND a.hospital_id = $2`, [id, h]).then((r) => r.rows[0]);
const needActive = async (req, res) => { const a = await admission(Number(req.params.id), req.user.hospital_id); if (!a) { bad(res, "Admission not found.", 404); return null; } if (a.status !== "admitted") { bad(res, "This patient is no longer admitted.", 409); return null; } return a; };
const vitalRow = (r) => ({ ...r, news: newsOf(r) });
const doseMap = async (orderIds, from, to) => { const m = new Map(); if (orderIds.length) for (const d of (await pool.query("SELECT * FROM nursing_doses WHERE order_id = ANY($1) AND scheduled_at >= $2 AND scheduled_at < $3", [orderIds, from, to])).rows) m.set(`${d.order_id}|${new Date(d.scheduled_at).toISOString()}`, d); return m; };

router.get("/forms", (req, res) => res.json({ success: true, consciousness: CONSCIOUSNESS, routes: ROUTES }));

// admitted patients: latest early warning score and doses overdue today
router.get("/ward", wrap(async (req, res) => {
  const h = req.user.hospital_id, tz = tzOf(req.query.tz), date = localDate(tz), now = new Date();
  const adm = (await pool.query(`SELECT a.admission_id, a.patient_id, a.admission_time, p.first_name, p.last_name, p.umr_no FROM admissions a JOIN patients p ON p.patient_id = a.patient_id WHERE a.hospital_id = $1 AND a.status = 'admitted' ORDER BY a.admission_time DESC LIMIT 200`, [h])).rows;
  if (!adm.length) return res.json({ success: true, data: [] });
  const ids = adm.map((a) => a.admission_id);
  const vit = (await pool.query(`SELECT DISTINCT ON (admission_id) * FROM ipd_vitals WHERE hospital_id = $1 AND admission_id = ANY($2) AND respiratory_rate IS NOT NULL AND spo2 IS NOT NULL AND blood_pressure_systolic IS NOT NULL AND pulse_rate IS NOT NULL AND temperature IS NOT NULL ORDER BY admission_id, recorded_at DESC`, [h, ids])).rows;
  const orders = (await pool.query("SELECT *, start_date::text AS start_ds, end_date::text AS end_ds FROM nursing_orders WHERE hospital_id = $1 AND admission_id = ANY($2) AND status = 'active'", [h, ids])).rows.map(({ start_ds, end_ds, ...o }) => ({ ...o, start_date: start_ds, end_date: end_ds }));
  const [y, m, d] = date.split("-").map(Number), from = new Date(Date.UTC(y, m - 1, d) + tz * 60000), to = new Date(from.getTime() + 864e5);
  const dm = await doseMap(orders.map((o) => o.order_id), from, to);
  res.json({ success: true, data: adm.map((a) => {
    const v = vit.find((x) => x.admission_id === a.admission_id), mine = orders.filter((o) => o.admission_id === a.admission_id);
    const od = mine.reduce((n, o) => n + slots(o, date, tz).length, 0);
    const overdue = mine.reduce((n, o) => n + slots(o, date, tz).filter((s) => slotStatus(s.at, dm.get(`${o.order_id}|${s.at}`), now) === "overdue").length, 0);
    return { ...a, news: v ? { ...newsOf(v), at: v.recorded_at } : null, overdue, dosesToday: od };
  }).sort((a, b) => (b.news?.score ?? -1) - (a.news?.score ?? -1)) });
}));

router.get("/admission/:id", wrap(async (req, res) => {
  const h = req.user.hospital_id, a = await admission(Number(req.params.id), h);
  if (!a) return bad(res, "Admission not found.", 404);
  const vitals = (await pool.query("SELECT * FROM ipd_vitals WHERE admission_id = $1 AND hospital_id = $2 ORDER BY recorded_at DESC LIMIT 200", [a.admission_id, h])).rows.map((r) => (r.respiratory_rate !== null && r.spo2 !== null && r.blood_pressure_systolic !== null && r.pulse_rate !== null && r.temperature !== null ? vitalRow(r) : r));
  const orders = (await pool.query("SELECT *, start_date::text AS start_ds, end_date::text AS end_ds FROM nursing_orders WHERE admission_id = $1 AND hospital_id = $2 ORDER BY status, created_at DESC", [a.admission_id, h])).rows;
  const plans = (await pool.query("SELECT * FROM nursing_care_plans WHERE admission_id = $1 AND hospital_id = $2 ORDER BY status, created_at DESC", [a.admission_id, h])).rows;
  res.json({ success: true, admission: a, vitals, orders: orders.map(({ start_ds, end_ds, ...o }) => ({ ...o, start_date: start_ds, end_date: end_ds })), plans });
}));

router.post("/admission/:id/vitals", wrap(async (req, res) => {
  const a = await needActive(req, res); if (!a) return;
  const v = validateVitals(req.body || {}); if (v.error) return bad(res, v.error);
  const x = v.value, at = req.body.recordedAt ? new Date(req.body.recordedAt) : new Date();
  if (isNaN(at) || at.getTime() > Date.now() + 5 * 60000) return bad(res, "The date and time cannot be in the future.");
  const row = (await pool.query(`INSERT INTO ipd_vitals (hospital_id, admission_id, patient_id, recorded_at, temperature, blood_pressure_systolic, blood_pressure_diastolic, pulse_rate, respiratory_rate, spo2, blood_glucose, pain_score, weight_kg, notes, consciousness, on_oxygen, recorded_by_name, recorded_by_user)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18) RETURNING *`,
    [req.user.hospital_id, a.admission_id, a.patient_id, at, x.temperature, x.sbp, x.dbp, x.pulse, x.rr, x.spo2, x.glucose, x.pain, x.weight, x.notes, x.consciousness, x.oxygen, req.user.name ?? null, req.user.id ?? null])).rows[0];
  res.status(201).json({ success: true, data: vitalRow(row) });
}));
router.delete("/vitals/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT recorded_by_user FROM ipd_vitals WHERE vital_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return bad(res, "Reading not found.", 404);
  if (!roles(req.user).includes("admin") && r.recorded_by_user !== req.user.id) return bad(res, "Only the person who entered it, or an admin, can remove it.", 403);
  await pool.query("DELETE FROM ipd_vitals WHERE vital_id = $1", [Number(req.params.id)]); res.json({ success: true });
}));

router.post("/admission/:id/orders", wrap(async (req, res) => {
  const a = await needActive(req, res); if (!a) return;
  const v = validateOrder(req.body || {}); if (v.error) return bad(res, v.error);
  const x = v.value;
  const row = (await pool.query(`INSERT INTO nursing_orders (hospital_id, admission_id, patient_id, medicine, dose, route, prn, times, start_date, end_date, instructions, ordered_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING *`,
    [req.user.hospital_id, a.admission_id, a.patient_id, x.medicine, x.dose, x.route, x.prn, JSON.stringify(x.times), x.start_date, x.end_date, x.instructions, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row, warning: allergyWarning(a.allergies, x.medicine) });
}));
router.patch("/orders/:id/stop", wrap(async (req, res) => {
  const r = await pool.query("UPDATE nursing_orders SET status = 'stopped', stopped_by_name = $3, stopped_at = NOW() WHERE order_id = $1 AND hospital_id = $2 AND status = 'active' RETURNING order_id", [Number(req.params.id), req.user.hospital_id, req.user.name ?? null]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Active order not found.", 404);
}));

// the medicine round for one day (date is the clinic's local date, tz the browser offset)
router.get("/admission/:id/schedule", wrap(async (req, res) => {
  const h = req.user.hospital_id, a = await admission(Number(req.params.id), h);
  if (!a) return bad(res, "Admission not found.", 404);
  const tz = tzOf(req.query.tz), date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || "") ? req.query.date : localDate(tz), now = new Date();
  const [y, m, d] = date.split("-").map(Number), from = new Date(Date.UTC(y, m - 1, d) + tz * 60000), to = new Date(from.getTime() + 864e5);
  const orders = (await pool.query("SELECT *, start_date::text AS start_ds, end_date::text AS end_ds FROM nursing_orders WHERE admission_id = $1 AND hospital_id = $2 AND status = 'active'", [a.admission_id, h])).rows.map(({ start_ds, end_ds, ...o }) => ({ ...o, start_date: start_ds, end_date: end_ds }));
  const dm = await doseMap(orders.map((o) => o.order_id), from, to);
  const rows = orders.filter((o) => !o.prn).flatMap((o) => slots(o, date, tz).map((s) => { const adm = dm.get(`${o.order_id}|${s.at}`); return { order_id: o.order_id, medicine: o.medicine, dose: o.dose, route: o.route, instructions: o.instructions, time: s.time, at: s.at, status: slotStatus(s.at, adm, now), by: adm?.by_name || null, given_at: adm?.given_at || null, reason: adm?.reason || null }; })).sort((p, q) => p.at.localeCompare(q.at));
  const prn = [];
  for (const o of orders.filter((x) => x.prn)) prn.push({ order_id: o.order_id, medicine: o.medicine, dose: o.dose, route: o.route, instructions: o.instructions, last: (await pool.query("SELECT given_at, by_name FROM nursing_doses WHERE order_id = $1 AND status = 'given' ORDER BY scheduled_at DESC LIMIT 1", [o.order_id])).rows[0] || null });
  res.json({ success: true, date, data: rows, prn });
}));
router.post("/orders/:id/dose", wrap(async (req, res) => {
  const h = req.user.hospital_id, o = (await pool.query("SELECT *, start_date::text AS start_ds, end_date::text AS end_ds FROM nursing_orders WHERE order_id = $1 AND hospital_id = $2", [Number(req.params.id), h])).rows[0];
  if (!o) return bad(res, "Order not found.", 404);
  if (o.status !== "active") return bad(res, "This order has been stopped.", 409);
  const a = await admission(o.admission_id, h); if (a.status !== "admitted") return bad(res, "This patient is no longer admitted.", 409);
  const v = validateDose(req.body || {}, { ...o, start_date: o.start_ds, end_date: o.end_ds }, tzOf(req.body?.tz)); if (v.error) return bad(res, v.error);
  const x = v.value;
  try {
    const row = (await pool.query(`INSERT INTO nursing_doses (hospital_id, order_id, admission_id, scheduled_at, status, given_at, reason, by_name, by_id) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
      [h, o.order_id, o.admission_id, x.scheduled_at, x.status, x.status === "given" ? new Date() : null, x.reason, req.user.name ?? null, req.user.id ?? null])).rows[0];
    res.status(201).json({ success: true, data: row, warning: x.status === "given" ? allergyWarning(a.allergies, o.medicine) : null });
  } catch (e) { if (e.code === "23505") return bad(res, "This dose has already been recorded.", 409); throw e; }
}));

router.post("/admission/:id/careplans", wrap(async (req, res) => {
  const a = await needActive(req, res); if (!a) return;
  const v = validateCarePlan(req.body || {}); if (v.error) return bad(res, v.error);
  const x = v.value;
  const row = (await pool.query(`INSERT INTO nursing_care_plans (hospital_id, admission_id, patient_id, problem, goal, interventions, target_date, created_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.user.hospital_id, a.admission_id, a.patient_id, x.problem, x.goal, x.interventions, x.target_date, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));
router.patch("/careplans/:id", wrap(async (req, res) => {
  const st = req.body?.status; if (!["met", "not_met", "cancelled", "active"].includes(st)) return bad(res, "Status must be met, not met, cancelled or active.");
  const evalText = String(req.body?.evaluation || "").trim().slice(0, 500);
  if (st !== "active" && !evalText) return bad(res, "Write how the goal turned out before closing the plan.");
  const r = await pool.query("UPDATE nursing_care_plans SET status = $3, evaluation = $4, reviewed_by_name = $5, reviewed_at = NOW() WHERE plan_id = $1 AND hospital_id = $2 RETURNING plan_id", [Number(req.params.id), req.user.hospital_id, st, evalText || null, req.user.name ?? null]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Care plan not found.", 404);
}));
export default router;
