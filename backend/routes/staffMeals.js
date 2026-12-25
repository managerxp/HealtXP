// Staff meals: who ate what each day, month totals, and the deduction payroll takes from salary.
import express from "express";
import pool from "../config/database.js";
import { validateSettings, validateMark, monthRange, summarize, MEAL_TYPES } from "../utils/staffMeals.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("MEALS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|manager|kitchen|canteen|dietit|hr|store)/.test(r)) ? next() : bad(res, "Only kitchen, HR and admin staff can open staff meals.", 403)));
const adminOnly = (req, res, next) => (roles(req.user).some((r) => /^(admin|manager|hr)/.test(r)) ? next() : bad(res, "Only admin or HR can do this.", 403));

const settings = async (h) => (await pool.query("SELECT prices, monthly_cap FROM staff_meal_settings WHERE hospital_id = $1", [h])).rows[0] ?? { prices: {}, monthly_cap: null };
// a month already in payroll is closed: its meals can no longer change
const locked = async (employeeIds, day) => (await pool.query("SELECT 1 FROM payroll WHERE employee_id = ANY($1) AND month = EXTRACT(MONTH FROM $2::date)::int AND year = EXTRACT(YEAR FROM $2::date)::int LIMIT 1", [employeeIds, day])).rowCount > 0;

router.get("/settings", wrap(async (req, res) => { const s = await settings(req.user.hospital_id); res.json({ success: true, data: { prices: s.prices, monthly_cap: s.monthly_cap === null ? null : Number(s.monthly_cap) }, mealTypes: MEAL_TYPES }); }));
router.put("/settings", adminOnly, wrap(async (req, res) => {
  const v = validateSettings(req.body); if (v.error) return bad(res, v.error);
  await pool.query("INSERT INTO staff_meal_settings (hospital_id, prices, monthly_cap) VALUES ($1,$2,$3) ON CONFLICT (hospital_id) DO UPDATE SET prices = EXCLUDED.prices, monthly_cap = EXCLUDED.monthly_cap, updated_at = NOW()", [req.user.hospital_id, JSON.stringify(v.value.prices), v.value.monthly_cap]);
  res.json({ success: true });
}));

// one day: the staff list and who has eaten which meal
router.get("/day", wrap(async (req, res) => {
  const day = String(req.query.date ?? new Date().toISOString().slice(0, 10)).slice(0, 10), h = req.user.hospital_id;
  const staff = (await pool.query("SELECT employee_id, TRIM(CONCAT_WS(' ', first_name, last_name)) AS name, role FROM employees WHERE hospital_id = $1 AND is_active IS NOT FALSE ORDER BY first_name", [h])).rows;
  const eaten = (await pool.query("SELECT m.meal_id, m.employee_id, m.meal_type, m.unit_price, m.waived FROM staff_meals m JOIN employees e ON e.employee_id = m.employee_id WHERE e.hospital_id = $1 AND m.meal_date = $2::date", [h, day])).rows;
  res.json({ success: true, staff, eaten });
}));
router.post("/", wrap(async (req, res) => {
  const s = await settings(req.user.hospital_id), v = validateMark(req.body, s.prices); if (v.error) return bad(res, v.error);
  const x = v.value, mine = (await pool.query("SELECT employee_id FROM employees WHERE employee_id = ANY($1) AND hospital_id = $2 AND is_active IS NOT FALSE", [x.ids, req.user.hospital_id])).rows.map((r) => r.employee_id);
  if (mine.length !== x.ids.length) return bad(res, "A staff member was not found in this clinic.", 404);
  if (await locked(mine, x.day)) return bad(res, "Payroll for that month is already made, so its meals are closed.", 409);
  const r = await pool.query("INSERT INTO staff_meals (hospital_id, employee_id, meal_date, meal_type, unit_price, recorded_by) SELECT $1, e, $3::date, $4, $5, $6 FROM unnest($2::int[]) AS e ON CONFLICT (employee_id, meal_date, meal_type) DO NOTHING", [req.user.hospital_id, mine, x.day, x.meal_type, x.price, req.user.id ?? null]);
  res.status(201).json({ success: true, added: r.rowCount, alreadyRecorded: mine.length - r.rowCount });
}));
router.delete("/:id", wrap(async (req, res) => {
  const m = (await pool.query("SELECT employee_id, meal_date::text AS d FROM staff_meals WHERE meal_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!m) return bad(res, "Entry not found.", 404);
  if (await locked([m.employee_id], m.d)) return bad(res, "Payroll for that month is already made, so its meals are closed.", 409);
  await pool.query("DELETE FROM staff_meals WHERE meal_id = $1", [Number(req.params.id)]);
  res.json({ success: true });
}));
// waive a meal (guest of the management, duty meal): not charged
router.put("/:id/waive", adminOnly, wrap(async (req, res) => {
  const m = (await pool.query("SELECT employee_id, meal_date::text AS d FROM staff_meals WHERE meal_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!m) return bad(res, "Entry not found.", 404);
  if (await locked([m.employee_id], m.d)) return bad(res, "Payroll for that month is already made, so its meals are closed.", 409);
  await pool.query("UPDATE staff_meals SET waived = $2 WHERE meal_id = $1", [Number(req.params.id), req.body?.waived !== false]);
  res.json({ success: true });
}));

router.get("/monthly", wrap(async (req, res) => {
  const r = monthRange(req.query.month); if (!r) return bad(res, "Give the month like 2026-12.");
  const s = await settings(req.user.hospital_id), cap = s.monthly_cap === null ? null : Number(s.monthly_cap);
  const rows = (await pool.query("SELECT m.employee_id, m.meal_type, m.unit_price, m.waived FROM staff_meals m WHERE m.hospital_id = $1 AND m.meal_date >= $2::date AND m.meal_date < $3::date", [req.user.hospital_id, r.from, r.to])).rows;
  const names = new Map((await pool.query("SELECT employee_id, TRIM(CONCAT_WS(' ', first_name, last_name)) AS name FROM employees WHERE hospital_id = $1", [req.user.hospital_id])).rows.map((e) => [e.employee_id, e.name]));
  const data = summarize(rows, cap).map((x) => ({ ...x, name: names.get(x.employee_id) })).sort((a, b) => String(a.name).localeCompare(String(b.name)));
  res.json({ success: true, data, totalDeduction: Math.round(data.reduce((a, x) => a + x.deduction, 0) * 100) / 100 });
}));
export default router;
