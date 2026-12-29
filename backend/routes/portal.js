// What a signed-in patient can see about themselves. The patient comes from the token, never from the URL.
import { sendVoice } from "./patientRecord.js";
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "../config/database.js";
import { patientExport } from "../services/privacy.js";
import { payMethods, canPayOnline } from "../utils/clinicPayments.js";
import { flagResult } from "../utils/labFlags.js";

const router = express.Router();
const uploads = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../uploads");
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const me = (req) => Number(req.user?.patientId ?? req.user?.id);
// patients only: every query below matches the token's id against patient_id, which a staff id must never do
router.use((req, res, next) => (req.user?.role === "patient" ? next() : res.status(403).json({ success: false, message: "Sign in as a patient" })));

router.get("/reports", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.report_id, r.reported_at, io.test_type, io.test_name, (r.report_file_url IS NOT NULL) AS has_file
       FROM lab_test_reports r
       LEFT JOIN casesheets cs ON cs.casesheet_id = r.case_sheet_id
       LEFT JOIN investigation_orders io ON io.order_id = r.order_id
      WHERE COALESCE(io.patient_id, cs.patient_id) = $1 AND r.hospital_id = $2
      ORDER BY r.reported_at DESC`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, reports: rows });
}));

// the numbers behind the 3D body report: the newest value of each measurement, only from orders whose report has been released.
// ponytail: numbers only. Yes/no and written results (infection tests included) stay in the PDF, for a doctor to explain.
router.get("/results", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT t.test_name, e.result_data, e.ranges_data, e.result_entry_date
       FROM lab_test_result_entry e JOIN master_lab_tests t ON t.test_id = e.test_id
      WHERE e.patient_id = $1 AND e.hospital_id = $2
        AND EXISTS (SELECT 1 FROM lab_test_reports r WHERE r.order_id = e.test_order_id AND r.hospital_id = e.hospital_id)
      ORDER BY e.result_entry_date DESC LIMIT 200`,
    [me(req), req.user.hospital_id],
  );
  const latest = new Map();
  for (const row of rows) for (const p of flagResult(row.result_data, row.ranges_data, new Map()).params) {
    const key = `${row.test_name}|${p.name}`;
    if (p.status === "text" || latest.has(key)) continue;
    const range = row.ranges_data?.[p.name];
    latest.set(key, { test: row.test_name, name: p.name, value: p.value, unit: p.unit, status: p.status, min: range?.min ?? "", max: range?.max ?? "", at: row.result_entry_date });
  }
  res.json({ success: true, results: [...latest.values()] });
}));

router.get("/appointments", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.appointment_id, a.booking_number, a.appointment_date, a.status, a.emp_id, a.doctor_queue_no AS token, a.appointment_date >= CURRENT_DATE AS upcoming, s.slot_start_time AS start_time, s.slot_end_time AS end_time,
            CONCAT(e.first_name, ' ', e.last_name) AS doctor,
            (SELECT price::float FROM consultation_master c WHERE c.emp_id = a.emp_id AND c.hospital_id = a.hospital_id AND c.is_active IS NOT FALSE ORDER BY c.consultation_id DESC LIMIT 1) AS fee,
            (SELECT CASE WHEN o.status = 'refunded' THEN 'refunded' WHEN o.status = 'claimed' THEN 'checking' ELSE 'paid' END FROM online_payments o WHERE o.appointment_id = a.appointment_id AND o.status NOT IN ('created', 'ordered') ORDER BY o.online_payment_id DESC LIMIT 1) AS payment
       FROM appointments a
       JOIN employees e ON e.employee_id = a.emp_id
       LEFT JOIN doctor_slots s ON s.slot_id = a.slot_id
      WHERE a.patient_id = $1 AND a.hospital_id = $2
      ORDER BY a.appointment_date DESC LIMIT 50`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, appointments: rows, online_payment: canPayOnline(await payMethods(req.user.hospital_id)) });
}));

// the patient's own prescriptions from clinic visits: the medicines and the doctor's advice. No staff ids.
router.get("/prescriptions", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT rx.prescription_id, rx.prescription_date, rx.medicine, rx.instructions, rx.investigations, rx.follow_up_date, (rx.voice_url IS NOT NULL) AS has_voice,
            TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor
       FROM prescriptions rx
       JOIN opd_visits v ON v.visit_id = rx.visit_id
       LEFT JOIN employees e ON e.employee_id = rx.prescribed_by
      WHERE v.patient_id = $1 AND rx.hospital_id = $2
      ORDER BY rx.prescription_date DESC LIMIT 50`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, prescriptions: rows });
}));

