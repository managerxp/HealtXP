// ABDM M2, as the provider (HIP): link a patient's visits to their ABHA so other facilities can find them.
// Two ways: we push (token, then link care contexts) or the patient pulls from the phone app (discover, init, confirm).
// A care context is one OPD visit. Records behind it (FHIR bundles) and the encrypted push are the next stretch.
// ponytail: callbacks are accepted only with a Bearer token and for one of our facilities (X-HIP-ID) or an answer to a call we made;
// ABDM publishes no way to verify the token's signature. The linking OTP goes to the patient on WhatsApp (DIRECT: we send it, the phone app passes back what they typed).
import express from "express";
import crypto from "crypto";
import pool from "../config/database.js";
import { live, authed, fail } from "./abdm.js";
import { buildOpConsultBundle } from "../utils/fhirOpConsult.js";
import { buildLabBundle, buildInvoiceBundle, buildDischargeBundle } from "../utils/fhirRecords.js";
import { sendTemplateText, whatsappReady } from "../services/whatsappService.js";

export const hipCallbacks = express.Router();
export const hipStaff = express.Router();

const GW = () => (live() ? "https://apis.abdm.gov.in" : "https://dev.abdm.gov.in");
const TYPES = ["OPConsultation", "DiagnosticReport", "Invoice", "DischargeSummary"]; // record types we can write
// the OTP goes out as a WhatsApp template (the clinic's login-code template unless ABDM_LINK_OTP_TEMPLATE names another); tests swap the sender
let sendOtp = async ({ to, otp, hospitalId }) => {
  const template = process.env.ABDM_LINK_OTP_TEMPLATE || process.env.WHATSAPP_OTP_TEMPLATE || "healthxp_login_otp";
  if (!whatsappReady() || !template) throw new Error("WhatsApp is not set up for sending codes");
  const name = (await pool.query("SELECT hospital_name FROM hospital_info WHERE hospital_id=$1", [hospitalId])).rows[0]?.hospital_name || "HealthXP";
  await sendTemplateText({ to, template, language: process.env.WHATSAPP_OTP_LANG || "en_US", params: [otp, name], buttons: [otp], hospitalId });
};
export const setOtpSender = (fn) => { sendOtp = fn; };
const hashOtp = (txn, otp) => crypto.createHash("sha256").update(`${txn}:${otp}`).digest("hex");
const quiet = (b) => JSON.stringify(b, (k, v) => (/token|otp/i.test(k) && typeof v === "string" ? "***" : v)).slice(0, 4000);
const last10 = (s) => String(s || "").replace(/\D/g, "").slice(-10);

// ---- sending to the gateway; every call is remembered by its REQUEST-ID so the answer can be matched ----
export async function send(path, { hospital, kind, patientId, hip, extra = {}, body, sent }) {
  const headers = await authed({ ...(hip ? { "X-HIP-ID": hip } : {}), ...extra });
  const id = headers["REQUEST-ID"];
  await pool.query("INSERT INTO abdm_requests (hospital_id, request_id, kind, patient_id, sent) VALUES ($1,$2,$3,$4,$5)", [hospital, id, kind, patientId || null, sent ? JSON.stringify(sent) : null]);
  console.log("ABDM out", kind, id);
  const r = await fetch(`${GW()}${path}`, { method: "POST", headers, body: JSON.stringify(body), signal: AbortSignal.timeout(20000) });
  const text = await r.text().catch(() => "");
  if (!r.ok) { let m = text; try { const j = JSON.parse(text); m = j.message || j.error?.message || text; } catch { /* keep text */ } throw fail(m || `ABDM said no (${r.status})`, 400); }
  return id; // 202: the answer arrives on our callback
}

export async function hipOf(h) { return (await pool.query("SELECT abdm_hip_id FROM hospital_info WHERE hospital_id=$1", [h])).rows[0]?.abdm_hip_id; }

