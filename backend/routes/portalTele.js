// Patient side of video visits and refill requests. The patient comes from the token, never from the URL.
import express from "express";
import pool from "../config/database.js";
import { windowState, linkFor, validateRefill } from "../utils/teleconsult.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("PTELE:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const me = (req) => Number(req.user?.patientId ?? req.user?.id);
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });

// only a signed-in patient: a staff token would otherwise be read as a patient id
router.use(["/video-visits", "/refills"], (req, res, next) => (req.user?.role === "patient" ? next() : bad(res, "Patients only.", 403)));

router.get("/video-visits", wrap(async (req, res) => {
  const rows = (await pool.query(`SELECT v.visit_id, v.scheduled_at, v.status, v.reason, v.consent_at, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor
    FROM video_visits v LEFT JOIN employees e ON e.employee_id = v.doctor_id WHERE v.patient_id = $1 AND v.hospital_id = $2 ORDER BY v.scheduled_at DESC LIMIT 30`, [me(req), req.user.hospital_id])).rows;
  res.json({ success: true, visits: rows.map((r) => ({ ...r, window: r.status === "scheduled" ? windowState(r.scheduled_at) : "closed" })) });
}));
router.post("/video-visits/:id/join", wrap(async (req, res) => {
  if (req.body?.consent !== true) return bad(res, "Please tick the box to agree to a video consultation.");
  const v = (await pool.query("SELECT * FROM video_visits WHERE visit_id = $1 AND patient_id = $2 AND hospital_id = $3", [Number(req.params.id), me(req), req.user.hospital_id])).rows[0];
  if (!v) return bad(res, "Visit not found.", 404);
  if (v.status !== "scheduled") return bad(res, "This visit is " + v.status.replace("_", " ") + ".", 409);
  const w = windowState(v.scheduled_at);
  if (w !== "open") return bad(res, w === "not_yet" ? "The room opens 10 minutes before your visit." : "This visit time has passed.", 409);
  await pool.query("UPDATE video_visits SET consent_at = COALESCE(consent_at, NOW()), patient_joined_at = COALESCE(patient_joined_at, NOW()) WHERE visit_id = $1", [v.visit_id]);
  res.json({ success: true, link: linkFor(v.room) });
}));

router.get("/refills", wrap(async (req, res) => {
  const rows = (await pool.query("SELECT request_id, prescription_id, note, status, reason, created_at FROM refill_requests WHERE patient_id = $1 AND hospital_id = $2 ORDER BY created_at DESC LIMIT 50", [me(req), req.user.hospital_id])).rows;
  res.json({ success: true, requests: rows });
}));
router.post("/refills", wrap(async (req, res) => {
  const v = validateRefill(req.body); if (v.error) return bad(res, v.error);
  const h = req.user.hospital_id, own = (await pool.query("SELECT rx.prescription_id FROM prescriptions rx JOIN opd_visits ov ON ov.visit_id = rx.visit_id WHERE rx.prescription_id = $1 AND ov.patient_id = $2 AND rx.hospital_id = $3", [v.value.prescription_id, me(req), h])).rowCount;
  if (!own) return bad(res, "Prescription not found.", 404);
  if ((await pool.query("SELECT 1 FROM refill_requests WHERE prescription_id = $1 AND patient_id = $2 AND status = 'pending'", [v.value.prescription_id, me(req)])).rowCount) return bad(res, "You already asked for this refill. Please wait for the doctor.", 409);
  await pool.query("INSERT INTO refill_requests (hospital_id, patient_id, prescription_id, note) VALUES ($1,$2,$3,$4)", [h, me(req), v.value.prescription_id, v.value.note]);
  res.status(201).json({ success: true });
}));
export default router;
