// ABDM M3, as the records requester (HIU): ask a patient (through ABDM) for records another hospital holds, follow the answer,
// fetch every consent artefact that comes back, receive the encrypted records, decrypt and keep them while the consent lasts.
// Same facility ID as the provider side (hospital_info.abdm_hip_id). Callback payload shapes are mostly unpublished, so every body is logged on arrival (guard) and read defensively.
// ponytail: our private key for a transfer sits in abdm_fetches until the records arrive, then is cleared; the consent's signature is not checked.
import express from "express";
import crypto from "crypto";
import pool from "../config/database.js";
import { live, fail } from "./abdm.js";
import { send, guard, safe, staff, patientOf, hipOf } from "./abdmHip.js";
import { newKeys, decryptFromProvider } from "../utils/abdmCrypto.js";
import { hiTypeOf, summarize } from "../utils/fhirRead.js";

export const hiuCallbacks = express.Router();
export const hiuStaff = express.Router();

const PURPOSES = { CAREMGT: "Care Management", HPAYMT: "Healthcare Payment", DSRCH: "Disease Specific Healthcare Research" };
const HI_TYPES = ["OPConsultation", "Prescription", "DiagnosticReport", "DischargeSummary", "ImmunizationRecord", "HealthDocumentRecord", "WellnessRecord", "Invoice"];
const publicUrl = () => String(process.env.ABDM_PUBLIC_URL || "").replace(/\/$/, "");
const as = (h) => ({ "X-HIU-ID": h });
const sentOf = async (requestId) => (await pool.query("SELECT sent FROM abdm_requests WHERE request_id=$1", [requestId])).rows[0]?.sent || {};
const md5 = (s) => crypto.createHash("md5").update(s).digest("hex");

// what is not ready, said before anyone tries (not when the first record arrives)
async function missing(h) {
  const m = [];
  if (!process.env.ABDM_CLIENT_ID || !process.env.ABDM_CLIENT_SECRET) m.push("the ABDM keys are not in the server settings");
  if (!(await hipOf(h))) m.push("the clinic's facility ID is not saved (ABHA window, Scan and share tab)");
  const u = publicUrl();
  if (!u) m.push("ABDM_PUBLIC_URL is not set: the public https address where other hospitals can send records");
  else if (live() && !u.startsWith("https://")) m.push("ABDM_PUBLIC_URL must start with https://");
  return m;
}

// ---- staff ----
hiuStaff.get("/ready", staff(async (req, res, h) => { const m = await missing(h); res.json({ ok: !m.length, missing: m }); }));

hiuStaff.post("/request", staff(async (req, res, h) => {
  const b = req.body || {}, m = await missing(h);
  if (m.length) throw fail("Cannot ask for records yet: " + m.join("; ") + ".");
  const p = await patientOf(h, b.patientId);
  if (!p.abha_address) throw fail("This patient has no ABHA address yet.");
  const purpose = b.purpose || "CAREMGT", types = [...new Set(b.hiTypes || [])];
  if (!PURPOSES[purpose]) throw fail("Choose a purpose from the list.");
  if (!types.length || types.some((t) => !HI_TYPES.includes(t))) throw fail("Choose which kinds of records to ask for.");
  const from = new Date(b.from), to = new Date(b.to), days = Math.min(Math.max(Number(b.keepDays) || 30, 1), 365);
  if (isNaN(from) || isNaN(to) || from >= to) throw fail("Choose the dates the records should cover (from before to).");
  const erase = new Date(Date.now() + days * 864e5), hiu = await hipOf(h), u = req.user || {};
  const name = u.name || u.username || "Doctor";
  const row = (await pool.query(`INSERT INTO abdm_consent_requests (hospital_id, patient_id, abha_address, purpose, hi_types, date_from, date_to, erase_at, requested_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING request_row_id`, [h, p.patient_id, p.abha_address, purpose, JSON.stringify(types), from, to, erase, name])).rows[0];
  try {
    await send("/api/hiecm/consent/v3/request/init", { hospital: h, kind: "consent-init", patientId: p.patient_id, extra: as(hiu), sent: { requestRow: row.request_row_id },
      body: { consent: { purpose: { text: PURPOSES[purpose], code: purpose }, patient: { id: p.abha_address }, hip: null, hiu: { id: hiu },
        requester: { name, identifier: { type: "REGNO", value: String(u.id || hiu), system: "https://facility.ndhm.gov.in" } }, hiTypes: types, // ponytail: requester identifier is a stand-in until doctors carry a registry number (M4)
        permission: { accessMode: "VIEW", dateRange: { from: from.toISOString(), to: to.toISOString() }, dataEraseAt: erase.toISOString(), frequency: { unit: "HOUR", value: 1, repeats: 0 } } } } });
  } catch (e) { await pool.query("UPDATE abdm_consent_requests SET status='ERROR', message=$2, status_at=NOW() WHERE request_row_id=$1", [row.request_row_id, e.message]); throw e; }
  res.json({ id: row.request_row_id, status: "REQUESTED" });
}));

