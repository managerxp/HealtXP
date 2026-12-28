// A patient writes "do you have paracetamol?": the reply says whether this clinic's pharmacy has it and the price (never the quantity).
// Under Autopilot (job "medicine_reply"); in preview it only notes what it would answer. It never gives medical advice: stock and price only.
import pool from "../config/database.js";
import { sendFreeText, downloadMedia } from "./whatsappService.js";
import { askAI, aiReady } from "./ai.js";
import { readText, namesIn } from "./ocr.js";
import { hospitalForPhone } from "./whatsappInbox.js";
import { autopilotRule, logAction } from "./autopilot.js";

const job = "medicine_reply";
const ASKING = /\b(have|available|availability|stock|price|cost|need|want|looking for|medicine|medicines|tablet|tablets|syrup|capsule|capsules)\b/i;
const FILLER = new Set("do you have is are available availability stock in price of the a an any need want looking for medicine medicines tablet tablets syrup capsule capsules please pls hi hello hey sir madam there got cost how much what i me my can get with and or to it this that".split(" "));

// the drug words in a question, or [] when it is not a medicine question
export const drugWords = (text) => {
  const t = String(text ?? "").trim();
  if (!t || t.length > 120 || !ASKING.test(t)) return [];
  return t.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !FILLER.has(w)).slice(0, 4);
};

// stock and price for these words at one clinic: [{ name, qty, price }]
export const findMedicines = async (hospitalId, words) => (await pool.query(
  `SELECT i.item_name AS name, COALESCE(SUM(s.quantity), 0)::int AS qty, MIN(s.selling_price) AS price
     FROM item_master i
     LEFT JOIN stock s ON s.item_id = i.item_id AND s.hospital_id = i.hospital_id AND s.quantity > 0 AND (COALESCE(s.expiry_date::text, '') = '' OR s.expiry_date::text > to_char(CURRENT_DATE, 'YYYY-MM-DD'))
    WHERE i.hospital_id = $1 AND i.item_name ILIKE ALL($2::text[])
    GROUP BY i.item_id, i.item_name ORDER BY qty DESC, i.item_name LIMIT 3`,
  [hospitalId, words.map((w) => `%${w}%`)])).rows;

export const answerFor = (words, found) => found.length
  ? found.map((m) => (m.qty > 0 ? `Yes, we have ${m.name}${m.price ? `. Price: ₹${m.price} each` : ""}.` : `${m.name} is out of stock right now.`)).join("\n")
  : `Sorry, we could not find "${words.join(" ")}" in our pharmacy list. Our pharmacy staff will check and call you if it can be arranged.`;

export const handleMedicineQuestion = async (from, text, messageId, send = sendFreeText, hospitalId = null) => {
  const words = drugWords(text);
  if (!words.length) return false;
  const hospital = hospitalId ?? (await hospitalForPhone(from).catch(() => null));
  if (!hospital) return false;
  const rule = await autopilotRule(hospital, job);
  if (!rule) return false;
  if ((await pool.query("SELECT 1 FROM automation_log WHERE job = $1 AND detail = $2", [job, messageId])).rowCount) return false; // Meta retries
  if (!rule.live) { await logAction(hospital, job, "patient", null, "would_send", messageId); return false; }
  await logAction(hospital, job, "patient", null, "sent", messageId);
  await send({ to: from, hospitalId: hospital, text: answerFor(words, await findMedicines(hospital, words)) })
    .catch((e) => console.error("Reply not sent:", e.response?.data || e.message));
  return true;
};

// A photo of a prescription, strip or box: printed text is read on this server (OCR) and matched to this clinic's medicine list.
// Only when that finds nothing and an AI server is set up (AI_BASE_URL) is the photo sent there, e.g. for handwriting. Photos are never saved.
export const readMedicinesFromPhoto = async (image, hospitalId) => {
  const items = (await pool.query("SELECT item_name FROM item_master WHERE hospital_id = $1", [hospitalId])).rows.map((r) => r.item_name);
  const found = namesIn(await readText(image).catch((e) => (console.error("OCR failed:", e.message), "")), items);
  if (found.length || !aiReady()) return found;
  const { text } = await askAI({
    system: "You read medicine names from photos of prescriptions, strips and boxes. Answer with a JSON array of up to 5 medicine names (brand or generic, no doses) and nothing else. If there are none, answer [].",
    prompt: "Which medicines are in this photo?", images: [image], maxTokens: 200 });
  const list = JSON.parse(text.match(/\[[\s\S]*\]/)?.[0] ?? "[]");
  return list.filter((n) => typeof n === "string").map((n) => n.trim()).filter(Boolean).slice(0, 5);
};

export const handleMedicinePhoto = async (from, mediaId, messageId, send = sendFreeText, hospitalId = null, read = readMedicinesFromPhoto, fetchImage = downloadMedia) => {
  const hospital = hospitalId ?? (await hospitalForPhone(from).catch(() => null));
  if (!hospital || !mediaId) return false;
  const rule = await autopilotRule(hospital, job);
  if (!rule) return false;
  if ((await pool.query("SELECT 1 FROM automation_log WHERE job = $1 AND detail = $2", [job, messageId])).rowCount) return false;
  if (!rule.live) { await logAction(hospital, job, "patient", null, "would_send", messageId); return false; }
  await logAction(hospital, job, "patient", null, "sent", messageId);
  let text = "Thank you for the photo. Please type the medicine name and we will check if we have it.";
  try {
    const names = await read(await fetchImage(mediaId, hospital), hospital);
    if (names.length) {
      const lines = [];
      for (const n of names) { const w = drugWords("do you have " + n); lines.push(w.length ? answerFor(w, await findMedicines(hospital, w)) : `${n}: please type the name so we can check.`); }
      text = "We read these from your photo:\n" + lines.join("\n") + "\nPlease check the names are right.";
    }
  } catch (e) { console.error("Photo not read:", e.message); }
  await send({ to: from, hospitalId: hospital, text }).catch((e) => console.error("Reply not sent:", e.response?.data || e.message));
  return true;
};
