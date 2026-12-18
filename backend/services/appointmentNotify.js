// WhatsApp for appointments: booking confirmation and cancellation. Never blocks or fails the booking.
// Each needs an approved template named in .env; with no template or no WhatsApp keys it does nothing.
// Template variables, in order: patient first name, hospital name, doctor name, date, time.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";
import { autopilotRule, inQuietHours, logAction } from "./autopilot.js";

const TEMPLATES = { confirmed: "WHATSAPP_APPT_CONFIRM_TEMPLATE", cancelled: "WHATSAPP_APPT_CANCEL_TEMPLATE", reminder: "WHATSAPP_APPT_REMINDER_TEMPLATE" };

// returns "sent", "skipped" (nothing to send to) or "failed" (worth trying again)
export const notifyAppointment = async (kind, appointmentId, send = sendTemplateText) => {
  try {
    const template = process.env[TEMPLATES[kind]];
    if (!template || !whatsappReady()) return "skipped";
    // only patients who said yes to WhatsApp at registration
    const { rows } = await pool.query(
      `SELECT p.first_name, c.phone_number, h.hospital_name,
              TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor,
              a.appointment_date, s.slot_start_time
         FROM appointments a
         JOIN patients p ON p.patient_id = a.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in
         JOIN hospital_info h ON h.hospital_id = a.hospital_id
         LEFT JOIN employees e ON e.employee_id = a.emp_id
         LEFT JOIN doctor_slots s ON s.slot_id = a.slot_id
        WHERE a.appointment_id = $1`,
      [appointmentId],
    );
    const r = rows[0];
    if (!r?.phone_number) return "skipped";
    const date = new Date(r.appointment_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
    const time = r.slot_start_time ? String(r.slot_start_time).slice(0, 5) : "your slot";
    await send({ to: r.phone_number, template, params: [r.first_name, r.hospital_name, r.doctor ? `Dr ${r.doctor}` : "the doctor", date, time] });
    return "sent";
  } catch (e) {
    console.error("Appointment WhatsApp not sent:", e.response?.data || e.message);
    return "failed";
  }
};

// Reminder about a day before the slot. Runs every 15 minutes and only for hospitals that turned Autopilot on.
// reminder_sent_at stops a second send; a failed send is cleared so the next run tries again.
export const sendDueReminders = async (send = sendTemplateText, now = new Date()) => {
  if (!process.env[TEMPLATES.reminder] || !whatsappReady()) return;
  const job = "appointment_reminder";
  try {
    const { rows } = await pool.query(
      `SELECT a.appointment_id, a.hospital_id FROM appointments a
         JOIN doctor_slots s ON s.slot_id = a.slot_id
        WHERE a.reminder_sent_at IS NULL AND a.status NOT IN ('cancelled', 'rescheduled')
          AND (a.appointment_date + s.slot_start_time) > NOW() + INTERVAL '20 hours'
          AND (a.appointment_date + s.slot_start_time) <= NOW() + INTERVAL '24 hours'`,
    );
    for (const { appointment_id: id, hospital_id: hospital } of rows) {
      const rule = await autopilotRule(hospital, job);
      if (!rule || inQuietHours(now.toTimeString().slice(0, 5), rule.quietFrom, rule.quietTo)) continue;
      if (!rule.live) { // preview: say so once, send nothing
        const seen = await pool.query("SELECT 1 FROM automation_log WHERE job = $1 AND entity_id = $2 AND action = 'would_send' LIMIT 1", [job, id]);
        if (!seen.rowCount) await logAction(hospital, job, "appointment", id, "would_send");
        continue;
      }
      await pool.query("UPDATE appointments SET reminder_sent_at = NOW() WHERE appointment_id = $1", [id]);
      const result = await notifyAppointment("reminder", id, send);
      if (result === "failed") await pool.query("UPDATE appointments SET reminder_sent_at = NULL WHERE appointment_id = $1", [id]);
      await logAction(hospital, job, "appointment", id, result);
    }
  } catch (e) {
    console.error("Appointment reminders failed:", e.message);
  }
};
