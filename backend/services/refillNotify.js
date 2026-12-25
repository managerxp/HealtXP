// WhatsApp refill reminder, under Autopilot (job "refill_reminder"). No new column: the end of a course is the prescription date
// plus the longest "no_of_days" among its medicines. Only long courses (15+ days, i.e. regular medicines) are reminded, once the
// end is within 3 days, and only if the patient has no newer prescription (so a refill already done is not chased).
// Needs an approved template in WHATSAPP_REFILL_TEMPLATE; variables in order: first name, hospital, date the medicine runs out.
// automation_log is the memory (entity = patient): one reminder per patient per 30 days.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";
import { runAutopilotJob } from "./autopilot.js";

const job = "refill_reminder";

export const sendRefillReminders = async (send = sendTemplateText, now = new Date()) => {
  const template = process.env.WHATSAPP_REFILL_TEMPLATE || "healthxp_refill_reminder_v2";
  if (!template || !whatsappReady()) return;
  try {
    // only patients who said yes to WhatsApp at registration
    const { rows } = await pool.query(
      `SELECT p.patient_id AS id, p.hospital_id, p.first_name, c.phone_number, h.hospital_name, x.ends
         FROM (SELECT pr.hospital_id, pr.umr_no, pr.prescription_date,
                      pr.prescription_date::date + (SELECT MAX(CASE WHEN COALESCE(m->>'no_of_days', m->>'duration') ~ '^\\d{1,3}$' THEN COALESCE(m->>'no_of_days', m->>'duration')::int END)
                                                      FROM jsonb_array_elements(CASE WHEN jsonb_typeof(pr.medicine) = 'array' THEN pr.medicine ELSE '[]'::jsonb END) m) AS ends
                 FROM prescriptions pr) x
         JOIN patients p ON p.hospital_id = x.hospital_id AND p.umr_no = x.umr_no
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = p.hospital_id
        WHERE x.ends - x.prescription_date::date >= 15
          AND x.ends BETWEEN CURRENT_DATE AND CURRENT_DATE + 3
          AND NOT EXISTS (SELECT 1 FROM prescriptions n WHERE n.hospital_id = x.hospital_id AND n.umr_no = x.umr_no AND n.prescription_date > x.prescription_date)
          AND NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $1 AND l.entity_id = p.patient_id AND l.action IN ('sent', 'skipped') AND l.created_at > NOW() - INTERVAL '30 days')`,
      [job],
    );
    await runAutopilotJob(job, rows.map((r) => ({ ...r, entity: "patient" })), async (r) => {
      try {
        const date = new Date(r.ends).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        await send({ to: r.phone_number, template, params: [r.first_name, r.hospital_name, date], hospitalId: r.hospital_id });
        return "sent";
      } catch (e) {
        console.error("Refill reminder WhatsApp not sent:", e.response?.data || e.message);
        return "failed";
      }
    }, now);
  } catch (e) {
    console.error("Refill reminders failed:", e.message);
  }
};