// ---- care contexts: one per OPD visit, named for the patient, never with a diagnosis ----
async function ensureCareContexts(h, patientId) {
  await pool.query(`INSERT INTO abdm_care_contexts (hospital_id, patient_id, visit_id, reference_number, display)
    SELECT v.hospital_id, v.patient_id, v.visit_id, 'OPD-' || v.visit_id, 'OPD records for ' || to_char(v.visit_date, 'DD Mon YYYY')
      FROM opd_visits v WHERE v.hospital_id=$1 AND v.patient_id=$2
    ON CONFLICT (hospital_id, reference_number) DO NOTHING`, [h, patientId]);
  await pool.query(`INSERT INTO abdm_care_contexts (hospital_id, patient_id, visit_id, reference_number, display, hi_type, occurred_at)
    SELECT v.hospital_id, v.patient_id, v.visit_id, 'LAB-' || v.visit_id, 'Lab results for ' || to_char(v.visit_date, 'DD Mon YYYY'), 'DiagnosticReport', v.visit_date
      FROM opd_visits v WHERE v.hospital_id=$1 AND v.patient_id=$2 AND EXISTS (SELECT 1 FROM lab_test_result_entry r WHERE r.visit_id=v.visit_id)
    UNION ALL
    SELECT v.hospital_id, v.patient_id, v.visit_id, 'BILL-' || v.visit_id, 'Invoice for ' || to_char(v.visit_date, 'DD Mon YYYY'), 'Invoice', v.visit_date
      FROM opd_visits v WHERE v.hospital_id=$1 AND v.patient_id=$2 AND EXISTS (SELECT 1 FROM billing_invoice b WHERE b.visits_id=v.visit_id)
    UNION ALL
    SELECT s.hospital_id, s.patient_id, NULL, 'IPD-' || s.admission_id, 'Discharge summary for ' || to_char(s.discharge_date, 'DD Mon YYYY'), 'DischargeSummary', s.discharge_date
      FROM discharge_summaries s WHERE s.hospital_id=$1 AND s.patient_id=$2
    ON CONFLICT (hospital_id, reference_number) DO NOTHING`, [h, patientId]);
  await pool.query("UPDATE abdm_care_contexts cc SET occurred_at=v.visit_date FROM opd_visits v WHERE cc.visit_id=v.visit_id AND cc.occurred_at IS NULL AND cc.hospital_id=$1 AND cc.patient_id=$2", [h, patientId]);
  await pool.query("UPDATE abdm_care_contexts SET admission_id=substring(reference_number from 5)::int WHERE reference_number LIKE 'IPD-%' AND admission_id IS NULL AND hospital_id=$1 AND patient_id=$2", [h, patientId]);
  const rows = (await pool.query("SELECT care_context_id, reference_number, display, hi_type, linked_at, occurred_at FROM abdm_care_contexts WHERE hospital_id=$1 AND patient_id=$2 ORDER BY care_context_id", [h, patientId])).rows;
  // a visit with nothing recorded is never offered to ABDM: another facility would find it and get nothing
  for (const c of rows) c.hasRecord = (await bundleFor(h, c.care_context_id).catch(() => ({ problems: ["x"] }))).problems.length === 0;
  return rows;
}
const shape = (p, allCcs) => TYPES.filter((t) => allCcs.some((c) => c.hi_type === t)).map((hiType) => { const ccs = allCcs.filter((c) => c.hi_type === hiType); return ({ referenceNumber: p.umr_no || String(p.patient_id), display: `Records for ${p.first_name} ${p.last_name !== "-" ? p.last_name : ""}`.trim(), careContexts: ccs.map((c) => ({ referenceNumber: c.reference_number, display: c.display })), hiType, count: ccs.length }); });

// ---- staff: link a patient (HIP initiated) ----
export const staff = (fn) => async (req, res) => {
  const u = req.user || {};
  if (!u.hospital_id || u.role === "patient") return res.status(403).json({ message: "Only hospital staff can use this." });
  if (!process.env.ABDM_CLIENT_ID || !process.env.ABDM_CLIENT_SECRET) return res.status(503).json({ message: "ABDM is not set up yet. Add the ABDM keys in the server settings." });
  try { await fn(req, res, u.hospital_id); } catch (e) { res.status(e.status || 500).json({ message: e.message, code: e.code }); }
};
export const patientOf = async (h, id) => {
  const p = (await pool.query("SELECT p.patient_id, p.umr_no, p.first_name, p.last_name, p.gender, p.date_of_birth, p.abha_id, p.abha_address FROM patients p WHERE p.hospital_id=$1 AND p.patient_id=$2", [h, id])).rows[0];
  if (!p) throw fail("Patient not found", 404);
  return p;
};

hipStaff.get("/care-contexts/:patientId", staff(async (req, res, h) => {
  const p = await patientOf(h, req.params.patientId);
  const list = await ensureCareContexts(h, p.patient_id);
  const t = (await pool.query("SELECT expires_at FROM abdm_link_tokens WHERE hospital_id=$1 AND patient_id=$2 AND expires_at>NOW() ORDER BY expires_at DESC LIMIT 1", [h, p.patient_id])).rows[0];
  res.json({ careContexts: list, linkedCount: list.filter((c) => c.linked_at).length, notFindable: list.filter((c) => c.hasRecord && !c.linked_at).length, nothingRecorded: list.filter((c) => !c.hasRecord).length, tokenValidUntil: t?.expires_at || null });
}));

