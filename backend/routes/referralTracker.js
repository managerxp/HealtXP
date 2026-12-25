// Referral tracker: send a patient to another department or hospital, follow it until the outcome comes back.
import express from "express";
import pool from "../config/database.js";
import { validateReferral, validateStatusChange, overdue, waitDays, STATUSES, URGENCY, OPEN } from "../utils/referrals.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("REFERRAL:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|consultant|reception)/.test(r)) ? next() : bad(res, "Only clinical and front desk staff can open referrals.", 403)));
const decorate = (r) => ({ ...r, overdue: overdue(r), waitDays: waitDays(r) });

router.get("/forms", (req, res) => res.json({ success: true, statuses: STATUSES, urgency: URGENCY }));

router.get("/", wrap(async (req, res) => {
  const h = req.user.hospital_id, q = req.query, w = ["r.hospital_id = $1"], v = [h];
  if (STATUSES.includes(q.status)) { v.push(q.status); w.push(`r.status = $${v.length}`); } else if (q.status === "open") w.push(`r.status = ANY('{${OPEN.join(",")}}')`);
  if (["internal", "external"].includes(q.kind)) { v.push(q.kind); w.push(`r.kind = $${v.length}`); }
  if (q.patient_id) { v.push(Number(q.patient_id)); w.push(`r.patient_id = $${v.length}`); }
  const rows = (await pool.query(`SELECT r.*, p.first_name, p.last_name, p.umr_no FROM referral_tracker r JOIN patients p ON p.patient_id = r.patient_id WHERE ${w.join(" AND ")} ORDER BY r.created_at DESC LIMIT 300`, v)).rows;
  const data = rows.map((r) => ({ ...decorate(r), patient: `${r.first_name} ${r.last_name}` }));
  res.json({ success: true, data, counts: { open: data.filter((r) => OPEN.includes(r.status)).length, overdue: data.filter((r) => r.overdue).length } });
}));

router.get("/:id", wrap(async (req, res) => {
  const h = req.user.hospital_id, r = (await pool.query(`SELECT r.*, p.first_name, p.last_name, p.umr_no, p.age, p.gender, p.allergies, p.blood_group, (SELECT hospital_name FROM hospital_info WHERE hospital_id = r.hospital_id) AS hospital_name FROM referral_tracker r JOIN patients p ON p.patient_id = r.patient_id WHERE r.referral_id = $1 AND r.hospital_id = $2`, [Number(req.params.id), h])).rows[0];
  if (!r) return bad(res, "Referral not found.", 404);
  res.json({ success: true, data: { ...decorate(r), patient: `${r.first_name} ${r.last_name}` } });
}));

router.post("/patient/:id", wrap(async (req, res) => {
  const h = req.user.hospital_id, id = Number(req.params.id);
  if (!roles(req.user).some((r) => /^(admin|doctor|nurse|consultant)/.test(r))) return bad(res, "Only clinical staff can create a referral.", 403);
  const v = validateReferral(req.body || {}); if (v.error) return bad(res, v.error);
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rowCount) return bad(res, "Patient not found.", 404);
  const x = v.value, hist = [{ status: "requested", at: new Date().toISOString(), by: req.user.name ?? null, note: null }];
  const row = (await pool.query(`INSERT INTO referral_tracker (hospital_id, patient_id, kind, urgency, to_department, to_doctor, to_facility, reason, clinical_summary, status, history, referred_by_name, referred_by_user) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'requested',$10,$11,$12) RETURNING *`,
    [h, id, x.kind, x.urgency, x.to_department, x.to_doctor, x.to_facility, x.reason, x.clinical_summary, JSON.stringify(hist), req.user.name ?? null, req.user.id ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));

router.patch("/:id/status", wrap(async (req, res) => {
  const h = req.user.hospital_id, cur = (await pool.query("SELECT status, history FROM referral_tracker WHERE referral_id = $1 AND hospital_id = $2", [Number(req.params.id), h])).rows[0];
  if (!cur) return bad(res, "Referral not found.", 404);
  const v = validateStatusChange(cur.status, req.body || {}); if (v.error) return bad(res, v.error, 409);
  const entry = { status: v.value.status, at: new Date().toISOString(), by: req.user.name ?? null, note: v.value.note };
  // the old status in the WHERE keeps two people from moving the same referral at once
  const r = await pool.query(`UPDATE referral_tracker SET status = $3::text, history = history || $4::jsonb, outcome = CASE WHEN $3::text = 'completed' THEN $5::text ELSE outcome END, updated_at = NOW() WHERE referral_id = $1 AND hospital_id = $2 AND status = $6::text RETURNING referral_id`,
    [Number(req.params.id), h, v.value.status, JSON.stringify([entry]), v.value.note, cur.status]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Someone else just changed this referral. Reload and try again.", 409);
}));
export default router;
