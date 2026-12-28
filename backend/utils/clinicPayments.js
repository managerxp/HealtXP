// How each clinic takes money from patients. Every clinic uses its own account: its own Razorpay keys, its own UPI ID,
// or its own bank's payment page. "Pay at the hospital" is always possible. Secrets are stored encrypted and never sent back.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import pool from "../config/database.js";

const master = () => process.env.PAYMENT_SECRETS_KEY || process.env.WHATSAPP_TOKEN_KEY;
const key = () => createHash("sha256").update(`payments:${master()}`).digest();
const seal = (text) => {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return [iv, c.getAuthTag(), body].map((b) => b.toString("base64")).join(".");
};
const unseal = (sealed) => {
  const [iv, tag, body] = sealed.split(".").map((s) => Buffer.from(s, "base64"));
  const d = createDecipheriv("aes-256-gcm", key(), iv);
  d.setAuthTag(tag);
  return Buffer.concat([d.update(body), d.final()]).toString("utf8");
};

const row = async (hospitalId) => (await pool.query("SELECT * FROM clinic_payments WHERE hospital_id = $1", [hospitalId])).rows[0] || {};

// { razorpay: {id, secret, hook} | null, upi: {id, name} | null, link: string | null }
export async function payMethods(hospitalId) {
  const r = await row(hospitalId);
  let razorpay = null;
  if (r.razorpay_key_id && r.razorpay_secret && master()) {
    try { razorpay = { id: r.razorpay_key_id, secret: unseal(r.razorpay_secret), hook: r.razorpay_hook ? unseal(r.razorpay_hook) : null }; }
    catch { console.error(`PAYMENTS: the saved Razorpay secret of hospital ${hospitalId} cannot be read (was the encryption key changed?)`); }
  }
  return { razorpay, upi: r.upi_id ? { id: r.upi_id, name: r.upi_name || "" } : null, link: r.bank_link || null };
}
export const canPayOnline = (m) => !!(m.razorpay || m.upi || m.link);

export const settingsOf = async (hospitalId) => {
  const r = await row(hospitalId);
  return { razorpayKeyId: r.razorpay_key_id || "", razorpaySecretSaved: !!r.razorpay_secret, webhookSecretSaved: !!r.razorpay_hook, upiId: r.upi_id || "", upiName: r.upi_name || "", bankLink: r.bank_link || "" };
};

// Saves what was sent. A secret left empty keeps the saved one; removing the key id removes both secrets. Returns a message if something is wrong.
export async function saveSettings(hospitalId, body) {
  const t = (k, n) => String(body?.[k] ?? "").trim().slice(0, n);
  const keyId = t("razorpayKeyId", 60), secret = t("razorpaySecret", 200), hook = t("webhookSecret", 200), upiId = t("upiId", 100), upiName = t("upiName", 80), link = t("bankLink", 300);
  if (keyId && !/^rzp_(test|live)_[A-Za-z0-9]+$/.test(keyId)) return "The Razorpay Key ID starts with rzp_live_ or rzp_test_.";
  if (upiId && !/^[\w.\-]{2,}@[A-Za-z][A-Za-z0-9.]+$/.test(upiId)) return "A UPI ID looks like name@bank.";
  if (link && !/^https:\/\/[^\s"'<>]+$/.test(link)) return "The bank payment link must start with https://";
  if ((secret || hook) && !master()) return "Razorpay cannot be saved yet: the server needs PAYMENT_SECRETS_KEY set. Ask your software provider.";
  const old = await row(hospitalId);
  const sealedSecret = !keyId ? null : secret ? seal(secret) : keyId === old.razorpay_key_id ? old.razorpay_secret : null;
  if (keyId && !sealedSecret) return "Enter the Razorpay Key Secret that goes with this Key ID.";
  const sealedHook = !keyId ? null : hook ? seal(hook) : keyId === old.razorpay_key_id ? old.razorpay_hook : null;
  const values = [hospitalId, keyId || null, sealedSecret, sealedHook, upiId || null, upiName || null, link || null];
  const changed = await pool.query("UPDATE clinic_payments SET razorpay_key_id=$2, razorpay_secret=$3, razorpay_hook=$4, upi_id=$5, upi_name=$6, bank_link=$7, updated_at=NOW() WHERE hospital_id=$1", values);
  if (!changed.rowCount) await pool.query("INSERT INTO clinic_payments (hospital_id, razorpay_key_id, razorpay_secret, razorpay_hook, upi_id, upi_name, bank_link) VALUES ($1,$2,$3,$4,$5,$6,$7)", values);
  return null;
}