// step 1: ask ABDM for a link token (reuse a valid one). Step 2 happens when the token arrives, or right away if we hold one.
hipStaff.post("/link/:patientId", staff(async (req, res, h) => {
  const p = await patientOf(h, req.params.patientId);
  const hip = await hipOf(h);
  if (!hip) throw fail("Save the clinic's facility ID first (ABHA window, Scan and share tab).");
  if (!p.abha_address || !p.abha_id) throw fail("This patient has no ABHA number and address yet.");
  const ccs = (await ensureCareContexts(h, p.patient_id)).filter((c) => c.hasRecord && !c.linked_at);
  if (!ccs.length) throw fail("None of this patient's visits has anything recorded to link yet.");
  const tok = (await pool.query("SELECT token FROM abdm_link_tokens WHERE hospital_id=$1 AND patient_id=$2 AND expires_at>NOW() ORDER BY expires_at DESC LIMIT 1", [h, p.patient_id])).rows[0];
  if (tok) { await linkNow(h, p, hip, tok.token, ccs); return res.json({ status: "linking", message: "Linking sent to ABDM." }); }
  const yob = p.date_of_birth ? new Date(p.date_of_birth).getFullYear() : undefined;
  await send("/api/hiecm/v3/token/generate-token", { hospital: h, kind: "token", patientId: p.patient_id, hip,
    body: { abhaNumber: String(p.abha_id).replace(/\D/g, ""), abhaAddress: p.abha_address, name: `${p.first_name} ${p.last_name !== "-" ? p.last_name : ""}`.trim(), gender: { male: "M", female: "F" }[String(p.gender).toLowerCase()] || "O", yearOfBirth: yob } });
  res.json({ status: "waiting", message: "Asked ABDM for a link token. Linking carries on when it arrives." });
}));

async function linkNow(h, p, hip, token, ccs) {
  await send("/api/hiecm/hip/v3/link/carecontext", { hospital: h, kind: "link", patientId: p.patient_id, hip, extra: { "X-LINK-TOKEN": token },
    body: { abhaNumber: String(p.abha_id).replace(/\D/g, ""), abhaAddress: p.abha_address, patient: shape(p, ccs) }, sent: ccs.map((c) => c.care_context_id) });
}

// the record behind one care context, built from what the clinic stored for that visit
export async function bundleFor(h, careContextId) {
  const cc = (await pool.query("SELECT * FROM abdm_care_contexts WHERE hospital_id=$1 AND care_context_id=$2", [h, careContextId])).rows[0];
  if (!cc) throw fail("Care context not found", 404);
  const one = async (sql, args) => (await pool.query(sql, args)).rows[0];
  const patient = await one("SELECT p.*, c.phone_number AS phone FROM patients p LEFT JOIN communication c ON c.contact_id=p.contact_id WHERE p.patient_id=$1 AND p.hospital_id=$2", [cc.patient_id, h]);
  const hosp = await one("SELECT hospital_name, abdm_hip_id FROM hospital_info WHERE hospital_id=$1", [h]);
  const doc = async (id) => (id && (await one("SELECT employee_id AS id, first_name, last_name FROM employees WHERE employee_id=$1", [id]))) || { id: 0, first_name: "Doctor", last_name: "" };
  const base = { hospital: { name: hosp.hospital_name, facilityId: hosp.abdm_hip_id }, patient };
  if (cc.hi_type === "DischargeSummary") {
    const summary = await one("SELECT * FROM discharge_summaries WHERE hospital_id=$1 AND admission_id=$2", [h, cc.admission_id]);
    if (!summary) throw fail("The discharge summary behind this care context is gone", 404);
    return buildDischargeBundle({ ...base, doctor: await doc(summary.created_by), summary });
  }
  const visit = await one("SELECT * FROM opd_visits WHERE hospital_id=$1 AND visit_id=$2", [h, cc.visit_id]);
  if (!visit) throw fail("The visit behind this care context is gone", 404);
  if (cc.hi_type === "DiagnosticReport") {
    const results = (await pool.query(`SELECT t.test_name, r.result_entry_date, r.result_data, r.ranges_data, r.remarks, r.result_entered_by FROM lab_test_result_entry r JOIN master_lab_tests t ON t.test_id=r.test_id
      WHERE r.hospital_id=$1 AND r.visit_id=$2 ORDER BY r.result_id`, [h, visit.visit_id])).rows;
    return buildLabBundle({ ...base, doctor: await doc(results[0]?.result_entered_by || visit.created_by), visit, results });
  }
  if (cc.hi_type === "Invoice") {
    const invoice = await one("SELECT * FROM billing_invoice WHERE hospital_id=$1 AND visits_id=$2 ORDER BY id LIMIT 1", [h, visit.visit_id]);
    if (!invoice) throw fail("The invoice behind this care context is gone", 404);
    const items = (await pool.query("SELECT service_name, quantity, unit_price, total_price FROM billing_invoice_items WHERE invoice_id=$1 ORDER BY id", [invoice.id])).rows;
    return buildInvoiceBundle({ ...base, doctor: await doc(invoice.created_by || visit.created_by), visit, invoice, items });
  }
  const prescriptions = (await pool.query("SELECT prescription_date, medicine, prescribed_by FROM prescriptions WHERE hospital_id=$1 AND visit_id=$2 ORDER BY prescription_date", [h, visit.visit_id])).rows;
  return buildOpConsultBundle({ ...base, doctor: await doc(prescriptions[0]?.prescribed_by || visit.created_by), visit, prescriptions });
}
hipStaff.get("/bundle/:careContextId", staff(async (req, res, h) => {
  const { bundle, problems } = await bundleFor(h, req.params.careContextId);
  res.json({ bundle, problems, ok: problems.length === 0 }); // for the desk to look over before anything is sent
}));

