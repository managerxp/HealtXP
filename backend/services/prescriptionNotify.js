// WhatsApp note that the doctor's prescription is ready, under Autopilot (job "prescription_ready").
// Needs an approved template in WHATSAPP_PRESCRIPTION_TEMPLATE: body variables first name and hospital, plus a "View prescription"
// button whose link ends in the hospital number (the web address lives in the template). The prescription itself is read in the patient portal.
// Waits 10 minutes after saving so the doctor can still correct it. prescription_id is text, so it is kept as the log key.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";
import { runAutopilotJob } from "./autopilot.js";

const job = "prescription_ready";

export const sendPrescriptionNotes = async (send = sendTemplateText, now = new Date()) => {
  const template = process.env.WHATSAPP_PRESCRIPTION_TEMPLATE || "healthxp_prescription_ready_v1";
  if (!template || !whatsappReady()) return;
  try {
    // only patients who said yes to WhatsApp at registration
    const { rows } = await pool.query(
      `SELECT rx.prescription_id AS key, rx.hospital_id, p.first_name, c.phone_number, h.hospital_name
         FROM prescriptions rx
         JOIN opd_visits v ON v.visit_id = rx.visit_id
         JOIN patients p ON p.patient_id = v.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = rx.hospital_id
        WHERE rx.created_at > NOW() - INTERVAL '24 hours' AND rx.created_at < NOW() - INTERVAL '10 minutes'
          AND NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $1 AND l.detail = rx.prescription_id AND l.action IN ('sent', 'skipped'))`,
      [job],
    );
    await runAutopilotJob(job, rows.map((r) => ({ ...r, entity: "prescription" })), async (r) => {
      try {
        await send({ to: r.phone_number, template, params: [r.first_name, r.hospital_name], buttons: [String(r.hospital_id)], hospitalId: r.hospital_id });
        return "sent";
      } catch (e) {
        console.error("Prescription WhatsApp not sent:", e.response?.data || e.message);
        return "failed";
      }
    }, now);
  } catch (e) {
    console.error("Prescription notes failed:", e.message);
  }
};
