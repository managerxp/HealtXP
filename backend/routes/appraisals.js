// Performance appraisals: cycles, self review, manager review, final score, acknowledgement.
import express from "express";
import pool from "../config/database.js";
import { validateCycle, validateRatings, validateGoals, score, grade } from "../utils/appraisal.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("APPRAISAL:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (req.user?.role && !roles(req.user).includes("patient") ? next() : bad(res, "Staff only.", 403)));
const isHr = (u) => roles(u).some((r) => /^(admin|hr|manager)/.test(r));
const hrOnly = (req, res, next) => (isHr(req.user) ? next() : bad(res, "Only admin or HR can do this.", 403));
const me = (req) => Number(req.user.id);
const NAMES = `TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS employee, TRIM(CONCAT_WS(' ', r.first_name, r.last_name)) AS reviewer`;
const BASE = `SELECT a.*, c.name AS cycle, c.criteria, c.status AS cycle_status, c.period_start::text AS period_start, c.period_end::text AS period_end, ${NAMES}
  FROM appraisals a JOIN appraisal_cycles c ON c.cycle_id = a.cycle_id JOIN employees e ON e.employee_id = a.employee_id LEFT JOIN employees r ON r.employee_id = a.reviewer_id`;
// the employee does not see the manager's ratings, comment or score until the appraisal is final
const forEmployee = (a) => (a.status === "final" ? a : { ...a, mgr_ratings: null, mgr_comment: null, score: null, grade: null });

