// Go-live kit: a readiness checklist worked out from the clinic's own data, and a patient import from a spreadsheet (CSV).
import express from "express";
import multer from "multer";
import csvParser from "csv-parser";
import { Readable } from "node:stream";
import pool from "../config/database.js";
import { generateUMR } from "../utils/generateUMR.js";
import { DOCTOR_ROLES } from "../utils/seats.js";
import { createConsultation, updateConsultation } from "../controllers/common/ConsulationMaster.Controller.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("GO LIVE:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const isAdmin = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim()).includes("admin");

// ---- consultation fees: one per doctor, plus the clinic's first-visit fee ----------------------------------------
const DOCTORS = `SELECT e.employee_id AS id, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name, e.specialization, c.consultation_id, c.price::float AS fee
  FROM employees e LEFT JOIN LATERAL (SELECT consultation_id, price FROM consultation_master WHERE emp_id = e.employee_id AND hospital_id = e.hospital_id AND is_active IS NOT FALSE ORDER BY consultation_id DESC LIMIT 1) c ON TRUE
  WHERE e.hospital_id = $1 AND e.is_active IS NOT FALSE AND EXISTS (SELECT 1 FROM unnest(string_to_array(LOWER(e.role), ',')) r WHERE TRIM(r) = ANY($2::text[]))
  ORDER BY e.specialization NULLS LAST, name`;
const doctorsOf = async (h) => (await pool.query(DOCTORS, [h, DOCTOR_ROLES])).rows;
const amount = (v) => (v === "" || v == null ? null : Number.isFinite(+v) && +v >= 0 && +v < 1e7 ? Math.round(+v * 100) / 100 : NaN);

router.get("/fees", wrap(async (req, res) => {
  const h = req.user.hospital_id;
  const first = (await pool.query("SELECT registration_fee FROM hospital_info WHERE hospital_id=$1", [h])).rows[0]?.registration_fee;
  res.json({ success: true, firstVisitFee: Number(first ?? 0), doctors: await doctorsOf(h) });
}));
router.put("/fees", wrap(async (req, res) => {
  if (!isAdmin(req.user)) return res.status(403).json({ success: false, message: "Only the clinic administrator can change fees." });
  const h = req.user.hospital_id, first = amount(req.body?.firstVisitFee), known = new Map((await doctorsOf(h)).map((d) => [d.id, d]));
  const changes = (Array.isArray(req.body?.doctors) ? req.body.doctors : []).map((d) => ({ doc: known.get(Number(d.id)), fee: amount(d.fee) }));
  if (Number.isNaN(first) || changes.some((c) => !c.doc || Number.isNaN(c.fee) || c.fee === 0)) return res.status(400).json({ success: false, message: "Enter each fee as a number above 0. Leave it empty to skip." });
  for (const { doc, fee } of changes) {
    if (fee == null || fee === doc.fee) continue;
    let code = 200; // the fee screen's own code also keeps the billing price list in step
    const out = { status(c) { code = c; return this; }, json() { return this; } };
    const body = { emp_id: doc.id, price: fee };
    await (doc.consultation_id ? updateConsultation : createConsultation)({ body, params: { id: doc.consultation_id }, query: { hospital_id: h }, user: req.user }, out);
    if (code >= 400) return res.status(500).json({ success: false, message: `Could not save the fee for Dr ${doc.name}.` });
  }
  if (first != null) await pool.query("UPDATE hospital_info SET registration_fee=$2 WHERE hospital_id=$1", [h, first]);
  res.json({ success: true, firstVisitFee: first, doctors: await doctorsOf(h) });
}));

// ---- Google review link: patients are offered it after they give feedback ----------------------------------------
// only Google's own addresses: the link is put in front of patients
const googleLink = (v) => { try { const u = new URL(v); return u.protocol === "https:" && /(^|\.)(google\.com|google\.co\.in|g\.page|goo\.gl|share\.google)$/.test(u.hostname); } catch { return false; } };
const reviewLinkOf = async (h) => (await pool.query("SELECT google_review_url FROM hospital_info WHERE hospital_id=$1", [h])).rows[0]?.google_review_url || "";
router.get("/review-link", wrap(async (req, res) => res.json({ success: true, url: await reviewLinkOf(req.user.hospital_id) })));
router.put("/review-link", wrap(async (req, res) => {
  if (!isAdmin(req.user)) return res.status(403).json({ success: false, message: "Only the clinic administrator can change the review link." });
  const url = String(req.body?.url ?? "").trim();
  if (url && (url.length > 500 || !googleLink(url))) return res.status(400).json({ success: false, message: "Paste the review link from your Google Business Profile. It starts with https://g.page/ or a google address." });
  await pool.query("UPDATE hospital_info SET google_review_url=$2 WHERE hospital_id=$1", [req.user.hospital_id, url || null]);
  res.json({ success: true, url });
}));

