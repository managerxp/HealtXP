// ABDM M2: when a patient has agreed (consent), another facility asks for their records. We check the consent, say we got the request,
// then send each linked visit as an encrypted page straight to the requester and tell ABDM how it went.
// One care context per page, each page with fresh keys: the scheme fixes the IV from the two nonces, so sharing keys across entries would reuse it.
// ponytail: the consent's own signature is not checked (ABDM publishes no verification steps for it); the push address is checked by name only, not by DNS lookup.
import express from "express";
import crypto from "crypto";
import pool from "../config/database.js";
import { live } from "./abdm.js";
import { guard, safe, send, bundleFor } from "./abdmHip.js";
import { encryptForRequester } from "../utils/abdmCrypto.js";

export const dataCallbacks = express.Router();

// the requester names where to send the records; never post to our own network
export function pushUrlOk(u) {
  let url; try { url = new URL(u); } catch { return false; }
  const h = url.hostname.toLowerCase();
  const local = h === "localhost" || /^(127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.)/.test(h) || h === "[::1]" || h.endsWith(".internal") || h.endsWith(".local");
  if (!live() && url.protocol === "http:" && h === "localhost") return true; // sandbox only, so tests can listen on this machine
  return url.protocol === "https:" && !local;
}

// ---- the consent decision (granted, revoked, expired, denied) ----
dataCallbacks.post("/api/v3/consent/request/hip/notify", express.json({ limit: "1mb" }), safe(async (req, res) => {
  const g = await guard(req, res, { answer: false }); if (!g) return;
  const n = g.b.notification || {}, id = n.consentId || n.consentDetail?.consentId;
  if (!id || !n.status) return void res.status(400).json({ message: "No consent in the notice" });
  res.status(202).json({});
  await pool.query(`INSERT INTO abdm_consents (hospital_id, consent_id, status, patient_address, detail) VALUES ($1,$2,$3,$4,$5)
    ON CONFLICT (consent_id) DO UPDATE SET status=EXCLUDED.status, detail=COALESCE(EXCLUDED.detail, abdm_consents.detail), updated_at=NOW()`,
    [g.hospital, id, String(n.status).toUpperCase(), n.consentDetail?.patient?.id || null, n.consentDetail ? JSON.stringify(n.consentDetail) : null]);
  await send("/api/hiecm/consent/v3/request/hip/on-notify", { hospital: g.hospital, kind: "reply", hip: g.hip, body: { acknowledgement: { status: "OK", consentId: id }, response: { requestId: g.b.requestId } } });
}));

