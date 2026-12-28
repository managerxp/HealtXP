import pool from "../../config/database.js";
import { logger } from "../../utils/feedback/logger.js";
import { sendTemplateText, whatsappReady } from "../whatsappService.js";

export const sendFeedbackMessage = async ({
  patientId,
  casesheetId,
  patientName,
  mobile,
  feedbackUrl,
}) => {

  // body: first name, hospital; a "Give feedback" button ending in the link's code
  const patient = (await pool.query(
    `SELECT p.hospital_id, h.hospital_name, c.whatsapp_opt_in FROM patients p
       JOIN communication c ON c.contact_id = p.contact_id
       JOIN hospital_info h ON h.hospital_id = p.hospital_id
      WHERE p.patient_id = $1`,
    [patientId],
  )).rows[0];
  if (!patient?.whatsapp_opt_in) throw { status: 409, message: "This patient has not agreed to WhatsApp messages." };
  if (!whatsappReady()) throw { status: 503, message: "WhatsApp is not set up." };

  const sent = await sendTemplateText({
    to: mobile,
    template: process.env.WHATSAPP_FEEDBACK_TEMPLATE || "healthxp_feedback_v1",
    params: [patientName, patient.hospital_name],
    buttons: [feedbackUrl.split("/").pop()],
    hospitalId: patient.hospital_id,
  });
  const result = { messageId: sent?.messages?.[0]?.id };

  await pool.query(
    `INSERT INTO message_logs
   (
      hospital_id,
      patient_id,
      casesheet_id,
      mobile,
      channel,
      status, 
      message
   )
   VALUES ((SELECT hospital_id FROM casesheets WHERE casesheet_id = $2),$1,$2,$3,$4,$5,$6)`,
    [patientId, casesheetId, mobile, "WHATSAPP", "SENT", feedbackUrl],
  );

  return {
    success: true,
    messageId: result.messageId,
    channel: "WHATSAPP",
  };
};
