// Every WhatsApp message to or from a patient is kept here, so reception can read and answer chats on the Inbox screen.
// The database is loaded on first use (the sender is imported by unit tests that have no database).
const db = async () => (await import("../config/database.js")).default;
const digits = (p) => String(p ?? "").replace(/\D/g, "");

// Which clinic a message belongs to when it arrived on the server's own number: the patient's clinic, else the only clinic.
export const hospitalForPhone = async (phone) => {
  const pool = await db();
  const last10 = digits(phone).slice(-10);
  const { rows } = await pool.query(
    `SELECT p.hospital_id FROM patients p JOIN communication c ON c.contact_id = p.contact_id
      WHERE RIGHT(REGEXP_REPLACE(c.phone_number, '\\D', '', 'g'), 10) = $1 ORDER BY p.patient_id DESC LIMIT 1`, [last10]);
  if (rows[0]) return rows[0].hospital_id;
  const all = await pool.query("SELECT hospital_id FROM hospital_info LIMIT 2");
  return all.rowCount === 1 ? all.rows[0].hospital_id : null;
};

// Never throws: a chat that cannot be saved must not stop a message from being sent or answered.
export const recordMessage = async ({ hospitalId, phone, direction, body, waId = null }) => {
  try {
    if (!hospitalId || !digits(phone)) return;
    await (await db()).query(
      `INSERT INTO whatsapp_messages (hospital_id, phone, direction, body, wa_message_id, read_at, status)
       VALUES ($1,$2,$3,$4,$5, CASE WHEN $6::boolean THEN NOW() END, CASE WHEN $6::boolean THEN 'sent' END) ON CONFLICT DO NOTHING`,
      [hospitalId, digits(phone), direction, body ?? "", waId, direction === "out"]);
  } catch (e) {
    console.error("WhatsApp message not saved:", e.message);
  }
};

// Chats with no message for 90 days are deleted whole (with their notes and assignment); a chat that is still active keeps its full history.
export const forgetOldChats = async (days = 90) => {
  const pool = await db();
  const { rowCount } = await pool.query(
    `DELETE FROM whatsapp_messages m WHERE NOT EXISTS (
       SELECT 1 FROM whatsapp_messages n WHERE n.hospital_id = m.hospital_id AND n.phone = m.phone AND n.created_at > NOW() - make_interval(days => $1))`, [days]);
  for (const t of ["whatsapp_notes", "whatsapp_chats"]) {
    await pool.query(`DELETE FROM ${t} x WHERE NOT EXISTS (SELECT 1 FROM whatsapp_messages m WHERE m.hospital_id = x.hospital_id AND m.phone = x.phone)`);
  }
  return rowCount;
};

// Meta tells us when an outgoing message was delivered, read or failed. Never moves a message backwards (Meta can send them out of order).
const RANK = { sent: 1, delivered: 2, read: 3 };
export const recordStatus = async (waId, status) => {
  try {
    if (!waId || !(status in RANK || status === "failed")) return;
    await (await db()).query(
      `UPDATE whatsapp_messages SET status = $2 WHERE wa_message_id = $1 AND direction = 'out'
         AND ($2 = 'failed' OR COALESCE(CASE status WHEN 'sent' THEN 1 WHEN 'delivered' THEN 2 WHEN 'read' THEN 3 END, 0) < $3)`, [waId, status, RANK[status] ?? 0]);
  } catch (e) {
    console.error("WhatsApp status not saved:", e.message);
  }
};

// One row per message sent (template or reply), kept for the super admin's usage screen. Never throws.
export const recordUsage = async ({ hospitalId, kind, template = null, ok = true }) => {
  try {
    await (await db()).query("INSERT INTO whatsapp_usage (hospital_id, kind, template, ok, own_number) VALUES ($1::int,$2,$3,$4, EXISTS (SELECT 1 FROM clinic_whatsapp WHERE hospital_id = $1::int))", [hospitalId ?? null, kind, template, ok]);
  } catch (e) {
    console.error("WhatsApp usage not saved:", e.message);
  }
};