// ---- inbound guard: Bearer present, and the body is for a facility of ours or answers a call of ours ----
export async function guard(req, res, { answer }) {
  const b = req.body || {};
  console.log("ABDM in", req.path, quiet(b)); // whole body on arrival (codes hidden): the shapes are not all documented
  if (!/^Bearer \S+/.test(req.get("Authorization") || "")) { console.warn("ABDM callback refused: no bearer token", req.path); res.status(401).json({ message: "Unauthorised" }); return null; }
  if (answer) {
    const rid = b.resp?.requestId || b.response?.requestId || b.requestId;
    const r = rid && (await pool.query("SELECT request_id, hospital_id, kind, patient_id FROM abdm_requests WHERE request_id=$1", [rid])).rows[0];
    if (!r) { console.warn("ABDM callback refused: answers no call of ours", req.path); res.status(404).json({ message: "Unknown request" }); return null; }
    return { b, request: r, hospital: r.hospital_id };
  }
  const hip = String(req.get("X-HIP-ID") || req.get("X-HIU-ID") || b.hipId || "");
  const hosp = hip && (await pool.query("SELECT hospital_id FROM hospital_info WHERE abdm_hip_id=$1", [hip])).rows[0];
  if (!hosp) { console.warn("ABDM callback refused: not one of our facilities", req.path, hip); res.status(404).json({ message: "Unknown facility" }); return null; }
  return { b, hospital: hosp.hospital_id, hip };
}
export const safe = (fn) => async (req, res) => { try { await fn(req, res); } catch (e) { console.error("ABDM callback failed:", req.path, e.message); if (!res.headersSent) res.status(500).json({}); } };

