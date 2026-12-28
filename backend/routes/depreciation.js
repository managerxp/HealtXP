// Asset depreciation register and schedule, on the existing asset records.
import express from "express";
import pool from "../config/database.js";
import { DEFAULTS, validateTerms, validateStart, position, schedule } from "../utils/depreciation.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("DEPRECIATION:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|manager|account|finance|store|purchase)/.test(r)) ? next() : bad(res, "Only admin, finance and store staff can open asset depreciation.", 403)));
const canEdit = (u) => roles(u).some((r) => /^(admin|account|finance)/.test(r));
const defaultsOf = async (h) => { const s = (await pool.query("SELECT method, life_years, salvage_pct FROM depreciation_settings WHERE hospital_id = $1", [h])).rows[0]; return s ? { method: s.method, life_years: s.life_years, salvage_pct: Number(s.salvage_pct) } : DEFAULTS; };
const COLS = "asset_id, asset_code, asset_name, asset_status, purchase_cost, purchase_date::text AS purchase_date, installation_date::text AS installation_date, dep_method, dep_life_years, dep_salvage_pct, dep_start_date::text AS dep_start_date";
const asOfOf = (q) => (/^\d{4}-\d{2}-\d{2}$/.test(q) && !isNaN(new Date(q)) ? q : new Date().toISOString().slice(0, 10));

router.get("/settings", wrap(async (req, res) => res.json({ success: true, data: await defaultsOf(req.user.hospital_id) })));
router.put("/settings", wrap(async (req, res) => {
  if (!roles(req.user).some((r) => /^admin/.test(r))) return bad(res, "Only an admin can change the default rates.", 403);
  const v = validateTerms(req.body); if (v.error) return bad(res, v.error);
  await pool.query("INSERT INTO depreciation_settings (hospital_id, method, life_years, salvage_pct) VALUES ($1,$2,$3,$4) ON CONFLICT (hospital_id) DO UPDATE SET method = $2, life_years = $3, salvage_pct = $4, updated_at = NOW()", [req.user.hospital_id, v.value.method, v.value.life_years, v.value.salvage_pct]);
  res.json({ success: true });
}));

router.get("/register", wrap(async (req, res) => {
  const h = req.user.hospital_id, d = await defaultsOf(h), asOf = asOfOf(req.query.asOf);
  const rows = (await pool.query(`SELECT ${COLS} FROM asset_master WHERE hospital_id = $1 ORDER BY asset_code`, [h])).rows;
  const data = rows.map((a) => ({ assetId: a.asset_id, code: a.asset_code, name: a.asset_name, status: a.asset_status, ...position(a, d, asOf), customTerms: !!(a.dep_method || a.dep_life_years || a.dep_salvage_pct != null) }));
  const live = data.filter((r) => r.status === "Active" && !r.missing), sum = (k) => Math.round(live.reduce((s, r) => s + r[k], 0) * 100) / 100;
  res.json({ success: true, asOf, defaults: d, data, totals: { cost: sum("cost"), accumulated: sum("accumulated"), bookValue: sum("bookValue"), counted: live.length, incomplete: data.filter((r) => r.missing).length } });
}));
router.get("/asset/:id", wrap(async (req, res) => {
  const h = req.user.hospital_id, a = (await pool.query(`SELECT ${COLS} FROM asset_master WHERE asset_id = $1 AND hospital_id = $2`, [Number(req.params.id), h])).rows[0];
  if (!a) return bad(res, "Asset not found.", 404);
  const d = await defaultsOf(h);
  res.json({ success: true, data: { assetId: a.asset_id, code: a.asset_code, name: a.asset_name, now: position(a, d, asOfOf(req.query.asOf)), schedule: schedule(a, d), terms: { method: a.dep_method, life_years: a.dep_life_years, salvage_pct: a.dep_salvage_pct, start_date: a.dep_start_date } } });
}));
// set this asset's own method, life, scrap value and start date; send method null to go back to the hospital defaults
router.put("/asset/:id", wrap(async (req, res) => {
  if (!canEdit(req.user)) return bad(res, "Only admin or finance can change an asset's depreciation.", 403);
  const h = req.user.hospital_id, b = req.body || {}, s = validateStart(b.start_date); if (s.error) return bad(res, s.error);
  let t = { method: null, life_years: null, salvage_pct: null };
  if (b.method) { const v = validateTerms(b); if (v.error) return bad(res, v.error); t = v.value; }
  const r = await pool.query("UPDATE asset_master SET dep_method = $3, dep_life_years = $4, dep_salvage_pct = $5, dep_start_date = $6 WHERE asset_id = $1 AND hospital_id = $2 RETURNING asset_id", [Number(req.params.id), h, t.method, t.life_years, t.salvage_pct, s.value]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Asset not found.", 404);
}));
export default router;
