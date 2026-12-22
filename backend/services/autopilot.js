// Autopilot rules shared by every automatic job. A job runs for a hospital only when both the master switch ("all")
// and its own switch are on. mode "preview" records what it would do and sends nothing. Quiet hours hold messages back.
import pool from "../config/database.js";

export const JOBS = ["appointment_reminder", "appointment_reminder_1h", "followup_reminder", "prescription_ready", "bill_receipt", "missed_appointment", "discharge_ready", "refill_reminder", "medicine_reminder", "medicine_reply"];

export const autopilotRule = async (hospitalId, job) => {
  const { rows } = await pool.query(
    "SELECT job, enabled, mode, quiet_from::text AS quiet_from, quiet_to::text AS quiet_to FROM autopilot_settings WHERE hospital_id = $1 AND job IN ('all', $2)",
    [hospitalId, job],
  );
  const all = rows.find((r) => r.job === "all");
  const mine = rows.find((r) => r.job === job);
  if (!all?.enabled || !mine?.enabled) return null;
  return { live: mine.mode === "live" && all.mode === "live", quietFrom: mine.quiet_from, quietTo: mine.quiet_to };
};

// from === to means no quiet hours; the window may cross midnight
export const inQuietHours = (hhmm, from, to) => {
  const [t, f, e] = [hhmm, from, to].map((x) => x.slice(0, 5));
  if (f === e) return false;
  return f < e ? t >= f && t < e : t >= f || t < e;
};

export const logAction = (hospitalId, job, entity, entityId, action, detail = null) =>
  pool.query("INSERT INTO automation_log (hospital_id, job, entity, entity_id, action, detail) VALUES ($1,$2,$3,$4,$5,$6)", [hospitalId, job, entity, entityId, action, detail]);

// Runs one job over its candidate rows ({ hospital_id, id, entity }; key = text id kept in the log when the record has no number) under each hospital's Autopilot rules.
// act(row) does the work and answers "sent", "skipped" or "failed"; preview only notes what would happen, once per record.
export const runAutopilotJob = async (job, rows, act, now = new Date()) => {
  for (const row of rows) {
    const rule = await autopilotRule(row.hospital_id, job);
    if (!rule || inQuietHours(now.toTimeString().slice(0, 5), rule.quietFrom, rule.quietTo)) continue;
    if (!rule.live) {
      const seen = await pool.query("SELECT 1 FROM automation_log WHERE job = $1 AND action = 'would_send' AND (entity_id = $2 OR ($3::text IS NOT NULL AND detail = $3)) LIMIT 1", [job, row.id ?? null, row.key ?? null]);
      if (!seen.rowCount) await logAction(row.hospital_id, job, row.entity, row.id ?? null, "would_send", row.key ?? null);
      continue;
    }
    await logAction(row.hospital_id, job, row.entity, row.id ?? null, await act(row), row.key ?? null);
  }
};
