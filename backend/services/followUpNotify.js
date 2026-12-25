// WhatsApp reminder the day before the follow-up date a doctor set: at discharge, or "come back on" on an OPD prescription. Runs under Autopilot (job "followup_reminder").
// Needs an approved template in WHATSAPP_FOLLOWUP_TEMPLATE; variables in order: patient first name, hospital name, follow-up date.
// automation_log is the memory: a follow-up already logged as sent or skipped is not messaged again.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";
import { runAutopilotJob } from "./autopilot.js";

const job = "followup_reminder";

export const sendFollowUpReminders = async (send = sendTemplateText, now = new Date()) => {
  const template = process.env.WHATSAPP_FOLLOWUP_TEMPLATE || "healthxp_followup_reminder_v2";
  if (!template || !whatsappReady()) return;
  try {
    // only patients who said yes to WhatsApp at registration
    const { rows } = await pool.query(
      `SELECT d.summary_id AS id, d.hospital_id, d.follow_up_date, p.first_name, c.phone_number, h.hospital_name
         FROM discharge_summaries d
         JOIN patients p ON p.patient_id = d.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = d.hospital_id
        WHERE d.follow_up_required AND d.follow_up_date = CURRENT_DATE + 1
          AND NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $1 AND l.entity_id = d.summary_id AND l.action IN ('sent', 'skipped'))`,
      [job],
    );
    // clinic and OPD visits: the date on the prescription; prescription_id is text, so it is the log key
    const opd = await pool.query(
      `SELECT rx.prescription_id AS key, rx.hospital_id, rx.follow_up_date, p.first_name, c.phone_number, h.hospital_name
         FROM prescriptions rx
         JOIN opd_visits v ON v.visit_id = rx.visit_id
         JOIN patients p ON p.patient_id = v.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = rx.hospital_id
        WHERE rx.follow_up_date = CURRENT_DATE + 1
          AND NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $1 AND l.detail = rx.prescription_id AND l.action IN ('sent', 'skipped'))`,
      [job],
    );
    const due = [...rows.map((r) => ({ ...r, entity: "discharge_summary" })), ...opd.rows.map((r) => ({ ...r, entity: "prescription" }))];
    await runAutopilotJob(job, due, async (r) => {
      try {
        const date = new Date(r.follow_up_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        await send({ to: r.phone_number, template, params: [r.first_name, r.hospital_name, date], hospitalId: r.hospital_id });
        return "sent";
      } catch (e) {
        console.error("Follow-up WhatsApp not sent:", e.response?.data || e.message);
        return "failed";
      }
    }, now);
  } catch (e) {
    console.error("Follow-up reminders failed:", e.message);
  }
};