router.get("/cycles", wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT c.cycle_id, c.name, c.period_start::text AS period_start, c.period_end::text AS period_end, c.criteria, c.status, (SELECT COUNT(*)::int FROM appraisals a WHERE a.cycle_id = c.cycle_id) AS people, (SELECT COUNT(*)::int FROM appraisals a WHERE a.cycle_id = c.cycle_id AND a.status = 'final') AS finished FROM appraisal_cycles c WHERE c.hospital_id = $1 ORDER BY c.cycle_id DESC", [req.user.hospital_id])).rows })));
router.post("/cycles", hrOnly, wrap(async (req, res) => {
  const v = validateCycle(req.body); if (v.error) return bad(res, v.error);
  const x = v.value, r = await pool.query("INSERT INTO appraisal_cycles (hospital_id, name, period_start, period_end, criteria) VALUES ($1,$2,$3,$4,$5) RETURNING cycle_id", [req.user.hospital_id, x.name, x.period_start, x.period_end, JSON.stringify(x.criteria)]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.put("/cycles/:id/close", hrOnly, wrap(async (req, res) => {
  const open = (await pool.query("SELECT COUNT(*)::int AS n FROM appraisals WHERE cycle_id = $1 AND status <> 'final'", [Number(req.params.id)])).rows[0].n;
  if (open && req.body?.force !== true) return bad(res, `${open} appraisal(s) are not final yet. Close anyway?`, 409);
  const r = await pool.query("UPDATE appraisal_cycles SET status = 'closed', updated_at = NOW() WHERE cycle_id = $1 AND hospital_id = $2 AND status = 'open' RETURNING cycle_id", [Number(req.params.id), req.user.hospital_id]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Cycle not found or already closed.", 404);
}));
// put people into a cycle with their reviewer; people already in it are left as they are
router.post("/cycles/:id/assign", hrOnly, wrap(async (req, res) => {
  const h = req.user.hospital_id, c = (await pool.query("SELECT status FROM appraisal_cycles WHERE cycle_id = $1 AND hospital_id = $2", [Number(req.params.id), h])).rows[0];
  if (!c) return bad(res, "Cycle not found.", 404); if (c.status !== "open") return bad(res, "This cycle is closed.", 409);
  const ids = [...new Set((Array.isArray(req.body?.employee_ids) ? req.body.employee_ids : []).map(Number).filter(Boolean))], rv = Number(req.body?.reviewer_id);
  if (!ids.length) return bad(res, "Choose at least one person."); if (!rv) return bad(res, "Choose the reviewer.");
  if (ids.includes(rv)) return bad(res, "Nobody can review their own appraisal.");
  const ok = (await pool.query("SELECT employee_id FROM employees WHERE hospital_id = $1 AND employee_id = ANY($2)", [h, [...ids, rv]])).rows.length;
  if (ok !== ids.length + 1) return bad(res, "A person was not found in this clinic.", 404);
  const r = await pool.query("INSERT INTO appraisals (hospital_id, cycle_id, employee_id, reviewer_id) SELECT $1, $2, e, $3 FROM unnest($4::int[]) AS e ON CONFLICT (cycle_id, employee_id) DO NOTHING", [h, Number(req.params.id), rv, ids]);
  res.status(201).json({ success: true, added: r.rowCount, alreadyIn: ids.length - r.rowCount });
}));
router.get("/cycles/:id/summary", hrOnly, wrap(async (req, res) => {
  const rows = (await pool.query(`${BASE} WHERE a.cycle_id = $1 AND a.hospital_id = $2 ORDER BY e.first_name`, [Number(req.params.id), req.user.hospital_id])).rows;
  const bands = {}; for (const a of rows) if (a.grade) bands[a.grade] = (bands[a.grade] ?? 0) + 1;
  res.json({ success: true, data: rows.map(({ criteria, ...a }) => a), bands });
}));

router.get("/staff", hrOnly, wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT employee_id, TRIM(CONCAT_WS(' ', first_name, last_name)) AS name, role FROM employees WHERE hospital_id = $1 AND is_active IS NOT FALSE ORDER BY first_name", [req.user.hospital_id])).rows })));
router.get("/mine", wrap(async (req, res) => res.json({ success: true, data: (await pool.query(`${BASE} WHERE a.employee_id = $1 AND a.hospital_id = $2 ORDER BY a.appraisal_id DESC`, [me(req), req.user.hospital_id])).rows.map(forEmployee) })));
router.get("/to-review", wrap(async (req, res) => res.json({ success: true, data: (await pool.query(`${BASE} WHERE a.reviewer_id = $1 AND a.hospital_id = $2 AND c.status = 'open' ORDER BY a.status, e.first_name`, [me(req), req.user.hospital_id])).rows })));
router.get("/:id", wrap(async (req, res) => {
  const a = (await pool.query(`${BASE} WHERE a.appraisal_id = $1 AND a.hospital_id = $2`, [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!a) return bad(res, "Appraisal not found.", 404);
  if (a.employee_id === me(req)) return res.json({ success: true, data: forEmployee(a) });
  if (a.reviewer_id === me(req) || isHr(req.user)) return res.json({ success: true, data: a });
  bad(res, "This is not your appraisal.", 403);
}));

const load = async (req, res) => {
  const a = (await pool.query(`${BASE} WHERE a.appraisal_id = $1 AND a.hospital_id = $2`, [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!a) { bad(res, "Appraisal not found.", 404); return null; }
  if (a.cycle_status !== "open") { bad(res, "This cycle is closed.", 409); return null; }
  return a;
};
// the employee's own part: goals, self ratings, comment; submit locks it
router.put("/:id/self", wrap(async (req, res) => {
  const a = await load(req, res); if (!a) return;
  if (a.employee_id !== me(req)) return bad(res, "Only the person being appraised can fill this.", 403);
  if (a.status !== "assigned") return bad(res, "Your part is already submitted.", 409);
  const g = validateGoals(req.body?.goals); if (g.error) return bad(res, g.error);
  const submit = req.body?.submit === true; let ratings = a.self_ratings;
  if (submit) { const v = validateRatings(a.criteria, req.body?.ratings); if (v.error) return bad(res, v.error); ratings = v.value; }
  else if (req.body?.ratings) ratings = Object.fromEntries(a.criteria.filter((c) => Number.isInteger(Number(req.body.ratings[c.name])) && req.body.ratings[c.name] >= 1 && req.body.ratings[c.name] <= 5).map((c) => [c.name, Number(req.body.ratings[c.name])])); // a draft keeps the valid ones
  await pool.query("UPDATE appraisals SET goals = $2, self_ratings = $3, self_comment = $4, status = $5, submitted_at = CASE WHEN $6::boolean THEN NOW() ELSE submitted_at END, updated_at = NOW() WHERE appraisal_id = $1",
    [a.appraisal_id, JSON.stringify(g.value), ratings ? JSON.stringify(ratings) : null, String(req.body?.comment ?? "").trim().slice(0, 1000) || null, submit ? "self_done" : "assigned", submit]);
  res.json({ success: true });
}));
router.put("/:id/review", wrap(async (req, res) => {
  const a = await load(req, res); if (!a) return;
  if (a.reviewer_id !== me(req) && !isHr(req.user)) return bad(res, "Only the reviewer can do this.", 403);
  if (a.employee_id === me(req)) return bad(res, "Nobody can review their own appraisal.", 403);
  if (a.status !== "self_done") return bad(res, a.status === "assigned" ? "Wait for the person to submit their own review first." : "This review is already saved.", 409);
  const v = validateRatings(a.criteria, req.body?.ratings); if (v.error) return bad(res, v.error);
  const s = score(a.criteria, v.value);
  await pool.query("UPDATE appraisals SET mgr_ratings = $2, mgr_comment = $3, goals = COALESCE($4::jsonb, goals), score = $5, grade = $6, status = 'reviewed', reviewed_at = NOW(), updated_at = NOW() WHERE appraisal_id = $1",
    [a.appraisal_id, JSON.stringify(v.value), String(req.body?.comment ?? "").trim().slice(0, 1000) || null, req.body?.goals ? JSON.stringify(validateGoals(req.body.goals).value ?? a.goals) : null, s, grade(s)]);
  res.json({ success: true, score: s, grade: grade(s) });
}));
// HR makes it final: from then the employee can see the result and acknowledge it
router.put("/:id/finalize", hrOnly, wrap(async (req, res) => {
  const a = await load(req, res); if (!a) return;
  if (a.status !== "reviewed") return bad(res, "Only a reviewed appraisal can be made final.", 409);
  await pool.query("UPDATE appraisals SET status = 'final', finalized_at = NOW(), updated_at = NOW() WHERE appraisal_id = $1", [a.appraisal_id]);
  res.json({ success: true });
}));
router.put("/:id/acknowledge", wrap(async (req, res) => {
  const a = (await pool.query("SELECT employee_id, status, acknowledged_at FROM appraisals WHERE appraisal_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!a) return bad(res, "Appraisal not found.", 404);
  if (a.employee_id !== me(req)) return bad(res, "Only the person appraised can acknowledge it.", 403);
  if (a.status !== "final") return bad(res, "The appraisal is not final yet.", 409);
  if (a.acknowledged_at) return bad(res, "Already acknowledged.", 409);
  await pool.query("UPDATE appraisals SET acknowledged_at = NOW(), employee_reply = $2, updated_at = NOW() WHERE appraisal_id = $1", [Number(req.params.id), String(req.body?.comment ?? "").trim().slice(0, 1000) || null]);
  res.json({ success: true });
}));
export default router;
