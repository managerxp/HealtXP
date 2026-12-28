// Each clinic can connect its own WhatsApp number (Meta signup). The access token is stored encrypted with WHATSAPP_TOKEN_KEY.
// A clinic with no row here keeps using the server's own WHATSAPP_TOKEN / WHATSAPP_PHONE_ID.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
// the database is loaded on first use, so importing the sender alone never reads .env or connects (the unit tests rely on it)
const db = async () => (await import("../config/database.js")).default;

const key = () => {
  if (!process.env.WHATSAPP_TOKEN_KEY) throw new Error("WHATSAPP_TOKEN_KEY is not set");
  return createHash("sha256").update(process.env.WHATSAPP_TOKEN_KEY).digest();
};
const seal = (text) => {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
};
const open = (sealed) => {
  const [iv, tag, body] = sealed.split(".").map((s) => Buffer.from(s, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
};

// { phoneId, token } for a connected clinic, or null. A row that cannot be opened throws: never send a clinic's mail from another number.
export const clinicCredentials = async (hospitalId) => {
  if (!hospitalId) return null;
  const { rows } = await (await db()).query("SELECT phone_number_id, access_token FROM clinic_whatsapp WHERE hospital_id = $1", [hospitalId]);
  return rows[0] ? { phoneId: rows[0].phone_number_id, token: open(rows[0].access_token) } : null;
};

// Which clinic owns the number a patient replied to (null = the server's own number)
export const clinicForNumber = async (phoneNumberId) => {
  if (!phoneNumberId) return null;
  const { rows } = await (await db()).query("SELECT hospital_id FROM clinic_whatsapp WHERE phone_number_id = $1", [String(phoneNumberId)]);
  return rows[0]?.hospital_id ?? null;
};

export const saveClinicWhatsapp = async (hospitalId, { accountId, phoneNumberId, displayPhone, token }) => {
  await (await db()).query(
    `INSERT INTO clinic_whatsapp (hospital_id, whatsapp_account_id, phone_number_id, display_phone, access_token)
     VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (hospital_id) DO UPDATE SET whatsapp_account_id = $2, phone_number_id = $3, display_phone = $4, access_token = $5, updated_at = NOW()`,
    [hospitalId, accountId ?? null, String(phoneNumberId), displayPhone ?? null, seal(token)],
  );
};

export const removeClinicWhatsapp = async (hospitalId) => (await db()).query("DELETE FROM clinic_whatsapp WHERE hospital_id = $1", [hospitalId]);
