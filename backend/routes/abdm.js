// ABDM M1: create an ABHA (Aadhaar OTP) or check an existing one, from the registration desk.
// Keys come from .env only. The Aadhaar number, OTPs and ABDM tokens are never stored or logged.
// The ABDM user token for a transaction stays here in memory (30 min); the browser only gets the transaction id.
import express from "express";
import crypto from "crypto";
import pool from "../config/database.js";
import { generateUMR } from "../utils/generateUMR.js";

const router = express.Router();

// read at call time so .env is already loaded; ABDM_ENV=prod switches from sandbox to live
const live = () => process.env.ABDM_ENV === "prod";
// sandbox: the v3 path first, then the older /gateway/v0.5 one shown on the sandbox credentials page
const SESSION_URLS = () => live() ? ["https://apis.abdm.gov.in/api/hiecm/gateway/v3/sessions"] : ["https://dev.abdm.gov.in/api/hiecm/gateway/v3/sessions", "https://dev.abdm.gov.in/gateway/v0.5/sessions"];
const BASE = () => live() ? "https://abha.abdm.gov.in/api/abha" : "https://abhasbx.abdm.gov.in/abha/api";
const SUFFIX = () => (live() ? "@abdm" : "@sbx");

let token = { value: "", until: 0 };
let cert = { key: "", algo: "", until: 0 };
const txns = new Map(); // txnId -> { x: user token, hospital_id, uid, until }
const sends = new Map(); // "kind:txnId" -> { n: resends so far, last: ms }
const MAX_RESEND = 2, WAIT_MS = 60000;

const headers = (extra = {}) => ({ "Content-Type": "application/json", "REQUEST-ID": crypto.randomUUID(), TIMESTAMP: new Date().toISOString(), "X-CM-ID": live() ? "abdm" : "sbx", ...extra });
const fail = (message, status = 400, code) => Object.assign(new Error(message), { status, code });

// ABDM's own message is shown as it came; field refusals look like { loginId: "..." }
const messageOf = (b, status) => b?.message || b?.error?.message || Object.values(b || {}).find((v) => typeof v === "string") || `ABDM said no (${status})`;

async function call(url, opts = {}, raw = false) {
  const r = await fetch(url, { ...opts, signal: AbortSignal.timeout(20000) });
  if (raw && r.ok) return r;
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw fail(messageOf(body, r.status), r.status === 401 ? 502 : 400, body?.code || body?.error?.code);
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
    cert = { key: b.publicKey, algo: b.encryptionAlgorithm || "", until: Date.now() + 3600e3 };
  }
  // the certificate names its padding; refuse to guess if it is not the OAEP SHA-1 one M1 uses
  if (cert.algo && !/OAEP.*SHA-?1/i.test(cert.algo)) throw fail("ABDM changed its encryption; this server needs an update", 502);
  const pem = `-----BEGIN PUBLIC KEY-----\n${cert.key.replace(/\s/g, "").match(/.{1,64}/g).join("\n")}\n-----END PUBLIC KEY-----`;
  return crypto.publicEncrypt({ key: pem, padding: crypto.constants.RSA_PKCS1_OAEP_PADDING }, Buffer.from(String(text))).toString("base64");
}

const authed = async (extra) => headers({ Authorization: `Bearer ${await bearer()}`, ...extra });
const post = async (path, body, extra) => call(`${BASE()}${path}`, { method: "POST", headers: await authed(extra), body: JSON.stringify(body) });
const get = async (path, extra) => call(`${BASE()}${path}`, { headers: await authed(extra) });

// only what the registration form needs: no photo, no tokens
const profileOf = (p = {}) => ({
  abhaNumber: p.ABHANumber || p.healthIdNumber || "",
  name: [p.firstName, p.middleName, p.lastName].filter(Boolean).join(" ") || p.name || "",
  dob: p.dob || [p.dayOfBirth, p.monthOfBirth, p.yearOfBirth].filter(Boolean).join("-"),
  gender: p.gender || "",
  mobile: p.mobile || "",
  address: p.address || "",
  pincode: p.pincode || "",
  state: p.stateName || "",
  district: p.districtName || "",
  abhaAddress: (p.phrAddress && p.phrAddress[0]) || p.preferredAbhaAddress || "",
  abhaAddresses: p.phrAddress || [],
  kycVerified: !!p.kycVerified,
});

