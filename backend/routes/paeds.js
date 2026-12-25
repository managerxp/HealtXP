// Child health: vaccination schedule, weight-based doses, growth, newborn unit stays.
import express from "express";
import pool from "../config/database.js";
import { validateEntry, summarize, dose, vaccinePlan as vaccinePlanFor, DRUGS, SCHEDULE } from "../utils/paeds.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("PAEDS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|paed|pediatric|consultant)/.test(r)) ? next() : bad(res, "Only clinical staff can open child health records.", 403)));

router.get("/forms", (req, res) => res.json({ success: true, drugs: Object.entries(DRUGS).map(([id, d]) => ({ id, name: d.name })), schedule: SCHEDULE.map(([code, name, , label]) => ({ code, name, label })) }));
router.post("/dose", (req, res) => { const r = dose(req.body || {}); r.error ? bad(res, r.error) : res.json({ success: true, data: r }); });

// children under 18 with vaccines overdue (needs a birth date)
router.get("/overdue", wrap(async (req, res) => {
  const kids = (await pool.query("SELECT patient_id, first_name, last_name, umr_no, date_of_birth::text AS dob FROM patients WHERE hospital_id = $1 AND date_of_birth > CURRENT_DATE - INTERVAL '6 years' AND date_of_birth <= CURRENT_DATE ORDER BY date_of_birth DESC LIMIT 500", [req.user.hospital_id])).rows;
  if (!kids.length) return res.json({ success: true, data: [] });
  const recs = (await pool.query("SELECT patient_id, details FROM paeds_records WHERE hospital_id = $1 AND kind = 'vaccine' AND patient_id = ANY($2)", [req.user.hospital_id, kids.map((k) => k.patient_id)])).rows;
  const out = kids.map((k) => ({ k, plan: vaccinePlanFor(k.dob, recs.filter((r) => r.patient_id === k.patient_id).map((r) => r.details)) })).filter((x) => x.plan.overdue).slice(0, 200)
    .map(({ k, plan }) => ({ patient_id: k.patient_id, name: `${k.first_name} ${k.last_name}`, umr_no: k.umr_no, age: plan.age, overdue: plan.overdue, first: plan.items.find((i) => i.status === "overdue").name }));
  res.json({ success: true, data: out });
}));

router.get("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), h = req.user.hospital_id;
  const patient = (await pool.query("SELECT patient_id, umr_no, first_name, last_name, gender, date_of_birth::text AS dob FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rows[0];
  if (!patient) return bad(res, "Patient not found.", 404);
  if (!patient.dob) return res.json({ success: true, patient, records: [], summary: null, needsDob: true });
  const records = (await pool.query("SELECT * FROM paeds_records WHERE patient_id = $1 AND hospital_id = $2 ORDER BY recorded_at DESC LIMIT 500", [id, h])).rows;
  res.json({ success: true, patient, records, summary: summarize(patient, records) });
}));

router.post("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), h = req.user.hospital_id, b = req.body || {};
  const p = (await pool.query("SELECT date_of_birth::text AS dob FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rows[0];
  if (!p) return bad(res, "Patient not found.", 404);
  if (!p.dob) return bad(res, "This patient has no date of birth. Add it to the patient record first.", 409);
  const v = validateEntry(b.kind, b, p.dob); if (v.error) return bad(res, v.error);
  if (b.kind === "vaccine" && (await pool.query("SELECT 1 FROM paeds_records WHERE patient_id = $1 AND hospital_id = $2 AND kind = 'vaccine' AND details->>'code' = $3", [id, h, v.details.code])).rowCount) return bad(res, "This vaccine is already recorded.", 409);
  const at = b.recordedAt ? new Date(b.recordedAt) : new Date();
  if (isNaN(at) || at.getTime() > Date.now() + 5 * 60000) return bad(res, "The date and time cannot be in the future.");
  if (b.kind === "growth" && at < new Date(p.dob + "T00:00:00Z")) return bad(res, "A reading cannot be dated before the birth.");
  const row = (await pool.query(`INSERT INTO paeds_records (hospital_id, patient_id, kind, recorded_at, details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [h, id, b.kind, at, JSON.stringify(v.details), v.notes, req.user.id ?? null, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));

router.delete("/record/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT recorded_by FROM paeds_records WHERE record_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return bad(res, "Entry not found.", 404);
  if (!roles(req.user).includes("admin") && r.recorded_by !== req.user.id) return bad(res, "Only the person who entered it, or an admin, can remove it.", 403);
  await pool.query("DELETE FROM paeds_records WHERE record_id = $1", [Number(req.params.id)]);
  res.json({ success: true });
}));
export default router;
