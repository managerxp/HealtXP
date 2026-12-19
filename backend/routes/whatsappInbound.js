// What patients send back on WhatsApp. Meta calls this address; every message is checked against WHATSAPP_APP_SECRET first.
// A reply of 1 / "confirm" confirms the patient's next appointment; 2 / "reschedule" asks the clinic to find a new time.
// Both are written to automation_log (shown on the Autopilot screen) and answered with a plain message.
import express from "express";
import { createHmac, timingSafeEqual } from "node:crypto";
import pool from "../config/database.js";
import { logAction } from "../services/autopilot.js";
import { sendFreeText } from "../services/whatsappService.js";

const router = express.Router();
const CONFIRM = /^(1|yes|y|ok|okay|confirm|confirmed|haan|ha|han)$/i;
const RESCHEDULE = /^(2|no|reschedule|change|cancel)$/i;

export const handleReply = async (from, text, messageId, send = sendFreeText) => {
  const t = String(text ?? "").trim().replace(/[.!]+$/, "");
  const kind = CONFIRM.test(t) ? "confirmed" : RESCHEDULE.test(t) ? "reschedule" : null;
  if (!kind) return null;
  if ((await pool.query("SELECT 1 FROM automation_log WHERE job = 'patient_reply' AND detail = $1", [messageId])).rowCount) return null; // Meta retries
  const { rows } = await pool.query(
    `SELECT a.appointment_id, a.hospital_id, a.appointment_date FROM appointments a
       JOIN patients p ON p.patient_id = a.patient_id
       JOIN communication c ON c.contact_id = p.contact_id
       LEFT JOIN doctor_slots s ON s.slot_id = a.slot_id
      WHERE RIGHT(REGEXP_REPLACE(c.phone_number, '\\D', '', 'g'), 10) = RIGHT($1, 10)
        AND a.appointment_date >= CURRENT_DATE AND a.status NOT IN ('cancelled', 'rescheduled')
      ORDER BY a.appointment_date, s.slot_start_time LIMIT 1`,
    [String(from).replace(/\D/g, "")],
  );
  const a = rows[0];
  if (!a) return null;
  await logAction(a.hospital_id, "patient_reply", "appointment", a.appointment_id, kind, messageId);
  const date = new Date(a.appointment_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  await send({ to: from, text: kind === "confirmed" ? `Thank you. Your appointment on ${date} is confirmed.` : "No problem. The clinic will contact you to choose a new time." }).catch((e) => console.error("Reply not sent:", e.response?.data || e.message));
  return kind;
};

// Meta checks this address once, when the webhook is set up
router.get("/", (req, res) => {
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && req.query["hub.mode"] === "subscribe" && req.query["hub.verify_token"] === token) return res.status(200).send(String(req.query["hub.challenge"]));
  res.sendStatus(403);
});

router.post("/", express.raw({ type: "*/*", limit: "1mb" }), async (req, res) => {
  const secret = process.env.WHATSAPP_APP_SECRET;
  const body = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
  const got = String(req.get("x-hub-signature-256") || "");
  const want = secret ? `sha256=${createHmac("sha256", secret).update(body).digest("hex")}` : "";
  if (!secret || got.length !== want.length || !timingSafeEqual(Buffer.from(got), Buffer.from(want))) return res.sendStatus(401);
  try {
    const data = JSON.parse(body.toString("utf8"));
    for (const m of data.entry?.flatMap((e) => e.changes ?? []).flatMap((c) => c.value?.messages ?? []) ?? []) {
      await handleReply(m.from, m.text?.body ?? m.button?.text ?? m.button?.payload ?? m.interactive?.button_reply?.title, m.id);
    }
  } catch (e) {
    console.error("WhatsApp reply not handled:", e.message);
  }
  res.sendStatus(200); // always, so Meta does not keep retrying
});

export default router;