const digits = (s, n, what, msg) => { const v = String(s || "").replace(/\D/g, ""); if (v.length !== n) throw fail(msg || `${what} must be ${n} digits`); return v; };
const otpOf = (s) => digits(s, 6, "The OTP");
// ABDM wants an ABHA number with its dashes: 91-1234-5678-9012
const dashed = (d) => `${d.slice(0, 2)}-${d.slice(2, 6)}-${d.slice(6, 10)}-${d.slice(10)}`;
const last4 = (s) => String(s || "").replace(/\D/g, "").slice(-4);

function remember(txnId, req, x) {
  if (txns.size > 500) for (const [k, v] of txns) if (v.until < Date.now()) txns.delete(k);
  const old = txns.get(txnId) || {};
  txns.set(txnId, { x: x || old.x, hospital_id: req.user.hospital_id, uid: req.user.id, until: Date.now() + 30 * 60e3 });
}
function mine(req, txnId) {
  const t = txns.get(String(txnId || ""));
  if (!t || t.until < Date.now() || t.hospital_id !== req.user.hospital_id || t.uid !== req.user.id) throw fail("This ABHA session has expired. Start again.", 410);
  return t;
}
// resend rules: 60 s between sends, two resends at most. The first send of a transaction is not a resend.
function allowResend(kind, txnId) {
  const s = sends.get(`${kind}:${txnId}`);
  if (!s) return;
  if (s.n >= MAX_RESEND) throw fail("Maximum OTP resend attempts reached. Please try again after 30 mins", 429);
  if (Date.now() - s.last < WAIT_MS) throw fail("Please wait 60 seconds before sending the OTP again.", 429);
}
function noteSend(kind, txnId, isResend) {
  if (sends.size > 1000) sends.clear();
  const k = `${kind}:${txnId}`, s = sends.get(k);
  sends.set(k, { n: (s?.n || 0) + (isResend ? 1 : 0), last: Date.now() });
}

const wrap = (fn) => async (req, res) => {
  const u = req.user || {};
  if (!u.hospital_id || u.role === "patient") return res.status(403).json({ message: "Only hospital staff can use ABHA." });
  if (!process.env.ABDM_CLIENT_ID || !process.env.ABDM_CLIENT_SECRET) return res.status(503).json({ message: "ABHA is not set up yet. Add the ABDM keys in the server settings." });
  try { await fn(req, res); } catch (e) { res.status(e.status || 500).json({ message: e.message, code: e.code }); }
};
const json = (fn) => wrap(async (req, res) => res.json(await fn(req.body || {}, req)));

// ---- consent: five declarations and two confirmations, stored before the Aadhaar number is sent ----
const workerName = async (id) => {
  const { rows } = await pool.query("SELECT first_name, last_name FROM employees WHERE employee_id = $1", [id]);
  return rows[0] ? `${rows[0].first_name} ${rows[0].last_name}`.trim() : "";
};
router.get("/consent-info", wrap(async (req, res) => res.json({ workerName: await workerName(req.user.id) })));

router.post("/consent", json(async ({ beneficiaryName, agreed }, req) => {
  const name = String(beneficiaryName || "").trim();
  if (!name) throw fail("Enter the patient's name first.");
  // declarations 1, 3, 4, 5 and both confirmations; declaration 2 (other ID) stays unticked on this path
  if (!Array.isArray(agreed) || ["d1", "d3", "d4", "d5", "worker", "patient"].some((k) => !agreed.includes(k)) || agreed.includes("d2")) throw fail("Tick every declaration and both confirmations to go on.");
  const { rows } = await pool.query(
    "INSERT INTO abha_consent (hospital_id, employee_id, worker_name, beneficiary_name, version) VALUES ($1,$2,$3,$4,'1.4') RETURNING consent_id",
    [req.user.hospital_id, req.user.id, await workerName(req.user.id), name]);
  return { consentId: rows[0].consent_id };
}));

async function consentOk(req, consentId) {
  const { rows } = await pool.query("SELECT 1 FROM abha_consent WHERE consent_id = $1 AND hospital_id = $2 AND employee_id = $3 AND created_at > now() - interval '1 hour'", [Number(consentId) || 0, req.user.hospital_id, req.user.id]);
  if (!rows.length) throw fail("Please agree to the consent first.", 400);
}