// ---- the request for records ----
dataCallbacks.post("/api/v3/hip/health-information/request", express.json({ limit: "1mb" }), safe(async (req, res) => {
  const g = await guard(req, res, { answer: false }); if (!g) return;
  res.status(202).json({});
  const r = g.b.hiRequest || {}, txn = g.b.transactionId || r.transactionId;
  const km = r.keyMaterial || {}, dh = km.dhPublicKey, theirKey = typeof dh === "string" ? dh : dh?.keyValue;
  const refuse = (message) => send("/api/hiecm/data-flow/v3/health-information/hip/on-request", { hospital: g.hospital, kind: "reply", hip: g.hip,
    body: { hiRequest: { transactionId: txn, sessionStatus: "ERROR" }, error: { code: 1000, message }, response: { requestId: g.b.requestId } } });
  const c = (await pool.query("SELECT status, detail FROM abdm_consents WHERE hospital_id=$1 AND consent_id=$2", [g.hospital, r.consent?.id])).rows[0];
  if (!c) return void (await refuse("Unknown consent"));
  if (c.status !== "GRANTED") return void (await refuse("Consent is not granted"));
  const d = c.detail || {}, erase = d.permission?.dataEraseAt;
  if (erase && new Date(erase) < new Date()) return void (await refuse("Consent has expired"));
  if (!theirKey || !km.nonce) return void (await refuse("No key material in the request"));
  if (!pushUrlOk(r.dataPushUrl)) return void (await refuse("The data push address is not acceptable"));
  await send("/api/hiecm/data-flow/v3/health-information/hip/on-request", { hospital: g.hospital, kind: "reply", hip: g.hip, body: { hiRequest: { transactionId: txn, sessionStatus: "ACKNOWLEDGED" }, response: { requestId: g.b.requestId } } });

  // which visits: those the consent names, of our patient, inside both date ranges, of an allowed record type, with a record behind them
  const from = new Date(Math.max(...[d.permission?.dateRange?.from, r.dateRange?.from].filter(Boolean).map((x) => +new Date(x)), 0));
  const to = new Date(Math.min(...[d.permission?.dateRange?.to, r.dateRange?.to].filter(Boolean).map((x) => +new Date(x)), Date.now() + 864e5));
  const types = d.hiTypes || [];
  const results = [], pages = [];
  for (const ref of d.careContexts || []) {
    const cc = (await pool.query(`SELECT cc.care_context_id, cc.hi_type, cc.occurred_at AS visit_date FROM abdm_care_contexts cc JOIN patients p ON p.patient_id=cc.patient_id
       WHERE cc.hospital_id=$1 AND cc.reference_number=$2 AND lower(p.abha_address)=lower($3)`, [g.hospital, ref.careContextReference, d.patient?.id || c.patient_address || ""])).rows[0];
    const fail = (description) => results.push({ careContextReference: ref.careContextReference, hiStatus: "ERRORED", description });
    if (!cc) { fail("Care context not found for this patient"); continue; }
    if (!types.includes(cc.hi_type)) { fail("Record type not covered by the consent"); continue; }
    if (new Date(cc.visit_date) < from || new Date(cc.visit_date) > to) { fail("Outside the consented dates"); continue; }
    const { bundle, problems } = await bundleFor(g.hospital, cc.care_context_id);
    if (problems.length) { fail("Nothing recorded for this visit"); continue; }
    const plain = JSON.stringify(bundle);
    const enc = encryptForRequester(plain, { dhPublicKey: theirKey, nonce: km.nonce });
    pages.push({ ref: ref.careContextReference, checksum: crypto.createHash("md5").update(plain).digest("hex"), enc });
  }
  let sent = 0;
  for (const [i, p] of pages.entries()) {
    const page = { pageNumber: i + 1, pageCount: pages.length, transactionId: txn,
      entries: [{ content: p.enc.data, media: "application/fhir+json", checksum: p.checksum, careContextReference: p.ref }],
      keyMaterial: { cryptoAlg: "ECDH", curve: "Curve25519", dhPublicKey: { expiry: new Date(Date.now() + 864e5).toISOString(), parameters: "Curve25519/32byte random key", keyValue: p.enc.keyMaterial.dhPublicKey }, nonce: p.enc.keyMaterial.nonce } };
    try {
      const out = await fetch(r.dataPushUrl, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(page), signal: AbortSignal.timeout(30000) });
      if (out.ok) { sent++; results.push({ careContextReference: p.ref, hiStatus: "DELIVERED", description: "Data sent successfully" }); }
      else results.push({ careContextReference: p.ref, hiStatus: "ERRORED", description: `The receiver answered ${out.status}` });
    } catch (e) { results.push({ careContextReference: p.ref, hiStatus: "ERRORED", description: "The receiver could not be reached" }); }
  }
  const status = sent === pages.length && pages.length ? "TRANSFERRED" : "FAILED";
  await pool.query("INSERT INTO abdm_transfers (hospital_id, transaction_id, consent_id, status, detail) VALUES ($1,$2,$3,$4,$5)", [g.hospital, txn, r.consent.id, status, JSON.stringify(results)]);
  await send("/api/hiecm/data-flow/v3/health-information/notify", { hospital: g.hospital, kind: "notify", hip: g.hip, body: { notification: {
    consentId: r.consent.id, transactionId: txn, doneAt: new Date().toISOString(), notifier: { type: "HIP", id: g.hip }, statusNotification: { sessionStatus: status, hipId: g.hip, statusResponses: results } } } });
}));
