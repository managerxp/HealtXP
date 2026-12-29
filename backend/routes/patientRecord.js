// One patient's history, the same at every desk: visits, prescriptions, lab work and bills, plus the doctor's voice note.
// Doctor and nurse notes and case sheets are not in it.
import express from "express";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import multer from "multer";
import pool from "../config/database.js";
import { groupsOf, may } from "../utils/clinicalAccess.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);

// front desk and billing may read it too: the hospital wants past visits answered at reception
const DESK = /recep|front|desk|billing|cashier|account|regist/;
const atDesk = (user) => DESK.test(String(user?.role ?? "").toLowerCase());
const mayRead = (user) => groupsOf(user?.role).length > 0 || atDesk(user);

const EXT = { "audio/webm": ".webm", "audio/ogg": ".ogg", "audio/mp4": ".m4a", "audio/mpeg": ".mp3" };
const voiceDir = () => path.join(process.cwd(), "uploads", "voice");
const audio = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => { fs.mkdirSync(voiceDir(), { recursive: true }); cb(null, voiceDir()); },
    filename: (req, file, cb) => cb(null, randomUUID() + EXT[file.mimetype.split(";")[0]]),
  }),
  fileFilter: (req, file, cb) => cb(null, !!EXT[file.mimetype.split(";")[0]]),
  limits: { fileSize: 5 * 1024 * 1024 }, // about five minutes of speech
});

export const sendVoice = (res, stored) => {
  const file = stored && path.join(voiceDir(), path.basename(stored));
  if (!file || !fs.existsSync(file)) return res.status(404).json({ success: false, message: "No voice note" });
  res.type(Object.keys(EXT).find((t) => EXT[t] === path.extname(file)) || "audio/webm").sendFile(file);
};

router.use((req, res, next) => (mayRead(req.user) ? next() : res.status(403).json({ success: false, message: "Your role does not include patient records" })));

router.get("/:patientId", safe(async (req, res) => {
  const id = parseInt(req.params.patientId) || 0;
  const h = req.user.hospital_id || parseInt(req.query.hospital_id) || 0;
  const patient = (await pool.query(
    `SELECT p.patient_id, TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS name, p.umr_no, p.gender, p.age, p.blood_group, p.allergies
       FROM patients p WHERE p.patient_id = $1 AND p.hospital_id = $2`, [id, h])).rows[0];
  if (!patient) return res.status(404).json({ success: false, message: "Patient not found" });

  const q = async (sql) => (await pool.query(sql, [id, h])).rows;
  const [visits, prescriptions, tests, reports, bills] = await Promise.all([
    q(`SELECT visit_id, visit_date, visit_type, cheif_complaint AS complaint, diagnosis FROM opd_visits
        WHERE patient_id = $1 AND hospital_id = $2 ORDER BY visit_date DESC, visit_id DESC LIMIT 30`),
    q(`SELECT rx.prescription_id, rx.visit_id, rx.prescription_date, rx.medicine, rx.investigations, rx.instructions, rx.follow_up_date,
              (rx.voice_url IS NOT NULL) AS has_voice, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor
         FROM prescriptions rx JOIN opd_visits v ON v.visit_id = rx.visit_id
         LEFT JOIN employees e ON e.employee_id = rx.prescribed_by
        WHERE v.patient_id = $1 AND rx.hospital_id = $2 ORDER BY rx.prescription_date DESC, rx.prescription_id DESC LIMIT 30`),
    q(`SELECT o.order_id, o.visit_id, o.test_name, o.status, o.created_at, COALESCE(b.is_paid, TRUE) AS paid
         FROM investigation_orders o LEFT JOIN billing_invoice b ON b.id::text = o.invoice_id
        WHERE o.patient_id = $1 AND o.hospital_id = $2 ORDER BY o.created_at DESC LIMIT 50`),
    q(`SELECT r.report_id, r.reported_at, COALESCE(o.test_name, o.test_type, 'Lab report') AS test_name, r.report_file_url
         FROM lab_test_reports r
         LEFT JOIN investigation_orders o ON o.order_id = r.order_id
         LEFT JOIN casesheets cs ON cs.casesheet_id = r.case_sheet_id
        WHERE COALESCE(o.patient_id, cs.patient_id) = $1 AND r.hospital_id = $2 ORDER BY r.reported_at DESC LIMIT 30`),
    q(`SELECT b.id AS invoice_id, b.invoice_number, b.invoice_date, b.visits_id AS visit_id, COALESCE(b.final_amount, b.total_amount)::float AS amount, b.is_paid,
              (SELECT string_agg(i.service_name, ', ' ORDER BY i.id) FROM billing_invoice_items i WHERE i.invoice_id = b.id) AS items
         FROM billing_invoice b WHERE b.patient_id = $1 AND b.hospital_id = $2 ORDER BY b.invoice_date DESC, b.id DESC LIMIT 30`),
  ]);
  // the diagnosis stays with the people who treat, test or dispense
  if (!may(req.user, "lab", "pharmacy")) visits.forEach((v) => delete v.diagnosis);
  res.json({ success: true, patient, visits, prescriptions, tests, reports, bills, can_take_payment: atDesk(req.user) || groupsOf(req.user.role).includes("admin") });
}));

const ownRx = async (req) => (await pool.query(
  "SELECT voice_url FROM prescriptions WHERE prescription_id = $1 AND hospital_id = $2",
  [req.params.id, req.user.hospital_id])).rows[0];

router.get("/voice/:id", safe(async (req, res) => sendVoice(res, (await ownRx(req))?.voice_url)));

// only the people who treat record one
router.post("/voice/:id", (req, res, next) => (may(req.user) ? next() : res.status(403).json({ success: false, message: "Only a doctor or nurse can record a voice note" })),
  audio.single("audio"), safe(async (req, res) => {
    if (!req.file) return res.status(400).json({ success: false, message: "Send a voice recording" });
    if (!(await ownRx(req))) { fs.rmSync(req.file.path, { force: true }); return res.status(404).json({ success: false, message: "Prescription not found" }); }
    await pool.query("UPDATE prescriptions SET voice_url = $1 WHERE prescription_id = $2 AND hospital_id = $3",
      [`uploads/voice/${req.file.filename}`, req.params.id, req.user.hospital_id]);
    res.json({ success: true });
  }));

export default router;