// ---- create ABHA by Aadhaar OTP ----
router.post("/create/otp", json(async ({ aadhaar, txnId, consentId }, req) => {
  if (!/^[\d ]+$/.test(String(aadhaar || ""))) throw fail("Aadhaar Number is not valid"); // digits only: a letter or sign is refused, and nothing is sent
  const a = digits(aadhaar, 12, "Aadhaar", "Aadhaar Number is not valid");
  if (txnId) mine(req, txnId); else await consentOk(req, consentId);
  const resend = !!txnId;
  if (resend) allowResend("a", txnId);
  const b = await post("/v3/enrollment/request/otp", { txnId: txnId || "", scope: ["abha-enrol"], loginHint: "aadhaar", loginId: await enc(a), otpSystem: "aadhaar" });
  noteSend("a", b.txnId, resend);
  remember(b.txnId, req);
  return { txnId: b.txnId, message: b.message };
}));

router.post("/create/confirm", json(async ({ txnId, otp, mobile, consentId }, req) => {
  mine(req, txnId);
  await consentOk(req, consentId);
  const m = digits(String(mobile || "").replace(/\D/g, "").slice(-10), 10, "Mobile number");
  const b = await post("/v3/enrollment/enrol/byAadhaar", { txnId, scope: ["abha-enrol"], authData: { authMethods: ["otp"], otp: { txnId, otpValue: await enc(otpOf(otp)), mobile: await enc(m) } }, consent: { code: "abha-enrollment", version: "1.4" } });
  const id = b.txnId || txnId;
  remember(id, req, b.tokens?.token);
  const p = profileOf(b.ABHAProfile);
  if (p.abhaNumber) await pool.query("UPDATE abha_consent SET abha_number = $1 WHERE consent_id = $2 AND hospital_id = $3", [p.abhaNumber, Number(consentId), req.user.hospital_id]);
  // an Aadhaar that already holds an ABHA answers 200 with isNew false: carry on exactly the same.
  // The ABHA keeps the Aadhaar mobile unless ours was verified: if the last digits differ, ask for the mobile OTP.
  return { ...p, txnId: id, isNew: b.isNew !== false, message: b.message || "", needsMobileVerify: last4(p.mobile) !== last4(m), mobileEntered: m };
}));

// communication mobile different from the Aadhaar one: verify it with its own OTP (same resend rules)
router.post("/mobile/otp", json(async ({ txnId, mobile }, req) => {
  mine(req, txnId);
  const m = digits(String(mobile || "").replace(/\D/g, "").slice(-10), 10, "Mobile number");
  allowResend("m", txnId);
  const again = sends.has(`m:${txnId}`);
  const b = await post("/v3/enrollment/request/otp", { txnId, scope: ["abha-enrol", "mobile-verify"], loginHint: "mobile", loginId: await enc(m), otpSystem: "abdm" });
  noteSend("m", txnId, again);
  return { txnId: b.txnId || txnId, message: b.message };
}));

router.post("/mobile/confirm", json(async ({ txnId, otp }, req) => {
  const t = mine(req, txnId);
  await post("/v3/enrollment/auth/byAbdm", { scope: ["abha-enrol", "mobile-verify"], authData: { authMethods: ["otp"], otp: { txnId, otpValue: await enc(otpOf(otp)) } } });
  return profileOf(await get("/v3/profile/account", { "X-token": `Bearer ${t.x}` }));
}));

// ---- ABHA address ----
router.get("/address/suggestions", wrap(async (req, res) => {
  mine(req, req.query.txnId);
  const b = await get("/v3/enrollment/enrol/suggestion", { TRANSACTION_ID: String(req.query.txnId) });
  res.json({ list: b.abhaAddressList || [], suffix: SUFFIX() });
}));

