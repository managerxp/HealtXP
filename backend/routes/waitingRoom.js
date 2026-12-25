// Waiting-room TV: public feed (token numbers only, no names) and the staff "call this token" control.
//   public: GET /api/public-waiting/:hospitalId          staff (login): GET /api/waiting-room/today   POST /api/waiting-room/call
import express from "express";
import pool from "../config/database.js";

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("WAITING ROOM:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const DOCTOR = "NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), '')";
const FROM = `FROM opd_visits v
  LEFT JOIN preferred_departments pd ON pd.visit_id = v.visit_id AND pd.hospital_id = v.hospital_id
  LEFT JOIN employees e ON e.employee_id = pd.employee_id`;
// today's patients still waiting for the nurse or the doctor
const WAITING = "v.hospital_id = $1 AND DATE(v.visit_date) = CURRENT_DATE AND v.queue_stage IN ('nurse_queue','doctor_queue')";
const tokenOf = (r) => (r.queue_stage === "nurse_queue" ? r.nurse_queue_no : r.doctor_queue_no ?? r.nurse_queue_no);

// ponytail: in-memory limit per address, 60 a minute (a TV asks every 5 seconds); shared store if run as several copies
const hits = new Map();
const limited = (ip) => { const now = Date.now(), r = (hits.get(ip) ?? []).filter((t) => now - t < 60000); r.push(now); hits.set(ip, r); if (hits.size > 5000) hits.clear(); return r.length > 60; };

export const publicWaiting = express.Router();
publicWaiting.get("/:hospitalId", wrap(async (req, res) => {
  if (limited(req.ip)) return res.status(429).json({ success: false, message: "Too many requests." });
  const h = Number(req.params.hospitalId);
  if (!h) return res.status(404).json({ success: false });
  const hosp = (await pool.query("SELECT hospital_name FROM hospital_info WHERE hospital_id=$1", [h])).rows[0];
  if (!hosp) return res.status(404).json({ success: false, message: "Hospital not found" });
  const rows = (await pool.query(`SELECT v.queue_stage, v.nurse_queue_no, v.doctor_queue_no, v.called_at, ${DOCTOR} AS doctor, pd.department_name AS department ${FROM} WHERE ${WAITING} ORDER BY v.called_at IS NULL, COALESCE(v.doctor_queue_no, v.nurse_queue_no), v.visit_id`, [h])).rows;
  const calling = rows.filter((r) => r.called_at && Date.now() - new Date(r.called_at) < 10 * 60000).sort((a, b) => new Date(b.called_at) - new Date(a.called_at)).slice(0, 4)
    .map((r) => ({ token: tokenOf(r), to: r.queue_stage === "nurse_queue" ? "Nurse" : r.doctor || "Doctor", at: r.called_at }));
  const groups = new Map();
  for (const r of rows.filter((x) => !x.called_at || Date.now() - new Date(x.called_at) >= 10 * 60000)) {
    const key = r.queue_stage === "nurse_queue" ? "Nurse (vitals)" : r.doctor || r.department || "Doctor";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(tokenOf(r));
  }
  res.json({ success: true, hospital: hosp.hospital_name, calling, waiting: [...groups].map(([name, tokens]) => ({ name, count: tokens.length, tokens: tokens.slice(0, 10) })), updated: new Date().toISOString() });
}));

export const staffWaiting = express.Router();
staffWaiting.get("/today", wrap(async (req, res) => {
  const rows = (await pool.query(`SELECT v.visit_id, v.queue_stage, v.nurse_queue_no, v.doctor_queue_no, v.called_at, ${DOCTOR} AS doctor, pt.first_name, LEFT(COALESCE(pt.last_name,''),1) AS last_initial
    ${FROM} JOIN patients pt ON pt.patient_id = v.patient_id WHERE ${WAITING} ORDER BY COALESCE(v.doctor_queue_no, v.nurse_queue_no), v.visit_id`, [req.user?.hospital_id])).rows;
  res.json({ success: true, data: rows.map((r) => ({ visitId: r.visit_id, token: tokenOf(r), stage: r.queue_stage, doctor: r.doctor, patient: `${r.first_name} ${r.last_initial}`.trim(), calledAt: r.called_at })) });
}));
staffWaiting.post("/call", wrap(async (req, res) => {
  const r = await pool.query(`UPDATE opd_visits v SET called_at = NOW() WHERE v.visit_id = $2 AND v.hospital_id = $1 AND v.queue_stage IN ('nurse_queue','doctor_queue') AND DATE(v.visit_date) = CURRENT_DATE RETURNING v.visit_id`, [req.user?.hospital_id, String(req.body?.visitId || "")]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: "That patient is not waiting today." });
  res.json({ success: true });
}));
