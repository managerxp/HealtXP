// ABDM stage 1: create an ABHA (Aadhaar OTP) or check an existing one (OTP), from the registration desk.
// Keys come from .env only. The Aadhaar number, OTPs and ABDM tokens are never stored or logged:
// ABDM keeps the session, we only pass the transaction id back and forth and return a small profile.
import express from "express";
import crypto from "crypto";

const router = express.Router();
// read at call time so .env is already loaded; ABDM_ENV=prod switches from sandbox to live
const live = () => process.env.ABDM_ENV === "prod";
// sandbox: the v3 path first, then the older /gateway/v0.5 one shown on the sandbox credentials page
const SESSION_URLS = () => live() ? ["https://apis.abdm.gov.in/api/hiecm/gateway/v3/sessions"] : ["https://dev.abdm.gov.in/api/hiecm/gateway/v3/sessions", "https://dev.abdm.gov.in/gateway/v0.5/sessions"];
const BASE = () => live() ? "https://abha.abdm.gov.in/api/abha" : "https://abhasbx.abdm.gov.in/abha/api";

let token = { value: "", until: 0 };
let cert = { key: "", until: 0 };

const headers = (extra = {}) => ({ "Content-Type": "application/json", "REQUEST-ID": crypto.randomUUID(), TIMESTAMP: new Date().toISOString(), "X-CM-ID": live() ? "abdm" : "sbx", ...extra });

async function call(url, opts = {}) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.message || body.error?.message || `ABDM said no (${r.status})`), { status: r.status === 401 ? 502 : 400 });
  return body;
}

async function bearer() {
  if (token.value && Date.now() < token.until) return token.value;
  const opts = { method: "POST", headers: headers(), body: JSON.stringify({ clientId: process.env.ABDM_CLIENT_ID, clientSecret: process.env.ABDM_CLIENT_SECRET, grantType: "client_credentials" }) };
  let b, last;
  for (const url of SESSION_URLS()) { try { b = await call(url, opts); break; } catch (e) { last = e; } }
  if (!b) throw last;
  token = { value: b.accessToken, until: Date.now() + (b.expiresIn - 60) * 1000 };
  return token.value;
}

async function enc(text) {
  if (!cert.key || Date.now() > cert.until) {
    const b = await call(`${BASE()}/v3/profile/public/certificate`, { headers: headers({ Authorization: `Bearer ${await bearer()}` }) });
    cert = { key: b.publicKey, until: Date.now() + 3600e3 };
  }
  const pem = `-----BEGIN PUBLIC KEY-----\n${cert.key.replace(/\s/g, "").match(/.{1,64}/g).join("\n")}\n-----END PUBLIC KEY-----`;
  // RSA/ECB/OAEPWithSHA-1AndMGF1Padding is node's default OAEP
  return crypto.publicEncrypt({ key: pem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, Buffer.from(String(text))).toString("base64");
}

const post = async (path, body, extra) => call(`${BASE()}${path}`, { method: "POST", headers: headers({ Authorization: `Bearer ${await bearer()}`, ...extra }), body: JSON.stringify(body) });

// only what the registration form needs: no photo, no tokens
const profileOf = (p = {}) => ({
  abhaNumber: p.ABHANumber || p.healthIdNumber || "",
  name: [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ") || p.name || "",
  dob: p.dob || [p.dayOfBirth, p.monthOfBirth, p.yearOfBirth].filter(Boolean).join("-"),
  gender: p.gender || "",
  mobile: p.mobile || "",
  address: p.address || "",
  pincode: p.pincode || "",
  abhaAddress: (p.phrAddress && p.phrAddress[0]) || p.preferredAbhaAddress || "",
  kycVerified: !!p.kycVerified,
});

const wrap = (fn) => async (req, res) => {
  const u = req.user || {};
  if (!u.hospital_id || u.role === "patient") return res.status(403).json({ message: "Only hospital staff can use ABHA." });
  if (!process.env.ABDM_CLIENT_ID || !process.env.ABDM_CLIENT_SECRET) return res.status(503).json({ message: "ABHA is not set up yet. Add the ABDM keys in the server settings." });
  try { res.json(await fn(req.body || {})); } catch (e) { res.status(e.status || 500).json({ message: e.message }); }
};
const digits = (s, n, what) => { const v = String(s || "").replace(/\D/g, ""); if (v.length !== n) throw Object.assign(new Error(`${what} must be ${n} digits`), { status: 400 }); return v; };
const otpOf = (s) => digits(s, 6, "The OTP");

// New ABHA: step 1, send OTP to the mobile linked to Aadhaar
router.post("/create/otp", wrap(async ({ aadhaar, txnId }) => {
  const b = await post("/v3/enrollment/request/otp", { txnId: txnId || "", scope: ["abha-enrol"], loginHint: "aadhaar", loginId: await enc(digits(aadhaar, 12, "Aadhaar")), otpSystem: "aadhaar" });
  return { txnId: b.txnId, message: b.message };
}));

// New ABHA: step 2, check OTP and create. mobile = the patient's own number.
router.post("/create/confirm", wrap(async ({ txnId, otp, mobile }) => {
  const m = digits(String(mobile || "").replace(/\D/g, "").slice(-10), 10, "Mobile number");
  const b = await post("/v3/enrollment/enrol/byAadhaar", { txnId, scope: ["abha-enrol"], authData: { authMethods: ["otp"], otp: { txnId, otpValue: await enc(otpOf(otp)), mobile: await enc(m) } }, consent: { code: "abha-enrollment", version: "1.4" } });
  return { ...profileOf(b.ABHAProfile), isNew: !!b.isNew, txnId: b.txnId };
}));

// Existing ABHA: step 1, OTP by ABHA number. via "abdm" = OTP to the mobile on the ABHA, "aadhaar" = to the Aadhaar mobile.
router.post("/verify/otp", wrap(async ({ abhaNumber, via }) => {
  const b = await post("/v3/profile/login/request/otp", { scope: via === "aadhaar" ? ["abha-login", "aadhaar-verify"] : ["abha-login"], loginHint: "abha-number", loginId: await enc(digits(abhaNumber, 14, "ABHA number")), otpSystem: via === "aadhaar" ? "aadhaar" : "abdm" });
  return { txnId: b.txnId, message: b.message, via: via === "aadhaar" ? "aadhaar" : "abdm" };
}));

router.post("/verify/confirm", wrap(async ({ txnId, otp, via }) => {
  const b = await post("/v3/profile/login/verify", { txnId, scope: via === "aadhaar" ? ["abha-login", "aadhaar-verify"] : ["abha-login"], authData: { authMethods: ["otp"], otp: { txnId, otpValue: await enc(otpOf(otp)) } } });
  if (b.authResult && b.authResult !== "success") throw Object.assign(new Error(b.message || "ABDM could not verify this OTP"), { status: 400 });
  return profileOf(b.ABHAProfile);
}));

export default router;
