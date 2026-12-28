// Authenticator-app codes (TOTP, RFC 6238): 6 digits, 30 seconds, works with Google Authenticator, Microsoft Authenticator, Authy.
import crypto from "node:crypto";

const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export const newSecret = () => {
  const b = crypto.randomBytes(20); let bits = "", out = "";
  for (const x of b) bits += x.toString(2).padStart(8, "0");
  for (let i = 0; i < bits.length; i += 5) out += B32[parseInt(bits.slice(i, i + 5), 2)];
  return out;
};
const decode = (s) => {
  let bits = ""; for (const c of String(s).toUpperCase().replace(/[^A-Z2-7]/g, "")) bits += B32.indexOf(c).toString(2).padStart(5, "0");
  const out = []; for (let i = 0; i + 8 <= bits.length; i += 8) out.push(parseInt(bits.slice(i, i + 8), 2));
  return Buffer.from(out);
};
export const codeAt = (secret, time = Date.now(), digits = 6) => {
  const ctr = Buffer.alloc(8); ctr.writeBigUInt64BE(BigInt(Math.floor(time / 30000)));
  const h = crypto.createHmac("sha1", decode(secret)).update(ctr).digest(), o = h[19] & 15;
  return String(((h.readUInt32BE(o) & 0x7fffffff) % 10 ** digits)).padStart(digits, "0");
};
// accepts the current code and one step either side (phone clocks drift)
export const verify = (secret, code, time = Date.now()) => {
  const c = String(code || "").replace(/\s/g, "");
  return /^\d{6}$/.test(c) && [-1, 0, 1].some((d) => crypto.timingSafeEqual(Buffer.from(codeAt(secret, time + d * 30000)), Buffer.from(c)));
};
export const otpauth = (secret, account, issuer = "HealthXP") => `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?secret=${secret}&issuer=${encodeURIComponent(issuer)}`;
export const newRecoveryCodes = () => Array.from({ length: 8 }, () => crypto.randomBytes(5).toString("hex").toUpperCase().replace(/(.{5})(.{5})/, "$1-$2"));
export const hashCode = (c) => crypto.createHash("sha256").update(String(c).toUpperCase().replace(/[^A-Z0-9]/g, "")).digest("hex");