router.get("/prescriptions/:id/voice", safe(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT rx.voice_url FROM prescriptions rx JOIN opd_visits v ON v.visit_id = rx.visit_id WHERE rx.prescription_id = $1 AND v.patient_id = $2 AND rx.hospital_id = $3",
    [req.params.id, me(req), req.user.hospital_id],
  );
  sendVoice(res, rows[0]?.voice_url);
}));

// the patient's own readings (blood pressure, pulse and so on) from clinic visits and hospital stays. No staff names or notes.
router.get("/vitals", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT created_at AS taken_at, blood_pressure_systolic AS sys, blood_pressure_diastolic AS dia, heart_rate AS pulse, spo2::float AS spo2, temperature::float AS temperature, weight::float AS weight, NULL::float AS glucose
         FROM opd_vitals WHERE patient_id = $1 AND hospital_id = $2
       UNION ALL
       SELECT recorded_at, blood_pressure_systolic, blood_pressure_diastolic, pulse_rate, spo2::float, temperature::float, weight_kg::float, blood_glucose::float
         FROM ipd_vitals WHERE patient_id = $1 AND hospital_id = $2) v ORDER BY taken_at DESC LIMIT 100`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, data: rows });
}));

// the patient's own discharge summaries: what happened, the medicines and the advice. No staff names or internal ids.
router.get("/discharge-summaries", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT summary_id, discharge_date, discharge_type, length_of_stay_days, condition_at_discharge, final_diagnosis_text,
            procedures_done, procedures_performed, treatment_summary, medications_prescribed, advice_on_discharge,
            follow_up_required, follow_up_date, follow_up_instructions
       FROM discharge_summaries WHERE patient_id = $1 AND hospital_id = $2
      ORDER BY discharge_date DESC LIMIT 50`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, summaries: rows });
}));

router.get("/reports/:id/file", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.report_file_url FROM lab_test_reports r
       LEFT JOIN casesheets cs ON cs.casesheet_id = r.case_sheet_id
       LEFT JOIN investigation_orders io ON io.order_id = r.order_id
      WHERE r.report_id = $1 AND COALESCE(io.patient_id, cs.patient_id) = $2 AND r.hospital_id = $3`,
    [parseInt(req.params.id) || 0, me(req), req.user.hospital_id],
  );
  const file = rows[0]?.report_file_url && path.resolve(uploads, "..", rows[0].report_file_url.replace(/^\/+/, ""));
  if (!file || !file.startsWith(uploads + path.sep) || !fs.existsSync(file)) {
    return res.status(404).json({ success: false, message: "Report not found" });
  }
  res.type("application/pdf").sendFile(file);
}));

// everything we hold about the signed-in patient, as one download (DPDP right of access)
router.get("/my-data", safe(async (req, res) => {
  res.setHeader("Content-Disposition", 'attachment; filename="my-health-data.json"');
  res.json(await patientExport(me(req), req.user.hospital_id));
}));

router.get("/requests", safe(async (req, res) => {
  const { rows } = await pool.query(
    "SELECT request_id, request_type, details, status, resolution_note, created_at FROM data_requests WHERE patient_id = $1 AND hospital_id = $2 ORDER BY created_at DESC",
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, requests: rows });
}));

// correction or erasure request; the hospital's admin answers it (see routes/privacy.js)
router.post("/requests", safe(async (req, res) => {
  const type = req.body?.type;
  const details = String(req.body?.details || "").trim().slice(0, 2000);
  if (!["correction", "erasure"].includes(type)) return res.status(400).json({ success: false, message: "type must be correction or erasure" });
  if (!details) return res.status(400).json({ success: false, message: "Tell us what you want changed or removed" });
  const open = await pool.query("SELECT 1 FROM data_requests WHERE patient_id = $1 AND hospital_id = $2 AND request_type = $3 AND status IN ('open','in_progress')", [me(req), req.user.hospital_id, type]);
  if (open.rowCount) return res.status(409).json({ success: false, message: "You already have an open request of this kind" });
  const { rows } = await pool.query(
    "INSERT INTO data_requests (hospital_id, patient_id, request_type, details) VALUES ($1, $2, $3, $4) RETURNING request_id, request_type, status, created_at",
    [req.user.hospital_id, me(req), type, details],
  );
  res.status(201).json({ success: true, request: rows[0] });
}));

export default router;
