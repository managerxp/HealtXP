// WhatsApp receipt after a payment, under Autopilot (job "bill_receipt"). Looks at payments from the last 24 hours.
// Needs an approved template in WHATSAPP_BILL_RECEIPT_TEMPLATE; variables in order: first name, amount, hospital, bill number.
// A split payment (several tenders in one go) is one receipt for the total. automation_log is the sent-once memory.
import pool from "../config/database.js";
import { sendTemplateText, whatsappReady } from "./whatsappService.js";
import { runAutopilotJob } from "./autopilot.js";

const job = "bill_receipt";

export const sendBillReceipts = async (send = sendTemplateText, now = new Date()) => {
  const template = process.env.WHATSAPP_BILL_RECEIPT_TEMPLATE || "healthxp_bill_receipt_v2";
  if (!template || !whatsappReady()) return;
  try {
    // only patients who said yes to WhatsApp at registration
    const { rows } = await pool.query(
      `SELECT MAX(bp.id) AS id, bp.hospital_id, SUM(bp.amount) AS amount, MAX(bp.currency) AS currency,
              bi.invoice_number, p.first_name, c.phone_number, h.hospital_name
         FROM billing_payments bp
         JOIN billing_invoice bi ON bi.id = bp.invoice_id
         JOIN patients p ON p.patient_id = bp.patient_id
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = bp.hospital_id
        WHERE bp.received_at > NOW() - INTERVAL '24 hours' AND bp.amount > 0
        GROUP BY bp.invoice_id, bp.received_at, bp.hospital_id, bi.invoice_number, p.first_name, c.phone_number, h.hospital_name
       HAVING NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $1 AND l.entity_id = MAX(bp.id) AND l.action IN ('sent', 'skipped'))`,
      [job],
    );
    await runAutopilotJob(job, rows.map((r) => ({ ...r, entity: "payment" })), async (r) => {
      try {
        const money = `${!r.currency || r.currency === "INR" ? "Rs" : r.currency} ${Number(r.amount).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
        await send({ to: r.phone_number, template, params: [r.first_name, money, r.hospital_name, r.invoice_number], hospitalId: r.hospital_id });
        return "sent";
      } catch (e) {
        console.error("Bill receipt WhatsApp not sent:", e.response?.data || e.message);
        return "failed";
      }
    }, now);
  } catch (e) {
    console.error("Bill receipts failed:", e.message);
  }
};