const purge = (h) => pool.query(`UPDATE abdm_received r SET content=NULL, erased_at=NOW() FROM abdm_artefacts a
  WHERE a.consent_id=r.consent_id AND r.hospital_id=$1 AND r.content IS NOT NULL AND (a.status<>'GRANTED' OR a.erase_at<NOW())`, [h]); // access ends with the consent

hiuStaff.get("/requests/:patientId", staff(async (req, res, h) => {
  await purge(h);
  const rows = (await pool.query("SELECT * FROM abdm_consent_requests WHERE hospital_id=$1 AND patient_id=$2 ORDER BY request_row_id DESC", [h, req.params.patientId])).rows;
  for (const r of rows) {
    r.artefacts = (await pool.query(`SELECT a.consent_id, a.status, a.status_at, a.erase_at, (SELECT count(*)::int FROM abdm_received x WHERE x.consent_id=a.consent_id) AS records,
      (SELECT message FROM abdm_fetches f WHERE f.consent_id=a.consent_id ORDER BY fetch_id DESC LIMIT 1) AS note FROM abdm_artefacts a WHERE a.hospital_id=$1 AND a.abdm_request_id=$2 AND $2 IS NOT NULL`, [h, r.abdm_request_id])).rows;
  }
  res.json({ requests: rows });
}));

hiuStaff.post("/refresh/:id", staff(async (req, res, h) => {
  const r = (await pool.query("SELECT abdm_request_id FROM abdm_consent_requests WHERE hospital_id=$1 AND request_row_id=$2", [h, req.params.id])).rows[0];
  if (!r) throw fail("Request not found", 404);
  if (!r.abdm_request_id) throw fail("ABDM has not confirmed this request yet.");
  await send("/api/hiecm/consent/v3/request/status", { hospital: h, kind: "consent-status", extra: as(await hipOf(h)), body: { consentRequestId: r.abdm_request_id } });
  res.json({ message: "Asked ABDM for the latest status." });
}));

hiuStaff.get("/records/:patientId", staff(async (req, res, h) => {
  await purge(h);
  res.json({ records: (await pool.query(`SELECT r.received_id, r.hi_type, r.care_context_reference, r.created_at AS received_at, r.erased_at, a.status AS consent_status, a.erase_at
    FROM abdm_received r LEFT JOIN abdm_artefacts a ON a.consent_id=r.consent_id WHERE r.hospital_id=$1 AND r.patient_id=$2 ORDER BY r.received_id DESC`, [h, req.params.patientId])).rows });
}));

hiuStaff.get("/record/:id", staff(async (req, res, h) => {
  await purge(h);
  const r = (await pool.query(`SELECT r.*, a.status AS consent_status FROM abdm_received r LEFT JOIN abdm_artefacts a ON a.consent_id=r.consent_id WHERE r.hospital_id=$1 AND r.received_id=$2`, [h, req.params.id])).rows[0];
  if (!r) throw fail("Record not found", 404);
  if (!r.content) throw fail(`This record is no longer available: the patient's consent is ${String(r.consent_status || "ended").toLowerCase()}.`, 403);
  const bundle = JSON.parse(r.content);
  res.json({ hiType: r.hi_type, summary: summarize(bundle), bundle });
}));

// ---- consent status, shared by the status callback, the notice and the status call ----
async function applyStatus(h, abdmRequestId, status, ids, hiu) {
  status = String(status || "").toUpperCase();
  if (!abdmRequestId || !status) return;
  await pool.query("UPDATE abdm_consent_requests SET status=$3, status_at=NOW() WHERE hospital_id=$1 AND abdm_request_id=$2", [h, abdmRequestId, status]);
  if (!ids.length && status !== "GRANTED") await pool.query("UPDATE abdm_artefacts SET status=$3, status_at=NOW() WHERE hospital_id=$1 AND abdm_request_id=$2", [h, abdmRequestId, status]);
  for (const id of ids) { // every artefact, never only the first
    await pool.query(`INSERT INTO abdm_artefacts (hospital_id, consent_id, abdm_request_id, status) VALUES ($1,$2,$3,$4)
      ON CONFLICT (consent_id) DO UPDATE SET status=EXCLUDED.status, status_at=NOW()`, [h, id, abdmRequestId, status]);
    if (status === "GRANTED") await send("/api/hiecm/consent/v3/fetch", { hospital: h, kind: "consent-fetch", extra: as(hiu), body: { consentId: id }, sent: { consentId: id } }).catch((e) => console.error("ABDM consent fetch failed:", e.message));
  }
}
const idsOf = (list) => (list || []).map((a) => (typeof a === "string" ? a : a?.id || a?.consentId)).filter(Boolean);