const addressRules = (name) => {
  const full = name + SUFFIX();
  return full.length >= 8 && full.length <= 18 && /^[A-Za-z0-9._]+$/.test(name) && (name.match(/\./g) || []).length <= 1 && (name.match(/_/g) || []).length <= 1 && !/^[._]|[._]$/.test(name);
};
router.post("/address/create", json(async ({ txnId, abhaAddress }, req) => {
  mine(req, txnId);
  const name = String(abhaAddress || "").trim().replace(/@.*$/, "");
  if (!addressRules(name)) throw fail("This ABHA address does not follow the rules.");
  try {
    const b = await post("/v3/enrollment/enrol/abha-address", { txnId, abhaAddress: name, preferred: 1 });
    return { abhaAddress: b.preferredAbhaAddress || name + SUFFIX(), abhaNumber: b.healthIdNumber || "" };
  } catch (e) {
    if (/exist|already|taken|in use/i.test(e.message)) throw fail("ABHA address already exists.", 409, "EXISTS");
    throw e;
  }
}));

// ---- profile and card, read with the user token held here ----
router.get("/profile", wrap(async (req, res) => {
  const t = mine(req, req.query.txnId);
  res.json(profileOf(await get(t.phr ? "/v3/phr/web/login/profile/abha-profile" : "/v3/profile/account", { "X-token": `Bearer ${t.x}` })));
}));
router.get("/card", wrap(async (req, res) => {
  const t = mine(req, req.query.txnId);
  const r = await call(`${BASE()}${t.phr ? "/v3/phr/web/login/profile/abha/phr-card" : "/v3/profile/account/abha-card"}`, { headers: await authed({ "X-token": `Bearer ${t.x}` }) }, true);
  res.type(r.headers.get("content-type") || "image/png").send(Buffer.from(await r.arrayBuffer()));
}));

// ---- one ABHA, one patient; and a returning patient is found, not registered twice ----
router.post("/match", json(async ({ abhaNumber, name, gender, dob, mobile }, req) => {
  const hid = req.user.hospital_id, abha = String(abhaNumber || "").replace(/\D/g, "");
  let linked = null;
  if (abha) {
    const r = await pool.query("SELECT patient_id, umr_no, first_name, last_name, gender, date_of_birth FROM patients WHERE hospital_id = $1 AND regexp_replace(coalesce(abha_id,''), '\\D', '', 'g') = $2 LIMIT 1", [hid, abha]);
    linked = r.rows[0] || null;
  }
  const m10 = String(mobile || "").replace(/\D/g, "").slice(-10), nm = String(name || "").trim().toLowerCase();
  let similar = [];
  if (!linked && m10.length === 10 && nm) {
    const yob = Number(String(dob || "").match(/(19|20)\d{2}/)?.[0]) || null;
    const r = await pool.query(
      `SELECT p.patient_id, p.umr_no, p.first_name, p.last_name FROM patients p JOIN communication c ON c.contact_id = p.contact_id
       WHERE p.hospital_id = $1 AND right(regexp_replace(coalesce(c.phone_number,''), '\\D', '', 'g'), 10) = $2
         AND lower(trim(p.first_name || ' ' || p.last_name)) = $3
         AND ($4::text = '' OR lower(left(coalesce(p.gender,''),1)) = $4)
         AND ($5::int IS NULL OR p.date_of_birth IS NULL OR extract(year FROM p.date_of_birth) = $5) LIMIT 5`,
      [hid, m10, nm, String(gender || "").slice(0, 1).toLowerCase(), yob]);
    similar = r.rows;
  }
  return { linked, similar };
}));

// tag the ABHA number to an existing patient (only if no other patient holds it)
router.post("/link", json(async ({ patientId, abhaNumber }, req) => {
  const abha = String(abhaNumber || "").replace(/\D/g, "");
  if (abha.length !== 14) throw fail("ABHA number must be 14 digits");
  const hid = req.user.hospital_id;
  const t = await pool.query("SELECT 1 FROM patients WHERE hospital_id = $1 AND patient_id <> $2 AND regexp_replace(coalesce(abha_id,''), '\\D', '', 'g') = $3", [hid, Number(patientId) || 0, abha]);
  if (t.rows.length) throw fail("This ABHA number is already linked to another patient.", 409);
  const r = await pool.query("UPDATE patients SET abha_id = $1 WHERE hospital_id = $2 AND patient_id = $3 RETURNING patient_id", [String(abhaNumber), hid, Number(patientId) || 0]);
  if (!r.rowCount) throw fail("Patient not found", 404);
  return { ok: true };
}));