// answers to our calls
hipCallbacks.post("/api/v3/hip/token/on-generate-token", express.json(), safe(async (req, res) => {
  const g = await guard(req, res, { answer: true }); if (!g) return;
  res.status(202).json({});
  const token = g.b.linkToken || g.b.token || g.b.link?.token;
  if (!token) return console.error("ABDM token answer carried no token:", g.b.error || "");
  await pool.query("UPDATE abdm_requests SET answer=$2, done=true WHERE request_id=$1", [g.request.request_id, JSON.stringify({ ok: true })]);
  // ponytail: validity assumed 6 months (ABDM test case HIP_INTI_LINK_504); read the real expiry from the answer when it carries one
  const days = 180;
  await pool.query("INSERT INTO abdm_link_tokens (hospital_id, patient_id, abha_address, token, expires_at) VALUES ($1,$2,$3,$4,NOW()+($5||' days')::interval)", [g.hospital, g.request.patient_id, g.b.abhaAddress || null, token, String(days)]);
  const p = await patientOf(g.hospital, g.request.patient_id);
  const todo = (await ensureCareContexts(g.hospital, p.patient_id)).filter((c) => c.hasRecord && !c.linked_at);
  if (todo.length) await linkNow(g.hospital, p, await hipOf(g.hospital), token, todo);
}));
hipCallbacks.post("/api/v3/link/on_carecontext", express.json(), safe(async (req, res) => {
  const g = await guard(req, res, { answer: true }); if (!g) return;
  res.status(202).json({});
  const failed = g.b.error || g.b.acknowledgement?.status === "FAILURE";
  await pool.query("UPDATE abdm_requests SET answer=$2, done=true WHERE request_id=$1", [g.request.request_id, JSON.stringify({ ok: !failed, body: g.b.error || null })]);
  const sentIds = (await pool.query("SELECT sent FROM abdm_requests WHERE request_id=$1", [g.request.request_id])).rows[0]?.sent || [];
  if (!failed && sentIds.length) await pool.query("UPDATE abdm_care_contexts SET linked_at=NOW() WHERE hospital_id=$1 AND care_context_id = ANY($2::int[]) AND linked_at IS NULL", [g.hospital, sentIds]);
}));
for (const p of ["/api/v3/links/context/on-notify", "/api/v3/patients/sms/on-notify"]) {
  hipCallbacks.post(p, express.json(), safe(async (req, res) => { const g = await guard(req, res, { answer: true }); if (g) { res.status(202).json({}); await pool.query("UPDATE abdm_requests SET done=true WHERE request_id=$1", [g.request.request_id]); } }));
}

// ---- patient pulls from the phone app: discover -> init -> confirm ----

hipCallbacks.post("/api/v3/hip/patient/care-context/discover", express.json(), safe(async (req, res) => {
  const g = await guard(req, res, { answer: false }); if (!g) return;
  res.status(202).json({});
  const pt = g.b.patient || {};
  const mobile = last10((pt.verifiedIdentifiers || []).find((i) => i.type === "MOBILE")?.value || (pt.unverifiedIdentifiers || []).find((i) => i.type === "MOBILE")?.value);
  const mr = (pt.unverifiedIdentifiers || []).find((i) => i.type === "MR")?.value;
  const yob = Number(pt.yearOfBirth) || null;
  const first = String(pt.name || "").trim().split(/\s+/)[0] || "";
  // match on mobile, then name and age window (plus or minus 5 years); a record number match is exact
  const rows = (await pool.query(`SELECT p.patient_id, p.umr_no, p.first_name, p.last_name FROM patients p LEFT JOIN communication c ON c.contact_id=p.contact_id
     WHERE p.hospital_id=$1 AND (($2::text <> '' AND p.umr_no=$2) OR ($3<>'' AND right(regexp_replace(COALESCE(c.phone_number,''),'\\D','','g'),10)=$3
       AND ($4='' OR lower(p.first_name)=lower($4)) AND ($5::int IS NULL OR p.date_of_birth IS NULL OR abs(EXTRACT(YEAR FROM p.date_of_birth)-$5)<=5)))`,
    [g.hospital, mr || "", mobile, first, yob])).rows;
  if (rows.length !== 1) { // none or ambiguous: say so, never guess a different patient's records
    return void (await send("/api/hiecm/user-initiated-linking/v3/patient/care-context/on-discover", { hospital: g.hospital, kind: "reply", hip: g.hip, extra: { "X-HIU-ID": g.hip },
      body: { transactionId: g.b.transactionId, error: { code: 1000, message: rows.length ? "More than one matching patient" : "No matching patient" }, response: { requestId: g.b.requestId } } }));
  }
  const p = await patientOf(g.hospital, rows[0].patient_id);
  const ccs = (await ensureCareContexts(g.hospital, p.patient_id)).filter((c) => c.hasRecord && !c.linked_at);
  await send("/api/hiecm/user-initiated-linking/v3/patient/care-context/on-discover", { hospital: g.hospital, kind: "reply", hip: g.hip, extra: { "X-HIU-ID": g.hip },
    body: { transactionId: g.b.transactionId, patient: ccs.length ? shape(p, ccs) : [], matchedBy: [mr ? "MR" : "MOBILE"], response: { requestId: g.b.requestId } } });
  await pool.query("INSERT INTO abdm_link_sessions (hospital_id, transaction_id, patient_id) VALUES ($1,$2,$3) ON CONFLICT (transaction_id) DO UPDATE SET patient_id=EXCLUDED.patient_id", [g.hospital, g.b.transactionId, p.patient_id]);
}));

