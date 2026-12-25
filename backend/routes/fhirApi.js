// Read-only FHIR R4 API for other systems (/fhir) and the admin screen that issues their access keys (/api/fhir-keys).
// A key belongs to one hospital, so every query below is limited to that hospital (and the database enforces it again).
import express from "express";
import crypto from "crypto";
import pool from "../config/database.js";
import { tenant } from "../config/tenant.js";
import { patientRes, encounterRes, conditionRes, vitalObservations, labObservations, medicationRequests, searchset, outcome, capability } from "../utils/fhirApi.js";

const sha = (k) => crypto.createHash("sha256").update(k).digest("hex");

// ---- admin: issue, list and revoke keys (hospital admins only, see middleware/authz.js) ----
export const keysRouter = express.Router();
const wrapK = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("FHIR KEYS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
keysRouter.get("/", wrapK(async (req, res) => res.json({ success: true, data: (await pool.query(
  "SELECT key_id, name, key_hint, created_at, last_used_at, revoked_at FROM fhir_keys WHERE hospital_id=$1 ORDER BY key_id DESC", [req.user.hospital_id])).rows })));
keysRouter.post("/", wrapK(async (req, res) => {
  const name = String(req.body?.name || "").trim();
  if (name.length < 2 || name.length > 80) return res.status(400).json({ success: false, message: "Give the key a name, for example the system that will use it." });
  const key = "fxp_" + crypto.randomBytes(24).toString("hex");
  const r = await pool.query("INSERT INTO fhir_keys (hospital_id, name, key_hash, key_hint) VALUES ($1,$2,$3,$4) RETURNING key_id, name, key_hint, created_at",
    [req.user.hospital_id, name, sha(key), key.slice(-4)]);
  res.status(201).json({ success: true, data: { ...r.rows[0], key }, message: "Copy the key now. It is shown only once." });
}));
keysRouter.delete("/:id", wrapK(async (req, res) => {
  const r = await pool.query("UPDATE fhir_keys SET revoked_at=NOW() WHERE hospital_id=$1 AND key_id=$2 AND revoked_at IS NULL", [req.user.hospital_id, parseInt(req.params.id) || 0]);
  res.status(r.rowCount ? 200 : 404).json({ success: r.rowCount > 0, message: r.rowCount ? "Key revoked." : "No such active key." });
}));

// ---- the API ----
const fhir = express.Router();
export default fhir;
const send = (res, body, status = 200) => res.status(status).type("application/fhir+json").send(JSON.stringify(body));
const fail = (res, status, code, text) => send(res, outcome(code, text), status);
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("FHIR:", e.message); fail(res, 500, "exception", "Something went wrong."); });
const baseOf = (req) => `${req.protocol}://${req.get("host")}/fhir`;
const count = (req) => Math.min(Math.max(parseInt(req.query._count) || 20, 1), 100);
const idOf = (v) => parseInt(String(v ?? "").replace(/^Patient\//, "")) || 0;

// the capability statement is open, so a client can see what is offered before it has a key
fhir.get("/metadata", wrap(async (req, res) => send(res, capability(baseOf(req)))));

fhir.use((req, res, next) => (async () => {
  const key = (req.headers.authorization || "").replace(/^Bearer\s+/i, "").trim();
  if (!key) return fail(res, 401, "login", "Send your access key as: Authorization: Bearer <key>");
  const k = (await pool.query("UPDATE fhir_keys SET last_used_at=NOW() WHERE key_hash=$1 AND revoked_at IS NULL RETURNING hospital_id, key_id", [sha(key)])).rows[0];
  if (!k) return fail(res, 401, "login", "The access key is not valid.");
  req.hospital = k.hospital_id;
  // every read through a key is written to the same access log staff use (DPDP: who saw a patient's data, including other systems)
  const first = req.path.split("/")[1] || "", who = req.query.patient || req.query.subject || (first === "Patient" ? req.path.split("/")[2] : null);
  res.on("finish", () => {
    if (req.path === "/metadata" || res.statusCode >= 500) return;
    pool.query("INSERT INTO privacy_audit_log (hospital_id, actor_id, actor_role, action, path, entity, entity_id, status, ip) VALUES ($1,NULL,$2,$3,$4,$5,$6,$7,$8)",
      [k.hospital_id, `fhir:${k.key_id}`, req.method, req.originalUrl.split("?")[0].slice(0, 300), first.toLowerCase(), who ? String(idOf(who) || "") || null : null, res.statusCode, req.ip]).catch(() => {});
  });
  tenant.run(k.hospital_id, next);
})().catch((e) => { console.error("FHIR:", e.message); fail(res, 500, "exception", "Something went wrong."); }));

const PATIENT = "SELECT p.patient_id, p.umr_no, p.first_name, p.last_name, p.gender, p.date_of_birth, p.abha_id, c.phone_number AS phone FROM patients p LEFT JOIN communication c ON c.contact_id=p.contact_id";

fhir.get("/Patient", wrap(async (req, res) => {
  const { name = "", identifier = "", phone = "" } = req.query;
  const id = String(identifier).split("|").pop();
  const rows = (await pool.query(`${PATIENT} WHERE p.hospital_id=$1
    AND ($2='' OR p.first_name ILIKE '%'||$2||'%' OR p.last_name ILIKE '%'||$2||'%' OR CONCAT_WS(' ', p.first_name, p.last_name) ILIKE '%'||$2||'%')
    AND ($3='' OR p.umr_no=$3 OR p.abha_id=$3)
    AND ($4='' OR RIGHT(REGEXP_REPLACE(COALESCE(c.phone_number,''), '\\D', '', 'g'), 10) = RIGHT(REGEXP_REPLACE($4, '\\D', '', 'g'), 10))
    ORDER BY p.patient_id DESC LIMIT $5`, [req.hospital, String(name), id, String(phone), count(req)])).rows;
  send(res, searchset(baseOf(req), rows.map(patientRes)));
}));
fhir.get("/Patient/:id", wrap(async (req, res) => {
  const p = (await pool.query(`${PATIENT} WHERE p.hospital_id=$1 AND p.patient_id=$2`, [req.hospital, parseInt(req.params.id) || 0])).rows[0];
  return p ? send(res, patientRes(p)) : fail(res, 404, "not-found", "No such patient.");
}));

// the rest are looked up per patient, so a client cannot pull the whole hospital in one call
const needPatient = (req, res) => { const id = idOf(req.query.patient || req.query.subject); if (!id) fail(res, 400, "required", "Add ?patient=<patient id>."); return id; };

fhir.get("/Encounter", wrap(async (req, res) => {
  const pid = needPatient(req, res); if (!pid) return;
  const rows = (await pool.query("SELECT * FROM opd_visits WHERE hospital_id=$1 AND patient_id=$2 ORDER BY visit_date DESC, visit_id DESC LIMIT $3", [req.hospital, pid, count(req)])).rows;
  send(res, searchset(baseOf(req), rows.map(encounterRes)));
}));
fhir.get("/Encounter/:id", wrap(async (req, res) => {
  const v = (await pool.query("SELECT * FROM opd_visits WHERE hospital_id=$1 AND visit_id=$2", [req.hospital, req.params.id])).rows[0]; // visit ids are text like 261225-F1
  return v ? send(res, encounterRes(v)) : fail(res, 404, "not-found", "No such encounter.");
}));
fhir.get("/Condition", wrap(async (req, res) => {
  const pid = needPatient(req, res); if (!pid) return;
  const rows = (await pool.query("SELECT * FROM opd_visits WHERE hospital_id=$1 AND patient_id=$2 AND COALESCE(diagnosis,'')<>'' ORDER BY visit_date DESC LIMIT $3", [req.hospital, pid, count(req)])).rows;
  send(res, searchset(baseOf(req), rows.map(conditionRes)));
}));
fhir.get("/MedicationRequest", wrap(async (req, res) => {
  const pid = needPatient(req, res); if (!pid) return;
  const rows = (await pool.query(`SELECT pr.*, v.patient_id FROM prescriptions pr JOIN opd_visits v ON v.visit_id=pr.visit_id
    WHERE pr.hospital_id=$1 AND v.patient_id=$2 ORDER BY pr.prescription_date DESC LIMIT $3`, [req.hospital, pid, count(req)])).rows;
  send(res, searchset(baseOf(req), rows.flatMap(medicationRequests)));
}));
fhir.get("/Observation", wrap(async (req, res) => {
  const pid = needPatient(req, res); if (!pid) return;
  const cat = String(req.query.category || "").split("|").pop();
  if (cat && !["vital-signs", "laboratory"].includes(cat)) return fail(res, 400, "invalid", "category can be vital-signs or laboratory.");
  const out = [];
  if (!cat || cat === "vital-signs") out.push(...(await pool.query("SELECT * FROM opd_vitals WHERE hospital_id=$1 AND patient_id=$2 ORDER BY created_at DESC LIMIT $3", [req.hospital, pid, count(req)])).rows.flatMap(vitalObservations));
  if (!cat || cat === "laboratory") out.push(...(await pool.query(`SELECT r.*, t.test_name FROM lab_test_result_entry r LEFT JOIN master_lab_tests t ON t.test_id=r.test_id
    WHERE r.hospital_id=$1 AND r.patient_id=$2 ORDER BY r.result_entry_date DESC LIMIT $3`, [req.hospital, pid, count(req)])).rows.flatMap(labObservations));
  send(res, searchset(baseOf(req), out));
}));

fhir.use((req, res) => fail(res, 404, "not-supported", "This resource is not offered. See /fhir/metadata."));