// ---- checklist -------------------------------------------------------------------------------------------------
const count = async (sql, h) => { try { return Number((await pool.query(sql, [h])).rows[0].n); } catch { return null; } };
const CHECKS = [
  { key: "profile", group: "Your hospital", label: "Hospital name, address and logo", why: "Printed on every bill and prescription.", link: "/hospital-info", required: true,
    run: async (h) => { const r = (await pool.query("SELECT hospital_name, address, logo_url FROM hospital_info WHERE hospital_id=$1", [h])).rows[0] || {}; const missing = [!r.address && "address", !r.logo_url && "logo"].filter(Boolean); return { done: !missing.length, note: missing.length ? `Missing: ${missing.join(", ")}` : "Complete" }; } },
  { key: "review", group: "Your hospital", label: "Google review link", why: "Patients are offered it after giving feedback. Add it in Google review link below.", link: null, required: false,
    run: async (h) => { const url = await reviewLinkOf(h); return { done: !!url, note: url ? "Added" : "Not added" }; } },
  { key: "departments", group: "Your hospital", label: "Departments", why: "Patients are booked to a department.", link: "/add-department", required: true, sql: "SELECT COUNT(*) n FROM departments WHERE hospital_id=$1" },
  { key: "beds", group: "Your hospital", label: "Beds (only if you admit patients)", why: "Needed for admissions and the bed chart.", link: "/bed-master", required: false, sql: "SELECT COUNT(*) n FROM beds WHERE hospital_id=$1" },
  { key: "doctors", group: "People", label: "Doctors added", why: "Doctors take the consultation queue.", link: "/add-employee/basic", required: true, sql: "SELECT COUNT(*) n FROM employees WHERE hospital_id=$1 AND LOWER(role) LIKE '%doctor%' AND COALESCE(is_active,TRUE)" },
  { key: "staff", group: "People", label: "Other staff added (reception, nurse, pharmacy, billing)", why: "Each person signs in with their own login.", link: "/employees", required: true, sql: "SELECT COUNT(*) n FROM employees WHERE hospital_id=$1 AND LOWER(role) NOT LIKE '%doctor%' AND LOWER(role) <> 'admin' AND COALESCE(is_active,TRUE)" },
  { key: "times", group: "People", label: "Doctor times (only for online booking)", why: "Patients can book only the times created under Doctor Shifts.", link: "/doctor-shifts", required: false, sql: "SELECT COUNT(*) n FROM doctor_slots s JOIN doctor_shift_master m ON m.shift_id = s.shift_id WHERE m.hospital_id=$1 AND m.is_active IS NOT FALSE AND s.slot_date >= CURRENT_DATE" },
  { key: "fees", group: "Money", label: "Consultation fee for every doctor", why: "Shown to patients booking online and used on bills. Set them in Consultation fees below.", link: null, required: true,
    run: async (h) => { const d = await doctorsOf(h), left = d.filter((x) => !(x.fee > 0)).length; return { done: d.length > 0 && !left, note: !d.length ? "Add doctors first" : left ? `${left} without a fee` : "All set" }; } },
  { key: "services", group: "Money", label: "Services (consultation, procedures)", why: "Bills are made from these.", link: "/revised-service-item-mapping", required: true, sql: "SELECT COUNT(*) n FROM service_master WHERE hospital_id=$1" },
  { key: "prices", group: "Money", label: "Service prices", why: "Without a price, a service bills at zero.", link: "/revised-service-item-mapping", required: true, sql: "SELECT COUNT(*) n FROM service_charge_master WHERE hospital_id=$1" },
  { key: "stores", group: "Pharmacy and lab", label: "Pharmacy / store set up (if you have one)", why: "Medicines are issued from a store.", link: "/master/store-master", required: false, sql: "SELECT COUNT(*) n FROM store_master WHERE hospital_id=$1" },
  { key: "medicines", group: "Pharmacy and lab", label: "Medicines list", why: "Prescriptions and the pharmacy pick from it.", link: "/add-medicine", required: false, sql: "SELECT COUNT(*) n FROM drugs_items WHERE hospital_id=$1" },
  { key: "labtests", group: "Pharmacy and lab", label: "Lab tests (if you have a lab)", why: "Lab orders and reports use these.", link: "/master-lab-tests", required: false, sql: "SELECT COUNT(*) n FROM master_lab_tests WHERE hospital_id=$1" },
  { key: "patients", group: "Patients", label: "Existing patients brought in", why: "So reception finds old patients on day one. Use the import below.", link: null, required: false, sql: "SELECT COUNT(*) n FROM patients WHERE hospital_id=$1" },
  { key: "twostep", group: "Safety", label: "Two-step login for at least one admin", why: "Protects patient data if a password leaks.", link: "/security", required: false, sql: "SELECT COUNT(*) n FROM employees WHERE hospital_id=$1 AND totp_enabled" },
];
router.get("/checklist", wrap(async (req, res) => {
  const h = req.user.hospital_id;
  const items = [];
  for (const c of CHECKS) {
    let done, note, n = null;
    if (c.run) ({ done, note } = await c.run(h));
    else { n = await count(c.sql, h); done = n > 0; note = n === null ? "Could not check" : n > 0 ? `${n} found` : "None yet"; }
    items.push({ key: c.key, group: c.group, label: c.label, why: c.why, link: c.link, required: c.required, done: !!done, note });
  }
  const req_ = items.filter((i) => i.required), ready = req_.every((i) => i.done);
  res.json({ success: true, items, requiredDone: req_.filter((i) => i.done).length, requiredTotal: req_.length, ready });
}));

