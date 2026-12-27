// Tells a patient on WhatsApp that a lab report is ready. Never blocks or fails the lab flow.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";

export const notifyReportReady = async (caseSheetId, hospitalId) => {
  try {
    // body: first name, hospital; a "View report" button opens the hospital's patient sign-in (like the prescription note)
    const template = process.env.WHATSAPP_REPORT_TEMPLATE || "healthxp_report_ready_v1";
    if (!whatsappReady()) return;
    const { rows } = await pool.query(
      `SELECT p.first_name, c.phone_number, h.hospital_name
         FROM casesheets cs
         JOIN patients p ON p.patient_id = cs.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in
         JOIN hospital_info h ON h.hospital_id = cs.hospital_id
        WHERE cs.casesheet_id = $1 AND cs.hospital_id = $2`,
      [caseSheetId, hospitalId],
    );
    if (!rows[0]?.phone_number) return;
    await sendTemplateText({ to: rows[0].phone_number, template, params: [rows[0].first_name, rows[0].hospital_name], buttons: [String(hospitalId)], hospitalId });
  } catch (e) {
    console.error("Report WhatsApp not sent:", e.response?.data || e.message);
  }
};
