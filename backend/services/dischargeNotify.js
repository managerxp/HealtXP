// WhatsApp note that a discharge summary is ready, under Autopilot (job "discharge_ready"). Looks at summaries saved in the last 24 hours.
// Needs an approved template in WHATSAPP_DISCHARGE_TEMPLATE (healthxp_discharge_ready_v2): body variables first name and hospital,
// plus a "View summary" button whose link ends in the hospital number, so the web address itself lives in the template.
// automation_log is the sent-once memory: editing a summary later does not send again.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";
import { runAutopilotJob } from "./autopilot.js";

const job = "discharge_ready";

export const sendDischargeNotes = async (send = sendTemplateText, now = new Date()) => {
  const template = process.env.WHATSAPP_DISCHARGE_TEMPLATE || "healthxp_discharge_ready_v3";
  if (!template || !whatsappReady()) return;
  try {
    // only patients who said yes to WhatsApp at registration
    const { rows } = await pool.query(
      `SELECT d.summary_id AS id, d.hospital_id, p.first_name, c.phone_number, h.hospital_name
         FROM discharge_summaries d
         JOIN patients p ON p.patient_id = d.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = d.hospital_id
        WHERE d.created_at > NOW() - INTERVAL '24 hours'
          AND NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $1 AND l.entity_id = d.summary_id AND l.action IN ('sent', 'skipped'))`,
      [job],
    );
    await runAutopilotJob(job, rows.map((r) => ({ ...r, entity: "discharge_summary" })), async (r) => {
      try {
        await send({ to: r.phone_number, template, params: [r.first_name, r.hospital_name], buttons: [String(r.hospital_id)], hospitalId: r.hospital_id });
        return "sent";
      } catch (e) {
        console.error("Discharge WhatsApp not sent:", e.response?.data || e.message);
        return "failed";
      }
    }, now);
  } catch (e) {
    console.error("Discharge notes failed:", e.message);
  }
};
