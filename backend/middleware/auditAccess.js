// Records who opened or changed patient records (DPDP: needed to scope a breach and answer "who saw my data").
// Logs after the response, never blocks it, and stores only the path, never the body.
import pool from "../config/database.js";

const WATCHED = /^\/(patients|portal|casesheets|investigations|lab-reports|patient-intake|prescriptions|admissions|opd-visits|patient-encounters|emr-documents|opd-vitals|privacy)(\/|$)/i;
const ENTITY = /^\/(?:patients(?:\/profile)?|casesheets|admissions|prescriptions)\/(\d+)/i;

export function auditAccess(req, res, next) {
  if (!req.user || !WATCHED.test(req.path)) return next();
  // read these now: once the response ends, Express has restored the full URL
  const first = req.path.split("/")[1].toLowerCase();
  const patientId = req.path.match(ENTITY)?.[1] ?? (req.user.role === "patient" ? String(req.user.patientId ?? req.user.id) : null);
  // lists (GET without a record id) are skipped to keep the log readable; opening one record and every change is kept
  if (req.method === "GET" && req.user.role !== "patient" && !/\/\d+(\/|$)/.test(req.path)) return next();
  const url = req.originalUrl.split("?")[0].slice(0, 300);
  res.on("finish", () => {
    if (res.statusCode >= 500) return;
    pool.query(
      `INSERT INTO privacy_audit_log (hospital_id, actor_id, actor_role, action, path, entity, entity_id, status, ip)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [req.user.hospital_id ?? null, req.user.id ?? null, req.user.role ?? null, req.method, url,
       first, patientId, res.statusCode, req.ip],
    ).catch((error) => console.error("audit log failed:", error.message));
  });
  next();
}