// ---- answers to our calls ----
hiuCallbacks.post("/api/v3/hiu/consent/request/on-init", express.json({ limit: "1mb" }), safe(async (req, res) => {
  const g = await guard(req, res, { answer: true }); if (!g) return;
  res.status(202).json({});
  const row = (await sentOf(g.request.request_id)).requestRow, id = g.b.consentRequest?.id || g.b.consentRequestId;
  if (!row) return;
  if (id) await pool.query("UPDATE abdm_consent_requests SET abdm_request_id=$3, status_at=NOW() WHERE hospital_id=$1 AND request_row_id=$2", [g.hospital, row, id]);
  else await pool.query("UPDATE abdm_consent_requests SET status='ERROR', message=$3, status_at=NOW() WHERE hospital_id=$1 AND request_row_id=$2", [g.hospital, row, g.b.error?.message || "ABDM did not accept the request"]); // ABDM's own words
}));

hiuCallbacks.post("/api/v3/hiu/consent/request/on-status", express.json({ limit: "1mb" }), safe(async (req, res) => {
  const g = await guard(req, res, { answer: true }); if (!g) return;
  res.status(202).json({});
  const cr = g.b.consentRequest || g.b.consentRequestStatus || g.b.consent || {};
  await applyStatus(g.hospital, cr.id || cr.consentRequestId, cr.status, idsOf(cr.consentArtefacts || cr.consents), await hipOf(g.hospital));
}));

// the patient decided (or revoked): unsolicited, so it must name one of our facilities
hiuCallbacks.post("/api/v3/hiu/consent/request/notify", express.json({ limit: "1mb" }), safe(async (req, res) => {
  const g = await guard(req, res, { answer: false }); if (!g) return;
  res.status(202).json({});
  const n = g.b.notification || {}, ids = idsOf(n.consentArtefacts);
  await applyStatus(g.hospital, n.consentRequestId, n.status, ids, g.hip);
  await send("/api/hiecm/consent/v3/request/hiu/on-notify", { hospital: g.hospital, kind: "reply", extra: as(g.hip),
    body: { acknowledgement: ids.map((consentId) => ({ status: "OK", consentId })), response: { requestId: g.b.requestId } } });
}));

