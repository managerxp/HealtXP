// WhatsApp note to a patient who did not come to a booked appointment, under Autopilot (job "missed_appointment").
// Needs an approved template in WHATSAPP_MISSED_APPT_TEMPLATE; variables in order: patient first name, hospital name, appointment date.
// Missed = still "scheduled" three hours after the slot started, within the last two days, and the patient has no OPD visit that day
// (so someone who came as a walk-in is never told we missed them). automation_log is the sent-once memory.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";
import { runAutopilotJob } from "./autopilot.js";

const job = "missed_appointment";

export const sendMissedAppointmentNotes = async (send = sendTemplateText, now = new Date()) => {
  const template = process.env.WHATSAPP_MISSED_APPT_TEMPLATE || "healthxp_missed_appointment_v2";
  if (!template || !whatsappReady()) return;
  try {
    // only patients who said yes to WhatsApp at registration
    const { rows } = await pool.query(
      `SELECT a.appointment_id AS id, a.hospital_id, a.appointment_date, p.first_name, c.phone_number, h.hospital_name
         FROM appointments a
         JOIN doctor_slots s ON s.slot_id = a.slot_id
         JOIN patients p ON p.patient_id = a.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = a.hospital_id
        WHERE a.status = 'scheduled'
          AND (a.appointment_date + s.slot_start_time) < NOW() - INTERVAL '3 hours'
          AND (a.appointment_date + s.slot_start_time) > NOW() - INTERVAL '48 hours'
          AND NOT EXISTS (SELECT 1 FROM opd_visits v WHERE v.patient_id = a.patient_id AND v.visit_date::date = a.appointment_date)
          AND NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $1 AND l.entity_id = a.appointment_id AND l.action IN ('sent', 'skipped'))`,
      [job],
    );
    await runAutopilotJob(job, rows.map((r) => ({ ...r, entity: "appointment" })), async (r) => {
      try {
        const date = new Date(r.appointment_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
        await send({ to: r.phone_number, template, params: [r.first_name, r.hospital_name, date], hospitalId: r.hospital_id });
        return "sent";
      } catch (e) {
        console.error("Missed appointment WhatsApp not sent:", e.response?.data || e.message);
        return "failed";
      }
    }, now);
  } catch (e) {
    console.error("Missed appointment notes failed:", e.message);
  }
};
