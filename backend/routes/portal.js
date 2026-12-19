// What a signed-in patient can see about themselves. The patient comes from the token, never from the URL.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import pool from "../config/database.js";

const router = express.Router();
const uploads = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../uploads");
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const me = (req) => Number(req.user?.patientId ?? req.user?.id);

router.get("/reports", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.report_id, r.reported_at, io.test_type, (r.report_file_url IS NOT NULL) AS has_file
       FROM lab_test_reports r
       JOIN casesheets cs ON cs.casesheet_id = r.case_sheet_id
       LEFT JOIN investigation_orders io ON io.order_id = r.order_id
      WHERE cs.patient_id = $1 AND r.hospital_id = $2
      ORDER BY r.reported_at DESC`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, reports: rows });
}));

router.get("/appointments", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT a.appointment_id, a.booking_number, a.appointment_date, a.status, s.slot_start_time AS start_time, s.slot_end_time AS end_time,
            CONCAT(e.first_name, ' ', e.last_name) AS doctor
       FROM appointments a
       JOIN employees e ON e.employee_id = a.emp_id
       LEFT JOIN doctor_slots s ON s.slot_id = a.slot_id
      WHERE a.patient_id = $1 AND a.hospital_id = $2
      ORDER BY a.appointment_date DESC LIMIT 50`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, appointments: rows });
}));

// the patient's own prescriptions from clinic visits: the medicines and the doctor's advice. No staff ids.
router.get("/prescriptions", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT rx.prescription_id, rx.prescription_date, rx.medicine, rx.instructions, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor
       FROM prescriptions rx
       JOIN opd_visits v ON v.visit_id = rx.visit_id
       LEFT JOIN employees e ON e.employee_id = rx.prescribed_by
      WHERE v.patient_id = $1 AND rx.hospital_id = $2
      ORDER BY rx.prescription_date DESC LIMIT 50`,
    [me(req), req.user.hospital_id],
  );
  res.json({ success: true, prescriptions: rows });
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
       JOIN casesheets cs ON cs.casesheet_id = r.case_sheet_id
      WHERE r.report_id = $1 AND cs.patient_id = $2 AND r.hospital_id = $3`,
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
  const q = (sql) => pool.query(sql, [me(req), req.user.hospital_id]).then((r) => r.rows);
  const profile = await q(`SELECT p.*, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.postal_code, a.country,
      c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no, c.guardian_name, c.guardian_contact_no, c.whatsapp_opt_in
    FROM patients p LEFT JOIN address a ON a.address_id = p.address_id LEFT JOIN communication c ON c.contact_id = p.contact_id
    WHERE p.patient_id = $1 AND p.hospital_id = $2`);
  const [visits, appointments, reports, consents, requests] = await Promise.all([
    q("SELECT visit_id, visit_date, visit_type, cheif_complaint FROM opd_visits WHERE patient_id = $1 AND hospital_id = $2 ORDER BY visit_date DESC"),
    q("SELECT appointment_id, appointment_date, status FROM appointments WHERE patient_id = $1 AND hospital_id = $2 ORDER BY appointment_date DESC"),
    q("SELECT r.report_id, r.reported_at FROM lab_test_reports r JOIN casesheets cs ON cs.casesheet_id = r.case_sheet_id WHERE cs.patient_id = $1 AND r.hospital_id = $2"),
    q("SELECT purpose, granted, notice_version, given_by, created_at FROM consent_records WHERE patient_id = $1 AND hospital_id = $2 ORDER BY created_at"),
    q("SELECT request_type, status, created_at FROM data_requests WHERE patient_id = $1 AND hospital_id = $2 ORDER BY created_at DESC"),
  ]);
  const { password, ...person } = profile[0] || {};
  res.setHeader("Content-Disposition", 'attachment; filename="my-health-data.json"');
  res.json({ exported_at: new Date().toISOString(), profile: person, opd_visits: visits, appointments, lab_reports: reports, consents, requests });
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
