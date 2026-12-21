// The Inbox: chats between the clinic and its patients on WhatsApp. Staff of the clinic read them and answer in plain text.
import express from "express";
import pool from "../config/database.js";
import { sendFreeText, toWhatsAppNumber, phoneHealth } from "../services/whatsappService.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const WINDOW_HOURS = 24; // WhatsApp lets a clinic answer in plain text only this long after the patient's last message
const who = `(SELECT p.first_name || ' ' || p.last_name FROM patients p JOIN communication c ON c.contact_id = p.contact_id
               WHERE p.hospital_id = m.hospital_id AND RIGHT(REGEXP_REPLACE(c.phone_number, '\\D', '', 'g'), 10) = RIGHT(m.phone, 10)
               ORDER BY p.patient_id DESC LIMIT 1)`;

router.get("/", safe(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT m.phone, ${who} AS patient_name, m.body AS last_message, m.direction AS last_direction, m.created_at AS last_at,
            c.assigned_to, (SELECT e.first_name || ' ' || e.last_name FROM employees e WHERE e.employee_id = c.assigned_to) AS assigned_name,
            (SELECT COUNT(*)::int FROM whatsapp_messages u WHERE u.hospital_id = m.hospital_id AND u.phone = m.phone AND u.direction = 'in' AND u.read_at IS NULL) AS unread
       FROM whatsapp_messages m LEFT JOIN whatsapp_chats c ON c.hospital_id = m.hospital_id AND c.phone = m.phone
      WHERE m.hospital_id = $1 AND m.message_id = (SELECT MAX(message_id) FROM whatsapp_messages x WHERE x.hospital_id = m.hospital_id AND x.phone = m.phone)
      ORDER BY m.message_id DESC LIMIT 200`, [req.user.hospital_id]);
  res.json(rows);
}));

router.get("/unread", safe(async (req, res) => {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS n FROM whatsapp_messages WHERE hospital_id = $1 AND direction = 'in' AND read_at IS NULL", [req.user.hospital_id]);
  res.json({ unread: rows[0].n });
}));

// people who can look after a chat
router.get("/staff", safe(async (req, res) => {
  const { rows } = await pool.query("SELECT employee_id, first_name || ' ' || last_name AS name FROM employees WHERE hospital_id = $1 AND is_active IS NOT FALSE ORDER BY first_name", [req.user.hospital_id]);
  res.json(rows);
}));

// saved answers reception uses again and again
router.get("/quick-replies", safe(async (req, res) => {
  res.json((await pool.query("SELECT reply_id, title, body FROM whatsapp_quick_replies WHERE hospital_id = $1 ORDER BY title", [req.user.hospital_id])).rows);
}));
router.post("/quick-replies", safe(async (req, res) => {
  const title = String(req.body?.title ?? "").trim(), body = String(req.body?.body ?? "").trim();
  if (!title || title.length > 60 || !body || body.length > 1000) return res.status(400).json({ message: "Give a short title and the message text" });
  res.status(201).json((await pool.query("INSERT INTO whatsapp_quick_replies (hospital_id, title, body) VALUES ($1,$2,$3) RETURNING reply_id, title, body", [req.user.hospital_id, title, body])).rows[0]);
}));
router.delete("/quick-replies/:id", safe(async (req, res) => {
  await pool.query("DELETE FROM whatsapp_quick_replies WHERE hospital_id = $1 AND reply_id = $2", [req.user.hospital_id, Number(req.params.id) || 0]);
  res.sendStatus(204);
}));

// hand a chat to a staff member of this clinic (employee_id null = nobody)
router.put("/:phone/assign", safe(async (req, res) => {
  const phone = String(req.params.phone).replace(/\D/g, ""), who = req.body?.employee_id ?? null;
  if (who !== null && !(await pool.query("SELECT 1 FROM employees WHERE employee_id = $1 AND hospital_id = $2", [Number(who) || 0, req.user.hospital_id])).rowCount) return res.status(400).json({ message: "Choose a staff member of this clinic" });
  await pool.query(
    `INSERT INTO whatsapp_chats (hospital_id, phone, assigned_to) VALUES ($1,$2,$3)
     ON CONFLICT (hospital_id, phone) DO UPDATE SET assigned_to = $3, updated_at = NOW()`, [req.user.hospital_id, phone, who]);
  res.json({ ok: true });
}));

// "Is our WhatsApp working?" in plain words
const QUALITY = { GREEN: "High: patients are not reporting or blocking you.", YELLOW: "Medium: some patients are blocking or reporting messages. Send fewer unasked messages.", RED: "Low: many patients are blocking or reporting messages. WhatsApp may limit the number.", UNKNOWN: "Not rated yet." };
router.get("/health", safe(async (req, res) => {
  let data;
  try {
    data = await phoneHealth(req.user.hospital_id);
  } catch (e) {
    const code = e.response?.data?.error?.code;
    const problem = code === 190 ? "The WhatsApp connection has expired or was removed. Connect WhatsApp again."
      : e.response ? "WhatsApp did not accept the check. The number may have been removed from the account." : "Could not reach WhatsApp. Check the internet connection and try again.";
    return res.json({ connected: false, problems: [problem] });
  }
  if (!data) return res.json({ connected: false, problems: ["No WhatsApp number is connected for this clinic."] });
  const problems = [];
  if (data.status && data.status !== "CONNECTED") problems.push(`The number shows as ${String(data.status).toLowerCase().replace(/_/g, " ")}, so messages may not go out.`);
  if (data.quality_rating === "RED") problems.push(QUALITY.RED);
  if (data.name_status && !["APPROVED", "AVAILABLE_WITHOUT_REVIEW"].includes(data.name_status)) problems.push(`The display name is ${String(data.name_status).toLowerCase().replace(/_/g, " ")}.`);
  res.json({ connected: problems.length === 0, number: data.display_phone_number, name: data.verified_name, quality: QUALITY[data.quality_rating] ?? QUALITY.UNKNOWN, problems });
}));

router.post("/:phone/notes", safe(async (req, res) => {
  const phone = String(req.params.phone).replace(/\D/g, ""), body = String(req.body?.body ?? "").trim();
  if (!body || body.length > 1000) return res.status(400).json({ message: "Write a note of up to 1000 letters" });
  await pool.query("INSERT INTO whatsapp_notes (hospital_id, phone, author_id, body) VALUES ($1,$2,$3,$4)", [req.user.hospital_id, phone, req.user.id, body]);
  res.status(201).json({ ok: true });
}));

router.get("/:phone", safe(async (req, res) => {
  const phone = String(req.params.phone).replace(/\D/g, "");
  await pool.query("UPDATE whatsapp_messages SET read_at = NOW() WHERE hospital_id = $1 AND phone = $2 AND direction = 'in' AND read_at IS NULL", [req.user.hospital_id, phone]);
  const { rows } = await pool.query("SELECT message_id, direction, body, status, created_at FROM whatsapp_messages WHERE hospital_id = $1 AND phone = $2 ORDER BY message_id DESC LIMIT 200", [req.user.hospital_id, phone]);
  const last = await pool.query("SELECT MAX(created_at) AS at FROM whatsapp_messages WHERE hospital_id = $1 AND phone = $2 AND direction = 'in'", [req.user.hospital_id, phone]);
  const open = last.rows[0].at && Date.now() - new Date(last.rows[0].at) < WINDOW_HOURS * 3600e3;
  const notes = (await pool.query(`SELECT n.note_id, n.body, n.created_at, (SELECT e.first_name || ' ' || e.last_name FROM employees e WHERE e.employee_id = n.author_id) AS author FROM whatsapp_notes n WHERE n.hospital_id = $1 AND n.phone = $2 ORDER BY n.note_id`, [req.user.hospital_id, phone])).rows;
  res.json({ messages: rows.reverse(), notes, can_reply: Boolean(open) });
}));

router.post("/:phone", safe(async (req, res) => {
  const phone = toWhatsAppNumber(req.params.phone);
  const text = String(req.body?.text ?? "").trim();
  if (!text || text.length > 1000) return res.status(400).json({ message: "Type a message of up to 1000 letters" });
  const { rows } = await pool.query(
    `SELECT 1 FROM whatsapp_messages WHERE hospital_id = $1 AND phone = $2 AND direction = 'in' AND created_at > NOW() - make_interval(hours => $3)`, [req.user.hospital_id, phone, WINDOW_HOURS]);
  if (!rows.length) return res.status(409).json({ message: "More than 24 hours since the patient wrote. WhatsApp only allows an approved template message now." });
  try {
    if (!(await sendFreeText({ to: phone, text, hospitalId: req.user.hospital_id }))) return res.status(503).json({ message: "WhatsApp is not connected for this clinic" });
  } catch (e) {
    console.error("Inbox reply not sent:", e.response?.data || e.message);
    return res.status(502).json({ message: "WhatsApp did not accept the message" });
  }
  res.status(201).json({ ok: true });
}));

export default router;