// ---- log in / find an existing ABHA: by ABHA number, Aadhaar, mobile search, or ABHA address ----
const PHR = "/v3/phr/web/login/abha";
const phrBody = (txnId, otp, scope) => ({ scope, authData: { authMethods: ["otp"], otp: { txnId, otpValue: otp } } });
const scopeOf = (mode, via) => {
  if (mode === "address") return ["abha-address-login", via === "aadhaar" ? "aadhaar-verify" : "mobile-verify"];
  if (mode === "aadhaar" || via === "aadhaar") return ["abha-login", "aadhaar-verify"];
  return ["abha-login", "mobile-verify"];
};
const accountOf = (a = {}) => ({ abhaNumber: a.ABHANumber || a.abhaNumber || "", abhaAddress: a.preferredAbhaAddress || "", name: a.name || "", status: a.status || "" });

// find by mobile, step 1: list every ABHA on this mobile before any OTP is sent
router.post("/find/search", json(async ({ mobile }, req) => {
  const m = String(mobile || "");
  if (!/^\d{10}$/.test(m)) throw fail("Please enter a valid mobile number.");
  let b;
  try { b = await post("/v3/profile/account/abha/search", { scope: ["search-abha"], mobile: await enc(m) }); }
  catch (e) { if (e.code === "ABDM-1114" || /not found/i.test(e.message)) throw fail("ABHA details not found. We did not find any ABHA number linked to this mobile number. Please use an ABHA-linked mobile number.", 404, "NOT_FOUND"); throw e; }
  const list = b.ABHA || b.mappedABHAList || b.accounts || b.abhaList || [];
  if (!list.length) throw fail("ABHA details not found. We did not find any ABHA number linked to this mobile number. Please use an ABHA-linked mobile number.", 404, "NOT_FOUND");
  remember(b.txnId, req);
  return { txnId: b.txnId, list: list.map((a, i) => ({ index: a.index ?? i, abhaNumber: a.ABHANumber || a.abhaNumber || "", abhaAddress: a.preferredAbhaAddress || a.abhaAddress || "", name: a.name || "" })) };
}));

router.post("/login/otp", json(async ({ mode, value, via, txnId, index, consentId, searchTxn }, req) => {
  const resend = !!txnId;
  if (resend) { mine(req, txnId); allowResend("l", txnId); }
  let b;
  if (mode === "abha") {
    b = await post("/v3/profile/login/request/otp", { scope: scopeOf(mode, via), loginHint: "abha-number", loginId: await enc(dashed(digits(value, 14, "ABHA number"))), otpSystem: via === "aadhaar" ? "aadhaar" : "abdm" });
  } else if (mode === "aadhaar") {
    if (!/^[\d ]+$/.test(String(value || ""))) throw fail("Aadhaar Number is not valid");
    const a = digits(value, 12, "Aadhaar", "Aadhaar Number is not valid");
    if (!resend) await consentOk(req, consentId);
    try { b = await post("/v3/profile/login/request/otp", { scope: scopeOf(mode), loginHint: "aadhaar", loginId: await enc(a), otpSystem: "aadhaar" }); }
    catch (e) { if (e.code === "ABDM-1114") throw fail("NO ABHA user registered with this Aadhaar Number", 404, "NOT_FOUND"); throw e; }
  } else if (mode === "find") {
    mine(req, searchTxn);
    b = await post("/v3/profile/login/request/otp", { scope: ["abha-login", "search-abha", "mobile-verify"], loginHint: "index", loginId: await enc(String(Number(index) || 0)), otpSystem: "abdm", txnId: searchTxn });
  } else if (mode === "address") {
    const addr = String(value || "").trim().toLowerCase();
    if (!/^[a-z0-9._]+@(sbx|abdm)$/.test(addr)) throw fail("Enter the full ABHA address, like name@abdm");
    try { await post(`${PHR}/search`, { abhaAddress: addr }); } catch (e) { if (/not found|exist/i.test(e.message)) throw fail("ABHA address not found.", 404, "NOT_FOUND"); throw e; }
    b = await post(`${PHR}/request/otp`, { scope: scopeOf(mode, via), loginHint: "abha-address", loginId: await enc(addr), otpSystem: via === "aadhaar" ? "aadhaar" : "abdm" });
  } else throw fail("Choose how to log in");
  noteSend("l", b.txnId, resend);
  remember(b.txnId, req);
  return { txnId: b.txnId, message: b.message };
}));

