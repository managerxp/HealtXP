// Video visits (Jitsi link per visit) and refill requests: staff side. Patient side is routes/portalTele.js.
import express from "express";
import pool from "../config/database.js";
import { validateVisit, newRoom, linkFor, windowState, validateDecision, STATUS } from "../utils/teleconsult.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("TELE:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|receptionist|front|consultant|manager)/.test(r)) ? next() : bad(res, "Only clinic staff can open video visits.", 403)));
const isDoctor = (u) => roles(u).some((r) => /^(doctor|consultant)/.test(r));

const LIST = `SELECT v.visit_id, v.patient_id, v.doctor_id, v.scheduled_at, v.status, v.reason, v.consent_at, v.patient_joined_at, v.doctor_joined_at, v.room,
  TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient, p.umr_no, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor
  FROM video_visits v JOIN patients p ON p.patient_id = v.patient_id LEFT JOIN employees e ON e.employee_id = v.doctor_id`;
const shape = (r) => { const { room, ...x } = r; return { ...x, window: r.status === "scheduled" ? windowState(r.scheduled_at) : "closed" }; };

router.get("/doctors", wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT employee_id, TRIM(CONCAT_WS(' ', first_name, last_name)) AS name FROM employees WHERE hospital_id = $1 AND is_active IS NOT FALSE AND role ~* 'doctor|consultant' ORDER BY first_name", [req.user.hospital_id])).rows })));
router.post("/", wrap(async (req, res) => {
  const v = validateVisit(req.body); if (v.error) return bad(res, v.error);
  const h = req.user.hospital_id, x = v.value;
  const ok = (await pool.query("SELECT (SELECT COUNT(*) FROM patients WHERE patient_id = $1)::int AS p, (SELECT COUNT(*) FROM employees WHERE employee_id = $2)::int AS d", [x.patient_id, x.doctor_id])).rows[0];
  if (!ok.p || !ok.d) return bad(res, "Patient or doctor not found.", 404);
  const r = await pool.query("INSERT INTO video_visits (hospital_id, patient_id, doctor_id, scheduled_at, reason, room, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING visit_id",
    [h, x.patient_id, x.doctor_id, x.scheduled_at, x.reason, newRoom(h), req.user.id ?? null]);
  res.status(201).json({ success: true, data: { visit_id: r.rows[0].visit_id } });
}));
router.get("/", wrap(async (req, res) => {
  const mine = isDoctor(req.user) && req.query.all !== "1";
  const rows = (await pool.query(`${LIST} WHERE v.hospital_id = $1 AND ($2::int IS NULL OR v.doctor_id = $2) AND (v.status = 'scheduled' OR v.scheduled_at > NOW() - INTERVAL '7 days') ORDER BY v.scheduled_at DESC LIMIT 300`, [req.user.hospital_id, mine ? req.user.id : null])).rows;
  res.json({ success: true, data: rows.map(shape) });
}));
// doctor joins: returns the link, any time from 10 minutes before
router.post("/:id/join", wrap(async (req, res) => {
  const v = (await pool.query("SELECT * FROM video_visits WHERE visit_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!v) return bad(res, "Visit not found.", 404);
  if (v.status !== "scheduled") return bad(res, "This visit is " + v.status.replace("_", " ") + ".", 409);
  if (windowState(v.scheduled_at) === "not_yet") return bad(res, "The room opens 10 minutes before the visit.", 409);
  await pool.query("UPDATE video_visits SET doctor_joined_at = COALESCE(doctor_joined_at, NOW()) WHERE visit_id = $1", [v.visit_id]);
  res.json({ success: true, link: linkFor(v.room) });
}));
router.put("/:id/status", wrap(async (req, res) => {
  const s = req.body?.status; if (!STATUS.includes(s) || s === "scheduled") return bad(res, "Choose completed, no_show or cancelled.");
  const r = await pool.query("UPDATE video_visits SET status = $3, updated_at = NOW() WHERE visit_id = $1 AND hospital_id = $2 AND status = 'scheduled' RETURNING visit_id", [Number(req.params.id), req.user.hospital_id, s]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Visit not found or already closed.", 404);
}));

// refill requests
router.get("/refills/list", wrap(async (req, res) => {
  const rows = (await pool.query(`SELECT r.request_id, r.prescription_id, r.note, r.status, r.reason, r.created_at, r.decided_at, TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient, p.umr_no, rx.medicine, rx.prescription_date
    FROM refill_requests r JOIN patients p ON p.patient_id = r.patient_id LEFT JOIN prescriptions rx ON rx.prescription_id = r.prescription_id
    WHERE r.hospital_id = $1 AND ($2::text = 'all' OR r.status = 'pending') ORDER BY r.created_at DESC LIMIT 300`, [req.user.hospital_id, req.query.status === "all" ? "all" : "pending"])).rows;
  res.json({ success: true, data: rows });
}));
router.post("/refills/:id/decide", wrap(async (req, res) => {
  if (!isDoctor(req.user) && !roles(req.user).includes("admin")) return bad(res, "Only a doctor can decide a refill.", 403);
  const d = validateDecision(req.body); if (d.error) return bad(res, d.error);
  const h = req.user.hospital_id, r = (await pool.query("SELECT * FROM refill_requests WHERE request_id = $1 AND hospital_id = $2", [Number(req.params.id), h])).rows[0];
  if (!r) return bad(res, "Request not found.", 404);
  if (r.status !== "pending") return bad(res, "Already " + r.status + ".", 409);
  let newId = null;
  if (d.value.status === "approved") {
    const o = (await pool.query("SELECT * FROM prescriptions WHERE prescription_id = $1 AND hospital_id = $2", [r.prescription_id, h])).rows[0];
    if (!o) return bad(res, "The original prescription is missing.", 404);
    newId = `RF-${h}-${Date.now()}`;
    await pool.query(`INSERT INTO prescriptions (prescription_id, hospital_id, visit_id, prescribed_by, umr_no, medicine, instructions) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [newId, h, o.visit_id, req.user.id, o.umr_no, JSON.stringify(o.medicine), `Refill of ${o.prescription_id}. ${o.instructions ?? ""}`.trim()]);
  }
  await pool.query("UPDATE refill_requests SET status = $2, reason = $3, new_prescription_id = $4, decided_by = $5, decided_at = NOW(), updated_at = NOW() WHERE request_id = $1", [r.request_id, d.value.status, d.value.reason, newId, req.user.id ?? null]);
  res.json({ success: true, new_prescription_id: newId });
}));
export default router;