// ---- patient import --------------------------------------------------------------------------------------------
const COLUMNS = ["first_name", "last_name", "gender", "date_of_birth", "age", "phone", "email", "address", "city", "blood_group", "allergies", "old_id"];
router.get("/patients-template.csv", (req, res) => {
  res.setHeader("Content-Type", "text/csv; charset=utf-8"); res.setHeader("Content-Disposition", 'attachment; filename="patients-template.csv"');
  res.send([COLUMNS.join(","), "Asha,Rao,female,1990-05-17,,9876543210,asha@example.com,12 MG Road,Pune,B+,Penicillin,OLD-1001", "Ravi,Kumar,male,,42,9123456780,,4 Lake View,Chennai,,,OLD-1002"].join("\r\n") + "\r\n");
});

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
const MAX_ROWS = 5000;
const readCsv = (buf) => new Promise((resolve, reject) => {
  const rows = [];
  Readable.from(buf).pipe(csvParser({ mapHeaders: ({ header }) => header.replace(/^\uFEFF/, "").trim().toLowerCase().replace(/[\s-]+/g, "_"), maxRowBytes: 20000 }))
    .on("data", (r) => { if (rows.length <= MAX_ROWS) rows.push(r); }).on("end", () => resolve(rows)).on("error", reject);
});
const GENDERS = { m: "male", male: "male", f: "female", female: "female", o: "other", other: "other" };
const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];
function parseDate(s) {
  s = String(s || "").trim(); if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/), y, mo, d;
  if (m) [y, mo, d] = [m[1], m[2], m[3]]; else if ((m = s.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/))) [d, mo, y] = [m[1], m[2], m[3]]; else return undefined;
  const dt = new Date(Date.UTC(+y, +mo - 1, +d));
  return dt.getUTCFullYear() == y && dt.getUTCMonth() == mo - 1 && dt.getUTCDate() == d && dt <= new Date() ? `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}` : undefined;
}
// → { error } or the cleaned row
export function cleanRow(r) {
  const t = (k, n = 255) => String(r[k] ?? "").trim().slice(0, n);
  const first = t("first_name"); if (!first) return { error: "first_name is empty" };
  const dob = parseDate(r.date_of_birth); if (dob === undefined) return { error: "date_of_birth is not a valid past date (use YYYY-MM-DD or DD/MM/YYYY)" };
  let age = t("age") === "" ? null : Number(t("age")); if (age !== null && !(Number.isInteger(age) && age >= 0 && age <= 120)) return { error: "age must be a whole number from 0 to 120" };
  if (age === null && dob) age = Math.floor((Date.now() - new Date(dob)) / 31557600000);
  const g = t("gender") ? GENDERS[t("gender").toLowerCase()] : null; if (t("gender") && !g) return { error: "gender must be male, female or other" };
  const phone = t("phone").replace(/\D/g, "").slice(-10); if (t("phone") && phone.length < 10) return { error: "phone needs 10 digits" };
  const email = t("email").toLowerCase(); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "email is not valid" };
  const blood = t("blood_group").toUpperCase().replace(/\s/g, ""); if (blood && !BLOOD.includes(blood)) return { error: "blood_group must be like A+, O-" };
  return { first, last: t("last_name") || "-", gender: g, dob, age, phone: phone || null, email: email || null, address: t("address", 255) || null, city: t("city", 100) || null, blood: blood || null, allergies: t("allergies", 500) || null, oldId: t("old_id", 50) || null };
}