// a short-lived token is exchanged at the account selection call; one that came with a refresh token is already the user token
async function openAccount(req, txnId, t, abhaNumber) {
  const phr = !!t.phr;
  let x = t.t;
  if (!phr && !t.hasRefresh) x = (await post("/v3/profile/login/verify/user", { ABHANumber: abhaNumber, txnId, scope: ["abha-login"] }, { "T-token": `Bearer ${t.t}` })).token;
  remember(txnId, req, x); txns.get(txnId).phr = phr;
  const p = await get(phr ? `${PHR.replace("/login/abha", "")}/login/profile/abha-profile` : "/v3/profile/account", { "X-token": `Bearer ${x}` });
  return { ...profileOf(p), txnId };
}

router.post("/login/confirm", json(async ({ mode, txnId, otp, via }, req) => {
  mine(req, txnId);
  const scope = scopeOf(mode, via), code = await enc(otpOf(otp));
  const b = mode === "address" ? await post(`${PHR}/verify`, phrBody(txnId, code, scope)) : await post("/v3/profile/login/verify", phrBody(txnId, code, scope));
  if (b.authResult && b.authResult !== "success") throw fail(b.message || "ABDM could not verify this OTP");
  const id = b.txnId || txnId, phr = mode === "address";
  const accounts = b.accounts || [];
  const t = { t: b.token || b.tokens?.token, hasRefresh: !!b.refreshToken, phr };
  remember(id, req, null); Object.assign(txns.get(id), { t: t.t, hasRefresh: t.hasRefresh, phr });
  if (accounts.length > 1) return { txnId: id, accounts: accounts.map(accountOf) };
  if (!phr && accounts.length === 0 && !t.t) return { txnId: id, accounts: [] };
  return openAccount(req, id, txns.get(id), accounts[0]?.ABHANumber || b.ABHAProfile?.ABHANumber || "");
}));

router.post("/login/select", json(async ({ txnId, abhaNumber }, req) => openAccount(req, txnId, mine(req, txnId), String(abhaNumber || ""))));

// ABHA mobile differs from the one in our record: offer to change it (OTP to the new mobile)
router.post("/mobile-update/otp", json(async ({ txnId, mobile }, req) => {
  const t = mine(req, txnId);
  const m = digits(String(mobile || "").replace(/\D/g, "").slice(-10), 10, "Mobile number");
  allowResend("u", txnId);
  const again = sends.has(`u:${txnId}`);
  const b = await post("/v3/profile/account/request/otp", { scope: ["abha-profile", "mobile-verify"], loginHint: "mobile", loginId: await enc(m), otpSystem: "abdm" }, { "X-token": `Bearer ${t.x}` });
  noteSend("u", txnId, again);
  remember(b.txnId, req); if (b.txnId !== txnId) txns.get(b.txnId).x = t.x;
  return { txnId: b.txnId, message: b.message };
}));
router.post("/mobile-update/confirm", json(async ({ txnId, otp }, req) => {
  const t = mine(req, txnId);
  await post("/v3/profile/account/verify", { scope: ["abha-profile", "mobile-verify"], authData: { authMethods: ["otp"], otp: { txnId, otpValue: await enc(otpOf(otp)) } } }, { "X-token": `Bearer ${t.x}` });
  return profileOf(await get("/v3/profile/account", { "X-token": `Bearer ${t.x}` }));
}));

// ---- scan and share at the counter (ABDM M1: SHARE_PATIENT_PROFILE_701, 702) ----
// ABDM posts the shared profile to /api/v3/hip/patient/share (public, no login). We answer 200 first,
// register or match the patient, give a queue token, then send it back on /patient-share/v3/on-share.
// ponytail: the caller's signature is not checked (ABDM publishes no verification step for this callback); the facility id must match a
// clinic and a Bearer token must be present. Care-context creation belongs to M2 and is not done here.
export const shareRouter = express.Router();
const TOKEN_EXPIRY = () => Number(process.env.ABDM_TOKEN_EXPIRY) || 3600; // unit not stated in the spec: confirm at onboarding
const g = (c) => ({ M: "male", F: "female", O: "other" }[String(c || "").toUpperCase()] || "");
const maskPhone = (b) => JSON.stringify(b, (k, v) => (k === "phoneNumber" || k === "mobile" ? String(v).replace(/\d(?=\d{2})/g, "x") : v));

