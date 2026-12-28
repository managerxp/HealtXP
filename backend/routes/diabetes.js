// Diabetes care: blood sugar log, HbA1c trend, insulin regimen, foot exams and yearly complication checks, per patient.
import express from "express";
import pool from "../config/database.js";
import { validateEntry, summarize } from "../utils/diabetes.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("DIABETES:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const isAdmin = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim()).includes("admin");

router.get("/patients", wrap(async (req, res) => {
  const raw = String(req.query.q || "").trim(), q = `%${raw}%`;
  if (raw.length < 3) return res.json({ success: true, data: [] });
  const rows = (await pool.query(
    `SELECT p.patient_id, p.umr_no, p.first_name, p.last_name, p.age, p.gender, c.phone_number
       FROM patients p LEFT JOIN communication c ON c.contact_id = p.contact_id
      WHERE p.hospital_id = $1 AND (p.first_name ILIKE $2 OR p.last_name ILIKE $2 OR p.umr_no ILIKE $2 OR c.phone_number ILIKE $2 OR CONCAT(p.first_name,' ',p.last_name) ILIKE $2)
      ORDER BY p.first_name LIMIT 20`, [req.user.hospital_id, q])).rows;
  res.json({ success: true, data: rows });
}));

router.get("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id);
  const patient = (await pool.query("SELECT patient_id, umr_no, first_name, last_name, age, gender, allergies FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, req.user.hospital_id])).rows[0];
  if (!patient) return res.status(404).json({ success: false, message: "Patient not found." });
  const records = (await pool.query("SELECT * FROM diabetes_records WHERE patient_id = $1 AND hospital_id = $2 ORDER BY recorded_at DESC LIMIT 1000", [id, req.user.hospital_id])).rows;
  res.json({ success: true, patient, records, summary: summarize(records) });
}));

router.post("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), b = req.body || {};
  const v = validateEntry(b.kind, b); if (v.error) return res.status(400).json({ success: false, message: v.error });
  const at = b.recordedAt ? new Date(b.recordedAt) : new Date();
  if (isNaN(at) || at.getTime() > Date.now() + 5 * 60000) return res.status(400).json({ success: false, message: "The date and time cannot be in the future." });
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, req.user.hospital_id])).rowCount) return res.status(404).json({ success: false, message: "Patient not found." });
  const row = (await pool.query(
    `INSERT INTO diabetes_records (hospital_id, patient_id, kind, recorded_at, value, context, details, notes, recorded_by, recorded_by_name)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
    [req.user.hospital_id, id, b.kind, at, v.value, v.context, JSON.stringify(v.details), v.notes, req.user.id ?? null, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));

// a wrong entry can be removed by whoever made it, or an admin
router.delete("/record/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT recorded_by FROM diabetes_records WHERE record_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return res.status(404).json({ success: false, message: "Entry not found." });
  if (!isAdmin(req.user) && r.recorded_by !== req.user.id) return res.status(403).json({ success: false, message: "Only the person who entered it, or an admin, can remove it." });
  await pool.query("DELETE FROM diabetes_records WHERE record_id = $1", [Number(req.params.id)]);
  res.json({ success: true });
}));
export default router;
