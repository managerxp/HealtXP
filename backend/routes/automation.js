// Lets n8n (or any scheduler) run an automatic job. Protected by AUTOMATION_KEY, not by a user login.
// Each job still obeys every hospital's Autopilot switches, Preview/Live mode and quiet hours.
import express from "express";
import { timingSafeEqual } from "node:crypto";
import { sendDueReminders, sendHourReminders } from "../services/appointmentNotify.js";
import { sendFollowUpReminders } from "../services/followUpNotify.js";
import { sendPrescriptionNotes } from "../services/prescriptionNotify.js";

export const RUNNERS = { appointment_reminder: sendDueReminders, appointment_reminder_1h: sendHourReminders, followup_reminder: sendFollowUpReminders, prescription_ready: sendPrescriptionNotes };
const router = express.Router();

router.post("/run/:job", async (req, res) => {
  const key = process.env.AUTOMATION_KEY || "";
  const got = String(req.get("x-automation-key") || "");
  if (key.length < 16 || got.length !== key.length || !timingSafeEqual(Buffer.from(got), Buffer.from(key))) return res.status(401).json({ message: "Not allowed" });
  const run = RUNNERS[req.params.job];
  if (!run) return res.status(404).json({ message: "Unknown job" });
  await run();
  res.json({ job: req.params.job, ran: true });
});

export default router;