async function registerShared(h, p) {
  const phone = String(p.phoneNumber || p.mobile || "").replace(/\D/g, "").slice(-10);
  const abhaNo = String(p.abhaNumber || "").replace(/\D/g, "");
  const full = String(p.name || "").trim().replace(/\s+/g, " ");
  const [first, ...rest] = full.split(" ");
  const last = rest.join(" ") || "-";
  const gender = g(p.gender), year = Number(p.yearOfBirth) || null;
  const m = String(p.monthOfBirth || "").padStart(2, "0"), d = String(p.dayOfBirth || "").padStart(2, "0");
  const dob = year ? `${year}-${/^\d\d$/.test(m) && m !== "00" ? m : "01"}-${/^\d\d$/.test(d) && d !== "00" ? d : "01"}` : null;
  // certain match: same ABHA number, or same name + mobile + gender + birth year
  let hit = abhaNo.length >= 14 ? (await pool.query(`SELECT patient_id, umr_no, abha_address FROM patients WHERE hospital_id=$1 AND regexp_replace(COALESCE(abha_id,''),'\\D','','g')=$2 LIMIT 1`, [h, abhaNo])).rows[0] : null;
  if (!hit && phone.length === 10 && full) hit = (await pool.query(
    `SELECT p.patient_id, p.umr_no, p.abha_address FROM patients p JOIN communication c ON c.contact_id=p.contact_id
      WHERE p.hospital_id=$1 AND right(regexp_replace(COALESCE(c.phone_number,''),'\\D','','g'),10)=$2
        AND lower(trim(concat_ws(' ',p.first_name,NULLIF(p.last_name,'-'))))=lower($3) AND lower(COALESCE(p.gender,''))=$4
        AND ($5::int IS NULL OR EXTRACT(YEAR FROM p.date_of_birth)=$5) LIMIT 1`, [h, phone, full, gender, year])).rows[0];
  if (hit) {
    // same person, another ABHA address: update the one record, never a second
    if (p.abhaAddress && hit.abha_address !== p.abhaAddress) await pool.query("UPDATE patients SET abha_address=$1, updated_at=NOW() WHERE patient_id=$2", [p.abhaAddress, hit.patient_id]);
    return { ...hit, isNew: false };
  }
  const a = p.address || {};
  const addr = (await pool.query(`INSERT INTO address (hospital_id, address_line1, district, state, postal_code, address_type, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,'Home',NOW(),NOW()) RETURNING address_id`,
    [h, a.line || null, a.district || null, a.state || null, a.pincode || null])).rows[0].address_id;
  const contact = (await pool.query(`INSERT INTO communication (hospital_id, phone_number, contact_type, is_active, created_at, updated_at) VALUES ($1,$2,'Primary',true,NOW(),NOW()) RETURNING contact_id`, [h, phone || null])).rows[0].contact_id;
  const umr = await generateUMR();
  const age = year ? new Date().getFullYear() - year : null;
  const row = (await pool.query(`INSERT INTO patients (first_name,last_name,date_of_birth,gender,abha_id,abha_address,address_id,contact_id,age,hospital_id,umr_no,is_main_profile,created_at,updated_at)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true,NOW(),NOW()) RETURNING patient_id, umr_no`,
    [first || "-", last, dob, gender || null, p.abhaNumber || null, p.abhaAddress || null, addr, contact, age, h, umr])).rows[0];
  return { ...row, isNew: true };
}

// one open entry per person per counter per day: scanning the same code again changes nothing; another counter makes a new entry
async function queueFor(h, patientId, counter, abhaAddress) {
  const open = (await pool.query(`SELECT queue_id, token_number FROM abdm_queue WHERE hospital_id=$1 AND patient_id=$2 AND counter_id=$3 AND status='open' AND created_at::date=CURRENT_DATE LIMIT 1`, [h, patientId, counter])).rows[0];
  if (open) return { ...open, fresh: false };
  const n = (await pool.query(`SELECT COALESCE(MAX(token_number),0)+1 AS n FROM abdm_queue WHERE hospital_id=$1 AND counter_id=$2 AND created_at::date=CURRENT_DATE`, [h, counter])).rows[0].n;
  const row = (await pool.query(`INSERT INTO abdm_queue (hospital_id, patient_id, counter_id, token_number, abha_address, expires_at, created_at, updated_at) VALUES ($1,$2,$3,$4,$5,NOW()+($6||' seconds')::interval,NOW(),NOW()) RETURNING queue_id, token_number`, [h, patientId, counter, n, abhaAddress || null, String(TOKEN_EXPIRY())])).rows[0];
  return { ...row, fresh: true };
}

