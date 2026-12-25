// Psychiatry care: PHQ-9 and GAD-7, mental status exam, risk checklist, therapy notes, medicines, progress. Doctors and admins only.
import express from "express";
import pool from "../config/database.js";
import { validateEntry, summarize, SCALES, ANSWERS, MSE, RISK } from "../utils/psychiatry.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("PSYCHIATRY:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const isAdmin = (u) => roles(u).includes("admin");
// mental health records are sensitive (Mental Healthcare Act 2017): doctors and admins only
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|psychiatrist|consultant)/.test(r)) ? next() : res.status(403).json({ success: false, message: "Only doctors and admins can open psychiatry records." })));

router.get("/forms", (req, res) => res.json({ success: true, scales: SCALES, answers: ANSWERS, mse: MSE, risk: RISK }));

router.get("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), h = req.user.hospital_id;
  const patient = (await pool.query("SELECT patient_id, umr_no, first_name, last_name, age, gender, allergies FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rows[0];
  if (!patient) return res.status(404).json({ success: false, message: "Patient not found." });
  const records = (await pool.query("SELECT * FROM psychiatry_records WHERE patient_id = $1 AND hospital_id = $2 ORDER BY recorded_at DESC LIMIT 1000", [id, h])).rows
    // therapy notes are confidential: only the doctor who wrote them, or an admin, can read them
    .map((r) => (r.kind === "session" && !isAdmin(req.user) && r.recorded_by !== req.user.id ? { ...r, details: { type: r.details.type, minutes: r.details.minutes, confidential: true } } : r));
  res.json({ success: true, patient, records, summary: summarize(records) });
}));

router.post("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), b = req.body || {};
  const v = validateEntry(b.kind, b); if (v.error) return res.status(400).json({ success: false, message: v.error });
  const at = b.recordedAt ? new Date(b.recordedAt) : new Date();
  if (isNaN(at) || at.getTime() > Date.now() + 5 * 60000) return res.status(400).json({ success: false, message: "The date and time cannot be in the future." });
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, req.user.hospital_id])).rowCount) return res.status(404).json({ success: false, message: "Patient not found." });
  const row = (await pool.query(
    `INSERT INTO psychiatry_records (hospital_id, patient_id, kind, recorded_at, score, details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [req.user.hospital_id, id, b.kind, at, v.score, JSON.stringify(v.details), v.notes, req.user.id ?? null, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));

router.delete("/record/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT recorded_by FROM psychiatry_records WHERE record_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return res.status(404).json({ success: false, message: "Entry not found." });
  if (!isAdmin(req.user) && r.recorded_by !== req.user.id) return res.status(403).json({ success: false, message: "Only the person who entered it, or an admin, can remove it." });
  await pool.query("DELETE FROM psychiatry_records WHERE record_id = $1", [Number(req.params.id)]);
  res.json({ success: true });
}));
export default router;
