// Staff side of the DPDP features. Everything under /admin needs a hospital admin (see middleware/authz.js).
import express from "express";
import pool from "../config/database.js";
import { NOTICE_VERSION, PURPOSES, patientExport } from "../services/privacy.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);

// record that a patient (or their guardian) agreed to, or refused, a purpose
router.post("/consents", safe(async (req, res) => {
  const { patient_id, purpose, granted = true, given_by = "staff", given_by_name, channel = "front_desk" } = req.body;
  if (!patient_id || !PURPOSES.includes(purpose)) return res.status(400).json({ success: false, message: "patient_id and a valid purpose are required" });
  const { rows } = await pool.query(
    `INSERT INTO consent_records (hospital_id, patient_id, purpose, granted, notice_version, given_by, given_by_name, channel)
     SELECT hospital_id, patient_id, $2, $3, $4, $5, $6, $7 FROM patients WHERE patient_id = $1 RETURNING *`,
    [patient_id, purpose, granted === true || granted === "true", NOTICE_VERSION, given_by, given_by_name || null, channel],
  );
  if (!rows[0]) return res.status(404).json({ success: false, message: "Patient not found" });
  res.status(201).json({ success: true, consent: rows[0] });
}));

router.get("/consents/:patientId", safe(async (req, res) => {
  const { rows } = await pool.query("SELECT * FROM consent_records WHERE patient_id = $1 ORDER BY created_at DESC", [parseInt(req.params.patientId) || 0]);
  res.json({ success: true, consents: rows });
}));

router.get("/admin/requests", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.*, CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.umr_no
       FROM data_requests r JOIN patients p ON p.patient_id = r.patient_id
      ORDER BY (r.status = 'open') DESC, r.created_at DESC LIMIT 200`,
  );
  res.json({ success: true, requests: rows });
}));

router.put("/admin/requests/:id", safe(async (req, res) => {
  const { status, note } = req.body;
  if (!["open", "in_progress", "done", "rejected"].includes(status)) return res.status(400).json({ success: false, message: "status must be open, in_progress, done or rejected" });
  const closing = status === "done" || status === "rejected";
  const { rows } = await pool.query(
    `UPDATE data_requests SET status = $1, resolution_note = $2, resolved_by = $3, resolved_at = CASE WHEN $4 THEN NOW() ELSE NULL END, updated_at = NOW()
      WHERE request_id = $5 RETURNING *`,
    [status, note || null, req.user.id ?? null, closing, parseInt(req.params.id) || 0],
  );
  if (!rows[0]) return res.status(404).json({ success: false, message: "Request not found" });
  res.json({ success: true, request: rows[0] });
}));

// who opened what: filter by patient, by staff member or key (actor_id), by dates; ?format=csv downloads it for a breach review or an audit
const csvCell = (v) => { const t = v instanceof Date ? v.toISOString() : String(v ?? ""); return /^[=+\-@]/.test(t) || /[",\n]/.test(t) ? `"${(/^[=+\-@]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"` : t; };
router.get("/admin/access-log", safe(async (req, res) => {
  const csv = req.query.format === "csv", limit = Math.min(parseInt(req.query.limit) || (csv ? 5000 : 100), csv ? 5000 : 500);
  const patient = req.query.patient_id ? String(parseInt(req.query.patient_id) || 0) : null;
  const actor = req.query.actor_id ? parseInt(req.query.actor_id) || 0 : null;
  const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? v : null);
  const { rows } = await pool.query(
    `SELECT l.log_id, l.created_at, l.actor_id, l.actor_role, l.action, l.path, l.entity, l.entity_id, l.status, l.ip,
            CONCAT(e.first_name, ' ', e.last_name) AS actor_name
       FROM privacy_audit_log l LEFT JOIN employees e ON e.employee_id = l.actor_id AND l.actor_role NOT IN ('patient') AND l.actor_role NOT LIKE 'fhir:%'
      WHERE ($1::text IS NULL OR l.entity_id = $1) AND ($2::int IS NULL OR (l.actor_id = $2 AND l.actor_role NOT LIKE 'fhir:%'))
        AND ($3::date IS NULL OR l.created_at >= $3::date) AND ($4::date IS NULL OR l.created_at < $4::date + 1)
      ORDER BY l.created_at DESC LIMIT $5`,
    [patient, actor, day(req.query.from), day(req.query.to), limit],
  );
  if (!csv) return res.json({ success: true, log: rows });
  const cols = ["created_at", "actor_name", "actor_role", "actor_id", "action", "path", "entity", "entity_id", "status", "ip"];
  res.type("text/csv").setHeader("Content-Disposition", 'attachment; filename="access-log.csv"');
  res.send([cols.join(","), ...rows.map((r) => cols.map((c) => csvCell(r[c])).join(","))].join("\r\n"));
}));

// a patient's data as one file, for an admin answering an access request (the patient has the same file from the portal)
router.get("/admin/patients/:id/export", safe(async (req, res) => {
  const data = await patientExport(parseInt(req.params.id) || 0, req.user.hospital_id);
  if (!data) return res.status(404).json({ success: false, message: "Patient not found" });
  res.setHeader("Content-Disposition", `attachment; filename="patient-${parseInt(req.params.id)}-data.json"`);
  res.json(data);
}));

export default router;