async function onShare(requestId, abhaAddress, counter, tokenNumber) {
  const body = { acknowledgement: { status: "SUCCESS", abhaAddress, profile: { context: counter, tokenNumber: String(tokenNumber), expiry: TOKEN_EXPIRY() } }, response: { requestId } };
  const url = `${live() ? "https://apis.abdm.gov.in" : "https://dev.abdm.gov.in"}/api/hiecm/patient-share/v3/on-share`;
  const r = await fetch(url, { method: "POST", headers: await authed(), body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  if (!r.ok) console.error("ABDM on-share refused", r.status, (await r.text().catch(() => "")).slice(0, 300));
}

shareRouter.post("/api/v3/hip/patient/share", express.json(), async (req, res) => {
  const b = req.body || {};
  console.log("ABDM share received", maskPhone(b)); // the whole body on arrival, phone masked
  const hip = String(req.get("X-HIP-ID") || b.metaData?.hipId || "");
  const p = b.profile?.patient;
  const counter = String(b.metaData?.context || "");
  const requestId = String(b.requestId || req.get("REQUEST-ID") || "");
  if (!/^Bearer \S+/.test(req.get("Authorization") || "") || !hip || !p || !counter || !requestId) return res.status(400).json({ message: "Not a valid profile share" });
  const hosp = (await pool.query("SELECT hospital_id FROM hospital_info WHERE abdm_hip_id=$1", [hip])).rows[0];
  if (!hosp) return res.status(404).json({ message: "Unknown facility" });
  res.status(200).json({}); // answer first, work after
  try {
    const pat = await registerShared(hosp.hospital_id, p);
    const q = await queueFor(hosp.hospital_id, pat.patient_id, counter, p.abhaAddress);
    await onShare(requestId, p.abhaAddress, counter, q.token_number);
  } catch (e) { console.error("ABDM share failed:", e.message); }
});

// staff: the clinic's facility id, the QR link per counter, and today's shared check-ins
const staff = (fn) => async (req, res) => {
  const u = req.user || {};
  if (!u.hospital_id || u.role === "patient") return res.status(403).json({ message: "Only hospital staff can use this." });
  try { await fn(req, res, u.hospital_id); } catch (e) { res.status(e.status || 500).json({ message: e.message }); }
};
router.get("/share/info", staff(async (req, res, h) => {
  const { rows } = await pool.query("SELECT abdm_hip_id FROM hospital_info WHERE hospital_id=$1", [h]);
  const queue = (await pool.query(`SELECT q.queue_id, q.counter_id, q.token_number, q.status, q.created_at, p.umr_no, p.first_name, p.last_name
      FROM abdm_queue q JOIN patients p ON p.patient_id=q.patient_id WHERE q.hospital_id=$1 AND q.created_at::date=CURRENT_DATE ORDER BY q.created_at DESC LIMIT 100`, [h])).rows;
  res.json({ hipId: rows[0]?.abdm_hip_id || "", host: live() ? "https://phr.abdm.gov.in" : "https://phrsbx.abdm.gov.in", queue });
}));
router.put("/share/hip-id", staff(async (req, res, h) => {
  const id = String(req.body?.hipId || "").trim();
  if (id && !/^[A-Za-z0-9_-]{4,40}$/.test(id)) throw fail("Enter the facility ID exactly as it is in the Health Facility Registry");
  await pool.query("UPDATE hospital_info SET abdm_hip_id=$1 WHERE hospital_id=$2", [id || null, h]);
  res.json({ hipId: id });
}));
router.post("/share/queue/:id/close", staff(async (req, res, h) => {
  await pool.query("UPDATE abdm_queue SET status='closed', updated_at=NOW() WHERE queue_id=$1 AND hospital_id=$2", [req.params.id, h]);
  res.json({ ok: true });
}));

export { live, authed, fail };
export default router;