hipCallbacks.post("/api/v3/hip/link/care-context/init", express.json(), safe(async (req, res) => {
  const g = await guard(req, res, { answer: false }); if (!g) return;
  res.status(202).json({});
  const s = (await pool.query("SELECT patient_id FROM abdm_link_sessions WHERE hospital_id=$1 AND transaction_id=$2", [g.hospital, g.b.transactionId])).rows[0];
  const ref = crypto.randomUUID();
  const phone = s && (await pool.query("SELECT c.phone_number FROM patients p JOIN communication c ON c.contact_id=p.contact_id WHERE p.patient_id=$1", [s.patient_id])).rows[0]?.phone_number;
  const refuse = async (message) => send("/api/hiecm/user-initiated-linking/v3/link/care-context/on-init", { hospital: g.hospital, kind: "reply", hip: g.hip, body: { transactionId: g.b.transactionId, error: { code: 1000, message }, response: { requestId: g.b.requestId } } });
  if (!s) return void (await refuse("Unknown linking session"));
  if (last10(phone).length !== 10) return void (await refuse("No mobile number on record to send the code to"));
  const otp = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
  try { await sendOtp({ to: phone, otp, hospitalId: g.hospital }); } catch (e) { console.error("Linking OTP not sent:", e.message); return void (await refuse("The code could not be sent")); } // never link without the code
  await pool.query("UPDATE abdm_link_sessions SET otp_hash=$2, otp_until=NOW()+interval '15 minutes', tries=0 WHERE transaction_id=$1", [g.b.transactionId, hashOtp(g.b.transactionId, otp)]);
  await pool.query("UPDATE abdm_link_sessions SET link_ref=$2 WHERE transaction_id=$1", [g.b.transactionId, ref]);
  await send("/api/hiecm/user-initiated-linking/v3/link/care-context/on-init", { hospital: g.hospital, kind: "reply", hip: g.hip,
    body: { transactionId: g.b.transactionId, link: { referenceNumber: ref, authenticationType: "DIRECT", meta: { communicationMedium: "MOBILE", communicationHint: "OTP", communicationExpiry: new Date(Date.now() + 15 * 60e3).toISOString() } }, response: { requestId: g.b.requestId } } });
}));

hipCallbacks.post("/api/v3/hip/link/care-context/confirm", express.json(), safe(async (req, res) => {
  const g = await guard(req, res, { answer: false }); if (!g) return;
  res.status(202).json({});
  const ref = g.b.confirmation?.linkRefNumber || g.b.linkRefNumber;
  const s = (await pool.query("SELECT patient_id, transaction_id, otp_hash, otp_until, tries FROM abdm_link_sessions WHERE hospital_id=$1 AND link_ref=$2", [g.hospital, ref])).rows[0];
  if (!s) return void (await send("/api/hiecm/user-initiated-linking/v3/link/care-context/on-confirm", { hospital: g.hospital, kind: "reply", hip: g.hip, body: { error: { code: 1000, message: "Unknown link reference" }, response: { requestId: g.b.requestId } } }));
  const typed = String(g.b.confirmation?.token || "");
  const good = s.otp_hash && new Date(s.otp_until) > new Date() && s.tries < 3 && crypto.timingSafeEqual(Buffer.from(hashOtp(s.transaction_id, typed)), Buffer.from(s.otp_hash));
  if (!good) {
    await pool.query("UPDATE abdm_link_sessions SET tries=tries+1 WHERE transaction_id=$1", [s.transaction_id]);
    return void (await send("/api/hiecm/user-initiated-linking/v3/link/care-context/on-confirm", { hospital: g.hospital, kind: "reply", hip: g.hip, body: { error: { code: 1000, message: "The code is wrong or has expired" }, response: { requestId: g.b.requestId } } }));
  }
  await pool.query("UPDATE abdm_link_sessions SET otp_hash=NULL WHERE transaction_id=$1", [s.transaction_id]); // a code works once
  const p = await patientOf(g.hospital, s.patient_id);
  const ccs = (await ensureCareContexts(g.hospital, p.patient_id)).filter((c) => c.hasRecord && !c.linked_at);
  await send("/api/hiecm/user-initiated-linking/v3/link/care-context/on-confirm", { hospital: g.hospital, kind: "reply", hip: g.hip, body: { patient: shape(p, ccs), response: { requestId: g.b.requestId } } });
  await pool.query("UPDATE abdm_care_contexts SET linked_at=NOW() WHERE hospital_id=$1 AND care_context_id = ANY($2::int[])", [g.hospital, ccs.map((c) => c.care_context_id)]);
}));