// the consent in full: now we know what it allows, so ask for the records
hiuCallbacks.post("/api/v3/hiu/consent/on-fetch", express.json({ limit: "1mb" }), safe(async (req, res) => {
  const g = await guard(req, res, { answer: true }); if (!g) return;
  res.status(202).json({});
  const c = g.b.consent || {}, cd = c.consentDetail || {}, id = cd.consentId || (await sentOf(g.request.request_id)).consentId;
  if (!id) return console.error("ABDM consent answer named no consent:", g.b.error?.message || "");
  const status = String(c.status || "GRANTED").toUpperCase(), erase = cd.permission?.dataEraseAt || null;
  await pool.query("UPDATE abdm_artefacts SET status=$3, detail=$4, erase_at=$5, status_at=NOW() WHERE hospital_id=$1 AND consent_id=$2", [g.hospital, id, status, JSON.stringify(cd), erase]);
  if (status !== "GRANTED") return;
  if ((await pool.query("SELECT 1 FROM abdm_fetches WHERE hospital_id=$1 AND consent_id=$2 AND status IN ('ASKED','ACKNOWLEDGED','DONE')", [g.hospital, id])).rows.length) return; // once per consent
  const base = publicUrl(); if (!base) return console.error("ABDM_PUBLIC_URL is not set: cannot say where records should be sent");
  const patient = (await pool.query(`SELECT patient_id FROM abdm_consent_requests WHERE hospital_id=$1 AND abdm_request_id=(SELECT abdm_request_id FROM abdm_artefacts WHERE consent_id=$2)`, [g.hospital, id])).rows[0]?.patient_id
    || (await pool.query("SELECT patient_id FROM patients WHERE hospital_id=$1 AND lower(abha_address)=lower($2)", [g.hospital, cd.patient?.id || ""])).rows[0]?.patient_id || null;
  const keys = newKeys(), token = crypto.randomUUID();
  await pool.query(`INSERT INTO abdm_fetches (hospital_id, consent_id, patient_id, push_token, private_key, nonce, hip_id) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
    [g.hospital, id, patient, token, keys.privateKey.export({ type: "pkcs8", format: "der" }).toString("base64"), keys.nonce, cd.hip?.id || null]);
  const range = cd.permission?.dateRange || {};
  await send("/api/hiecm/data-flow/v3/health-information/request", { hospital: g.hospital, kind: "hi-request", extra: as(await hipOf(g.hospital)), sent: { pushToken: token },
    body: { hiRequest: { consent: { id }, dateRange: { from: range.from, to: range.to }, dataPushUrl: `${base}/api/abdm/hiu/push/${token}`,
      keyMaterial: { cryptoAlg: "ECDH", curve: "curve25519", dhPublicKey: { expiry: new Date(Date.now() + 2 * 864e5).toISOString(), parameters: "Ephemeral public key", keyValue: keys.publicKey }, nonce: keys.nonce } } } });
}));

hiuCallbacks.post("/api/v3/hiu/health-information/on-request", express.json({ limit: "1mb" }), safe(async (req, res) => {
  const g = await guard(req, res, { answer: true }); if (!g) return;
  res.status(202).json({});
  const token = (await sentOf(g.request.request_id)).pushToken, r = g.b.hiRequest || {};
  if (!token) return;
  const refused = g.b.error || String(r.sessionStatus).toUpperCase() === "ERROR";
  await pool.query("UPDATE abdm_fetches SET transaction_id=COALESCE($3, transaction_id), status=$4, message=$5 WHERE hospital_id=$1 AND push_token=$2",
    [g.hospital, token, r.transactionId || null, refused ? "REFUSED" : "ACKNOWLEDGED", refused ? (g.b.error?.message || "ABDM refused the request for records") : null]);
}));

// ---- the records arrive: the other hospital posts straight to us. The long random address is the only lock ABDM gives this call. ----
hiuCallbacks.post("/api/abdm/hiu/push/:token", express.json({ limit: "60mb" }), safe(async (req, res) => {
  const f = (await pool.query("SELECT * FROM abdm_fetches WHERE push_token=$1", [req.params.token])).rows[0];
  if (!f || f.status === "REFUSED" || f.status === "DONE" || !f.private_key) return void res.status(404).json({ message: "Unknown transfer" });
  const b = req.body || {}, km = b.keyMaterial || {}, theirKey = typeof km.dhPublicKey === "string" ? km.dhPublicKey : km.dhPublicKey?.keyValue;
  if (!theirKey || !km.nonce || !Array.isArray(b.entries)) return void res.status(400).json({ message: "Key material and entries are needed" });
  const mine = { privateKey: crypto.createPrivateKey({ key: Buffer.from(f.private_key, "base64"), format: "der", type: "pkcs8" }), nonce: f.nonce };
  const txn = b.transactionId || f.transaction_id, results = [];
  for (const e of b.entries) {
    const ref = e.careContextReference || "";
    try {
      const plain = decryptFromProvider(e.content, { dhPublicKey: theirKey, nonce: km.nonce }, mine);
      if (e.checksum && md5(plain) !== e.checksum) { results.push({ careContextReference: ref, hiStatus: "ERRORED", description: "The record does not match its checksum" }); continue; }
      const type = hiTypeOf(JSON.parse(plain));
      await pool.query("DELETE FROM abdm_received WHERE hospital_id=$1 AND consent_id=$2 AND care_context_reference=$3", [f.hospital_id, f.consent_id, ref]); // a resend replaces
      await pool.query("INSERT INTO abdm_received (hospital_id, consent_id, transaction_id, patient_id, care_context_reference, hi_type, content) VALUES ($1,$2,$3,$4,$5,$6,$7)", [f.hospital_id, f.consent_id, txn, f.patient_id, ref, type, plain]);
      results.push({ careContextReference: ref, hiStatus: "OK", description: "Data received successfully" });
    } catch (err) { results.push({ careContextReference: ref, hiStatus: "ERRORED", description: "The record could not be read" }); }
  }
  const all = [...(f.results || []), ...results], seen = f.pages_seen + 1, last = seen >= (b.pageCount || 1);
  const good = all.some((x) => x.hiStatus === "OK");
  await pool.query("UPDATE abdm_fetches SET results=$2, pages_seen=$3, page_count=$4, transaction_id=COALESCE($5, transaction_id), status=$6, private_key=CASE WHEN $7 THEN NULL ELSE private_key END WHERE fetch_id=$1",
    [f.fetch_id, JSON.stringify(all), seen, b.pageCount || 1, txn, last ? (good ? "DONE" : "FAILED") : "ACKNOWLEDGED", last]);
  res.status(202).json({});
  if (last) await send("/api/hiecm/data-flow/v3/health-information/notify", { hospital: f.hospital_id, kind: "notify", extra: as(await hipOf(f.hospital_id)),
    body: { notification: { consentId: f.consent_id, transactionId: txn, doneAt: new Date().toISOString(), notifier: { type: "HIU", id: await hipOf(f.hospital_id) },
      statusNotification: { sessionStatus: good ? "RECEIVED" : "FAILED", hipId: f.hip_id || "", statusResponses: all } } } }).catch((e) => console.error("ABDM notify failed:", e.message));
}));
