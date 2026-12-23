// A patient's queue token on their own phone, without a login: scan the QR on the slip (one visit) or the QR at the counter (by phone number).
// Shows only today's token numbers, the doctor and the stage. No name, no medical data.
import express from "express";
import pool from "../config/database.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);

// ponytail: in-memory limit per address, 30 a minute; use a shared store if the server ever runs more than one copy
const hits = new Map();
const limited = (req) => {
  const now = Date.now(), key = req.ip;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < 60000);
  recent.push(now); hits.set(key, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 30;
};

const SELECT = `
  SELECT v.nurse_queue_no, v.doctor_queue_no, v.queue_stage, v.valid_date, h.hospital_name,
         pd.department_name AS department, NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), '') AS doctor
    FROM opd_visits v
    JOIN hospital_info h ON h.hospital_id = v.hospital_id
    LEFT JOIN preferred_departments pd ON pd.visit_id = v.visit_id AND pd.hospital_id = v.hospital_id
    LEFT JOIN employees e ON e.employee_id = pd.employee_id`;
const TODAY = "DATE(v.visit_date) = CURRENT_DATE";

router.get("/:visit_id", safe(async (req, res) => {
  if (limited(req)) return res.status(429).json({ success: false, message: "Too many tries. Please wait a minute." });
  const { rows } = await pool.query(`${SELECT} WHERE v.visit_id = $1 AND ${TODAY}`, [req.params.visit_id]);
  res.json({ success: true, visits: rows });
}));

router.post("/lookup", express.json(), safe(async (req, res) => {
  if (limited(req)) return res.status(429).json({ success: false, message: "Too many tries. Please wait a minute." });
  const phone = String(req.body?.phone ?? "").replace(/\D/g, "").slice(-10);
  const hospital = Number(req.body?.hospital_id);
  if (phone.length < 10 || !hospital) return res.status(400).json({ success: false, message: "Enter the 10 digit phone number you gave at the counter." });
  const { rows } = await pool.query(
    `${SELECT}
      JOIN patients p ON p.patient_id = v.patient_id
      JOIN communication c ON c.contact_id = p.contact_id
     WHERE v.hospital_id = $1 AND ${TODAY} AND RIGHT(REGEXP_REPLACE(c.phone_number, '\\D', '', 'g'), 10) = $2
     ORDER BY v.visit_date DESC LIMIT 5`, [hospital, phone]);
  res.json({ success: true, visits: rows });
}));

export default router;