async function existingKeys(h) {
  const rows = (await pool.query("SELECT LOWER(p.first_name) f, RIGHT(REGEXP_REPLACE(COALESCE(c.phone_number,''),'\\D','','g'),10) ph, p.legacy_id FROM patients p LEFT JOIN communication c ON c.contact_id=p.contact_id WHERE p.hospital_id=$1", [h])).rows;
  return { people: new Set(rows.filter((r) => r.ph).map((r) => `${r.f}|${r.ph}`)), old: new Set(rows.map((r) => r.legacy_id).filter(Boolean)) };
}
router.post("/import-patients", upload.single("file"), wrap(async (req, res) => {
  if (!isAdmin(req.user)) return res.status(403).json({ success: false, message: "Only an admin can import patients." });
  if (!req.file) return res.status(400).json({ success: false, message: "Choose a CSV file." });
  const h = req.user.hospital_id, dry = req.query.dryRun === "1";
  let rows; try { rows = await readCsv(req.file.buffer); } catch { return res.status(400).json({ success: false, message: "That file could not be read as CSV." }); }
  if (!rows.length) return res.status(400).json({ success: false, message: "The file has no rows." });
  if (rows.length > MAX_ROWS) return res.status(400).json({ success: false, message: `Import at most ${MAX_ROWS} patients at a time. Split the file.` });
  if (!("first_name" in rows[0])) return res.status(400).json({ success: false, message: "The first row must be the column names. Download the template to see them." });
  const seen = await existingKeys(h), problems = [], good = [];
  rows.forEach((r, i) => {
    const line = i + 2, c = cleanRow(r);
    if (c.error) return problems.push({ line, message: c.error });
    const k = c.phone ? `${c.first.toLowerCase()}|${c.phone}` : null;
    if ((k && seen.people.has(k)) || (c.oldId && seen.old.has(c.oldId))) return problems.push({ line, message: "already in the system (same name and phone, or same old_id): skipped", skipped: true });
    if (k) seen.people.add(k); if (c.oldId) seen.old.add(c.oldId);
    good.push(c);
  });
  const summary = { total: rows.length, ready: good.length, problems: problems.length, skipped: problems.filter((p) => p.skipped).length, firstProblems: problems.slice(0, 20) };
  if (dry) return res.json({ success: true, dryRun: true, ...summary });
  let done = 0; const failed = [];
  // one patient at a time, each saved on its own, so the next number (UMR) is read after the last one is saved
  for (const c of good) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const a = (await client.query("INSERT INTO address (hospital_id, address_line1, city, address_type) VALUES ($1,$2,$3,'Home') RETURNING address_id", [h, c.address, c.city])).rows[0].address_id;
      // family members share one phone number, and a phone is stored once per hospital: reuse it
      let k = c.phone ? (await client.query("SELECT contact_id FROM communication WHERE hospital_id=$1 AND phone_number=$2 LIMIT 1", [h, c.phone])).rows[0]?.contact_id : null;
      k ??= (await client.query("INSERT INTO communication (hospital_id, phone_number, email_id, contact_type, is_active) VALUES ($1,$2,$3,'Primary',TRUE) RETURNING contact_id", [h, c.phone, c.email])).rows[0].contact_id;
      await client.query(`INSERT INTO patients (hospital_id, umr_no, first_name, last_name, date_of_birth, age, gender, blood_group, allergies, address_id, contact_id, legacy_id, is_main_profile, relationship)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,TRUE,'self')`, [h, await generateUMR(), c.first, c.last, c.dob, c.age, c.gender, c.blood, c.allergies, a, k, c.oldId]);
      await client.query("COMMIT"); done++;
    } catch (e) { await client.query("ROLLBACK").catch(() => {}); failed.push(`${c.first} ${c.last}: ${e.message.slice(0, 80)}`); }
    finally { client.release(); }
  }
  res.json({ success: true, dryRun: false, ...summary, imported: done, failed: failed.slice(0, 20), failedCount: failed.length });
}));
export default router;
