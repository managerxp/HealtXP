// Lab flags: critical values (with who was told), review queue with auto-validation hints, critical limits.
import express from "express";
import pool from "../config/database.js";
import { flagResult, validateLimit, COMMON_LIMITS, numeric } from "../utils/labFlags.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("LABFLAGS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|lab|pathol|technician|consultant)/.test(r)) ? next() : bad(res, "Only clinical or lab staff can open lab alerts.", 403)));
const adminOnly = (req, res, next) => (roles(req.user).includes("admin") ? next() : bad(res, "Only an admin can change critical limits.", 403));

const loadLimits = async (h) => new Map((await pool.query("SELECT * FROM lab_critical_limits WHERE hospital_id = $1", [h])).rows.map((r) => [r.name.toLowerCase(), { ...r, low: r.low === null ? null : Number(r.low), high: r.high === null ? null : Number(r.high) }]));
const SELECT = `SELECT r.result_id, r.patient_id, r.test_id, r.result_data, r.ranges_data, r.result_entry_date, r.is_interpretation_done, t.test_name, p.first_name, p.last_name, p.umr_no
  FROM lab_test_result_entry r JOIN master_lab_tests t ON t.test_id = r.test_id JOIN patients p ON p.patient_id = r.patient_id`;

// attach flags, using each patient's previous result of the same test for the change check
async function flagRows(h, rows, limits) {
  if (!rows.length) return [];
  const older = (await pool.query(`SELECT patient_id, test_id, result_id, result_data, result_entry_date FROM lab_test_result_entry WHERE hospital_id = $1 AND patient_id = ANY($2) AND test_id = ANY($3) ORDER BY result_entry_date DESC`,
    [h, [...new Set(rows.map((r) => r.patient_id))], [...new Set(rows.map((r) => r.test_id))]])).rows;
  return rows.map((r) => {
    const prior = older.find((o) => o.patient_id === r.patient_id && o.test_id === r.test_id && new Date(o.result_entry_date) < new Date(r.result_entry_date) && o.result_id !== r.result_id);
    const prev = Object.fromEntries(Object.entries(prior?.result_data || {}).map(([k, v]) => [k, v?.value]));
    return { result_id: r.result_id, patient_id: r.patient_id, patient: `${r.first_name} ${r.last_name}`, umr_no: r.umr_no, test_name: r.test_name, at: r.result_entry_date, ...flagResult(r.result_data, r.ranges_data, limits, prev) };
  });
}

router.get("/limits", wrap(async (req, res) => res.json({ success: true, data: [...(await loadLimits(req.user.hospital_id)).values()], common: COMMON_LIMITS })));
router.post("/limits", adminOnly, wrap(async (req, res) => {
  const v = validateLimit(req.body || {}); if (v.error) return bad(res, v.error);
  const x = v.value;
  const r = await pool.query(`INSERT INTO lab_critical_limits (hospital_id, name, low, high, unit) VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (hospital_id, lower(name)) DO UPDATE SET low = EXCLUDED.low, high = EXCLUDED.high, unit = EXCLUDED.unit, updated_at = NOW() RETURNING limit_id`, [req.user.hospital_id, x.name, x.low, x.high, x.unit]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.post("/limits/defaults", adminOnly, wrap(async (req, res) => {
  let added = 0;
  for (const x of COMMON_LIMITS) added += (await pool.query(`INSERT INTO lab_critical_limits (hospital_id, name, low, high, unit) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (hospital_id, lower(name)) DO NOTHING`, [req.user.hospital_id, x.name, x.low, x.high, x.unit])).rowCount;
  res.json({ success: true, added });
}));
router.delete("/limits/:id", adminOnly, wrap(async (req, res) => { await pool.query("DELETE FROM lab_critical_limits WHERE limit_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id]); res.json({ success: true }); }));

// scan the last 30 days for critical values, keep one alert per result and parameter, list them
router.get("/critical", wrap(async (req, res) => {
  const h = req.user.hospital_id, limits = await loadLimits(h);
  if (limits.size) {
    const rows = (await pool.query(`${SELECT} WHERE r.hospital_id = $1 AND r.result_entry_date > NOW() - INTERVAL '30 days' ORDER BY r.result_entry_date DESC LIMIT 2000`, [h])).rows;
    for (const f of await flagRows(h, rows, limits)) for (const c of f.critical)
      await pool.query(`INSERT INTO lab_critical_alerts (hospital_id, result_id, patient_id, test_name, param, value, direction, unit) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT (result_id, param) DO NOTHING`, [h, f.result_id, f.patient_id, f.test_name, c.name, String(c.value), c.critical, c.unit]);
  }
  const all = req.query.status === "all";
  const data = (await pool.query(`SELECT a.*, p.first_name, p.last_name, p.umr_no FROM lab_critical_alerts a JOIN patients p ON p.patient_id = a.patient_id WHERE a.hospital_id = $1 ${all ? "" : "AND a.acknowledged_at IS NULL"} ORDER BY a.created_at DESC LIMIT 200`, [h])).rows;
  res.json({ success: true, data: data.map((a) => ({ ...a, patient: `${a.first_name} ${a.last_name}` })) });
}));
router.post("/critical/:id/acknowledge", wrap(async (req, res) => {
  const who = String(req.body?.informed_to || "").trim().slice(0, 120);
  if (!who) return bad(res, "Write who was told (name and role) before closing a critical value.");
  const r = await pool.query(`UPDATE lab_critical_alerts SET acknowledged_at = NOW(), acknowledged_by = $3, informed_to = $4, note = $5 WHERE alert_id = $1 AND hospital_id = $2 AND acknowledged_at IS NULL RETURNING alert_id`,
    [Number(req.params.id), req.user.hospital_id, req.user.name ?? null, who, String(req.body?.note || "").slice(0, 300) || null]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Alert not found or already closed.", 404);
}));

// results waiting for interpretation, marked when nothing in them needs a person's eye
router.get("/review", wrap(async (req, res) => {
  const h = req.user.hospital_id, rows = (await pool.query(`${SELECT} WHERE r.hospital_id = $1 AND r.is_interpretation_done = false AND r.result_entry_date > NOW() - INTERVAL '30 days' ORDER BY r.result_entry_date DESC LIMIT 200`, [h])).rows;
  const flagged = await flagRows(h, rows, await loadLimits(h));
  res.json({ success: true, data: flagged.sort((a, b) => b.critical.length - a.critical.length || Number(b.abnormal) - Number(a.abnormal)) });
}));

router.get("/result/:id", wrap(async (req, res) => {
  const h = req.user.hospital_id, rows = (await pool.query(`${SELECT} WHERE r.hospital_id = $1 AND r.result_id = $2`, [h, Number(req.params.id)])).rows;
  if (!rows.length) return bad(res, "Result not found.", 404);
  res.json({ success: true, data: (await flagRows(h, rows, await loadLimits(h)))[0] });
}));
export default router;
