// Waiting-room TV: public feed (token numbers only, no names) and the staff "call this token" control.
//   public: GET /api/public-waiting/:hospitalId          staff (login): GET /api/waiting-room/today   POST /api/waiting-room/call
import express from "express";
import pool from "../config/database.js";
import { sortQueue, estimateMinutes, validatePriority, validateSettings, validateCounter } from "../utils/queue.js";

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("WAITING ROOM:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const DOCTOR = "NULLIF(TRIM(CONCAT_WS(' ', e.first_name, e.last_name)), '')";
const FROM = `FROM opd_visits v
  LEFT JOIN preferred_departments pd ON pd.visit_id = v.visit_id AND pd.hospital_id = v.hospital_id
  LEFT JOIN employees e ON e.employee_id = pd.employee_id`;
// today's patients still waiting for the nurse or the doctor
const WAITING = "v.hospital_id = $1 AND DATE(v.visit_date) = CURRENT_DATE AND v.queue_stage IN ('nurse_queue','doctor_queue')";
const tokenOf = (r) => (r.queue_stage === "nurse_queue" ? r.nurse_queue_no : r.doctor_queue_no ?? r.nurse_queue_no);

const settingsOf = async (h) => { const s = (await pool.query("SELECT minutes, counters FROM queue_settings WHERE hospital_id = $1", [h])).rows[0]; return { minutes: s?.minutes ?? 10, counters: s?.counters ?? [] }; };
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const groupKey = (r) => (r.queue_stage === "nurse_queue" ? "nurse" : r.doctor || r.department || "doctor");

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
  const rows0 = (await pool.query(`SELECT v.queue_stage, v.nurse_queue_no, v.doctor_queue_no, v.called_at, v.queue_priority, v.called_counter, v.visit_id, ${DOCTOR} AS doctor, pd.department_name AS department ${FROM} WHERE ${WAITING}`, [h])).rows.map((r) => ({ ...r, token: tokenOf(r), priority: r.queue_priority, visitId: r.visit_id }));
  const cfg = await settingsOf(h), rows = sortQueue(rows0);
  const calling = rows.filter((r) => r.called_at && Date.now() - new Date(r.called_at) < 10 * 60000).sort((a, b) => new Date(b.called_at) - new Date(a.called_at)).slice(0, 4)
    .map((r) => ({ token: tokenOf(r), to: r.called_counter || (r.queue_stage === "nurse_queue" ? "Nurse" : r.doctor || "Doctor"), at: r.called_at }));
  const groups = new Map();
  for (const r of rows.filter((x) => !x.called_at || Date.now() - new Date(x.called_at) >= 10 * 60000)) {
    const key = r.queue_stage === "nurse_queue" ? "Nurse (vitals)" : r.doctor || r.department || "Doctor";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r.token);
  }
  res.json({ success: true, hospital: hosp.hospital_name, calling, waiting: [...groups].map(([name, tokens]) => ({ name, count: tokens.length, tokens: tokens.slice(0, 10), waitMinutes: estimateMinutes(tokens.length, cfg.minutes) })), updated: new Date().toISOString() });
}));

export const staffWaiting = express.Router();
staffWaiting.get("/today", wrap(async (req, res) => {
  const rows = (await pool.query(`SELECT v.visit_id, v.queue_stage, v.nurse_queue_no, v.doctor_queue_no, v.called_at, v.visit_date, v.queue_priority, v.priority_reason, v.called_counter, ${DOCTOR} AS doctor, pd.department_name AS department, pt.first_name, LEFT(COALESCE(pt.last_name,''),1) AS last_initial
    ${FROM} JOIN patients pt ON pt.patient_id = v.patient_id WHERE ${WAITING}`, [req.user?.hospital_id])).rows;
  const cfg = await settingsOf(req.user?.hospital_id), now = Date.now(), seen = new Map();
  const sorted = sortQueue(rows.map((r) => ({ ...r, token: tokenOf(r), priority: r.queue_priority, visitId: r.visit_id })));
  const data = sorted.map((r) => { const k = groupKey(r), ahead = seen.get(k) ?? 0; seen.set(k, ahead + (r.called_at ? 0 : 1));
    return { visitId: r.visit_id, token: r.token, stage: r.queue_stage, doctor: r.doctor, patient: `${r.first_name} ${r.last_initial}`.trim(), calledAt: r.called_at, counter: r.called_counter, priority: r.queue_priority ?? "normal", reason: r.priority_reason, waitedMinutes: Math.max(0, Math.round((now - new Date(r.visit_date)) / 60000)), estimateMinutes: r.called_at ? 0 : estimateMinutes(ahead, cfg.minutes) }; });
  res.json({ success: true, data, settings: cfg });
}));
staffWaiting.post("/call", wrap(async (req, res) => {
  const c = validateCounter(req.body?.counter, (await settingsOf(req.user?.hospital_id)).counters);
  if (c.error) return res.status(400).json({ success: false, message: c.error });
  const r = await pool.query(`UPDATE opd_visits v SET called_at = NOW(), called_counter = $3 WHERE v.visit_id = $2 AND v.hospital_id = $1 AND v.queue_stage IN ('nurse_queue','doctor_queue') AND DATE(v.visit_date) = CURRENT_DATE RETURNING v.visit_id`, [req.user?.hospital_id, String(req.body?.visitId || ""), c.value]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: "That patient is not waiting today." });
  res.json({ success: true });
}));
staffWaiting.post("/priority", wrap(async (req, res) => {
  if (!roles(req.user).some((r) => /^(admin|doctor|nurse|consultant|reception)/.test(r))) return res.status(403).json({ success: false, message: "Only staff can set priority." });
  const v = validatePriority(req.body); if (v.error) return res.status(400).json({ success: false, message: v.error });
  const r = await pool.query(`UPDATE opd_visits v SET queue_priority = $3, priority_reason = $4 WHERE v.visit_id = $2 AND v.hospital_id = $1 AND v.queue_stage IN ('nurse_queue','doctor_queue') AND DATE(v.visit_date) = CURRENT_DATE RETURNING v.visit_id`, [req.user?.hospital_id, String(req.body?.visitId || ""), v.value.priority, v.value.reason]);
  r.rowCount ? res.json({ success: true }) : res.status(404).json({ success: false, message: "That patient is not waiting today." });
}));
staffWaiting.get("/settings", wrap(async (req, res) => res.json({ success: true, data: await settingsOf(req.user?.hospital_id) })));
staffWaiting.put("/settings", wrap(async (req, res) => {
  if (!roles(req.user).includes("admin")) return res.status(403).json({ success: false, message: "Only an admin can change these." });
  const v = validateSettings(req.body); if (v.error) return res.status(400).json({ success: false, message: v.error });
  await pool.query("INSERT INTO queue_settings (hospital_id, minutes, counters) VALUES ($1,$2,$3) ON CONFLICT (hospital_id) DO UPDATE SET minutes = $2, counters = $3, updated_at = NOW()", [req.user.hospital_id, v.value.minutes, JSON.stringify(v.value.counters)]);
  res.json({ success: true });
}));
