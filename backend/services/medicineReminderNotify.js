// WhatsApp tablet reminders, under Autopilot (job "medicine_reminder"). The doctor's prescription already says when each medicine is
// taken (frequency 1-0-1 = morning and night) and for how many days, so nothing extra is typed anywhere.
// Sent at 8:00 (morning), 13:00 (lunch) and 20:00 (night): one message per patient per time, listing what to take, with the next visit date.
// Needs an approved template in WHATSAPP_MEDICINE_REMINDER_TEMPLATE; variables in order: first name, hospital, time of day, medicines, next visit line.
// A patient who replies STOP gets no more (automation_log action "opt_out" is the memory); each message is logged once per patient, time and day.
import pool from "../config/database.js";
import { sendTemplateText, sendFreeText, whatsappReady } from "./whatsappService.js";
import { runAutopilotJob, logAction } from "./autopilot.js";

const job = "medicine_reminder";
// ponytail: fixed times for every clinic; make them a clinic setting if one asks
export const SLOTS = [{ name: "morning", at: "08:00" }, { name: "lunch", at: "13:00" }, { name: "night", at: "20:00" }];
const WINDOW_MIN = 30; // the job runs every 15 minutes; each message is logged once, so the window only has to be wider than that

const minutes = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const slotNow = (now) => {
  const t = minutes(now.toTimeString().slice(0, 5));
  return SLOTS.find((s) => t >= minutes(s.at) && t < minutes(s.at) + WINDOW_MIN) ?? null;
};

// "1-0-1" => [true, false, true]; four a day counts as morning, lunch and night; SOS and single doses are not reminded
export const takenAt = (frequency) => {
  const parts = String(frequency ?? "").split("-").map((x) => Number(x));
  if (parts.length < 3 || parts.some((x) => Number.isNaN(x))) return [false, false, false];
  return [parts[0] > 0, parts[1] > 0, parts[2] > 0 || (parts[3] ?? 0) > 0];
};

const dayText = (d) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

export const sendMedicineReminders = async (send = sendTemplateText, now = new Date()) => {
  const template = process.env.WHATSAPP_MEDICINE_REMINDER_TEMPLATE || "healthxp_medicine_reminder_v1";
  const slot = slotNow(now);
  if (!template || !slot || !whatsappReady()) return;
  const today = ymd(now);
  try {
    const { rows } = await pool.query(
      `SELECT pr.hospital_id, pr.medicine, pr.prescription_date::date::text AS start, pr.follow_up_date::text AS follow_up,
              p.patient_id, p.first_name, c.phone_number, h.hospital_name
         FROM prescriptions pr
         JOIN patients p ON p.hospital_id = pr.hospital_id AND p.umr_no = pr.umr_no
         JOIN communication c ON c.contact_id = p.contact_id AND c.whatsapp_opt_in AND c.phone_number IS NOT NULL
         JOIN hospital_info h ON h.hospital_id = p.hospital_id
        WHERE pr.prescription_date::date BETWEEN $1::date - 90 AND $1::date
          AND NOT EXISTS (SELECT 1 FROM automation_log l WHERE l.job = $2 AND l.entity_id = p.patient_id AND l.action = 'opt_out')`,
      [today, job]);
    const byPatient = new Map();
    for (const r of rows) {
      const slotIndex = SLOTS.indexOf(slot);
      const list = (Array.isArray(r.medicine) ? r.medicine : []).filter((m) => {
        const days = Number(m.duration ?? m.no_of_days);
        const ends = new Date(`${r.start}T00:00:00`); ends.setDate(ends.getDate() + days);
        return days > 0 && ymd(ends) > today && takenAt(m.frequency)[slotIndex] && (m.drug_name || m.generic_name || m.medicine_name || m.name);
      });
      if (!list.length) continue;
      const p = byPatient.get(r.patient_id) ?? { ...r, meds: [], visit: null };
      p.meds.push(...list.map((m) => `${m.drug_name || m.generic_name || m.medicine_name || m.name}${m.dosage ? ` ${m.dosage}` : ""}${m.food_timing ? ` (${m.food_timing.toLowerCase()})` : ""}`));
      if (r.follow_up >= today && (!p.visit || r.follow_up < p.visit)) p.visit = r.follow_up;
      byPatient.set(r.patient_id, p);
    }
    const due = [];
    for (const p of byPatient.values()) {
      const key = `${p.patient_id}:${today}:${slot.name}`;
      if ((await pool.query("SELECT 1 FROM automation_log WHERE job = $1 AND detail = $2 AND action IN ('sent', 'skipped')", [job, key])).rowCount) continue;
      due.push({ ...p, id: p.patient_id, entity: "patient", key });
    }
    await runAutopilotJob(job, due, async (r) => {
      try {
        const visit = r.visit ? `Your next visit is on ${dayText(r.visit)}.` : "Please visit the clinic again if you do not feel better.";
        await send({ to: r.phone_number, template, params: [r.first_name, r.hospital_name, slot.name, r.meds.join(" \u2022 "), visit], hospitalId: r.hospital_id });
        return "sent";
      } catch (e) {
        console.error("Medicine reminder WhatsApp not sent:", e.response?.data || e.message);
        return "failed";
      }
    }, now);
  } catch (e) {
    console.error("Medicine reminders failed:", e.message);
  }
};

// A patient who writes STOP gets no more tablet reminders from the clinic(s) that know their number.
export const handleStop = async (from, text, send = sendFreeText, hospitalId = null) => {
  if (!/^\s*(stop|unsubscribe)\s*[.!]*\s*$/i.test(String(text ?? ""))) return false;
  const { rows } = await pool.query(
    `SELECT p.patient_id, p.hospital_id FROM patients p JOIN communication c ON c.contact_id = p.contact_id
      WHERE RIGHT(REGEXP_REPLACE(c.phone_number, '\\D', '', 'g'), 10) = RIGHT($1, 10) AND ($2::int IS NULL OR p.hospital_id = $2)`,
    [String(from).replace(/\D/g, ""), hospitalId]);
  if (!rows.length) return false;
  for (const r of rows) await logAction(r.hospital_id, job, "patient", r.patient_id, "opt_out");
  await send({ to: from, hospitalId: rows[0].hospital_id, text: "Done. You will not get tablet reminders any more. Please keep taking your medicines as the doctor advised." })
    .catch((e) => console.error("Reply not sent:", e.response?.data || e.message));
  return true;
};
