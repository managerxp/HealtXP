// Specialty part of the consultation: who the doctor is, which specialization screen applies, and the data saved on the visit.
import express from "express";
import pool from "../config/database.js";
import { validateEntry as validateEye } from "../utils/eye.js";
import { validateEntry as validateOb } from "../utils/ob.js";
import { validateItem, validateVisit, PROCEDURES as DENTAL_PROCEDURES } from "../utils/dental.js";
import { keyFor, hasPanel, canAccess, validateSpecialty, summaryLines, TITLES } from "../utils/specialty.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("CONSULT:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const bad = (res, message, code = 400) => res.status(code).json({ success: false, message });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
router.use((req, res, next) => (req.user?.hospital_id && !roles(req.user).includes("patient") ? next() : bad(res, "Staff only.", 403)));

// the doctor of a visit: the one chosen at check-in, else today's appointment, else whoever is signed in
async function doctorOf(visitId, h, userId) {
  const chosen = (await pool.query(
    `SELECT e.employee_id, e.first_name, e.last_name, e.designation, e.specialization FROM preferred_departments p
       JOIN employees e ON e.employee_id = p.employee_id WHERE p.visit_id = $1 AND p.hospital_id = $2 ORDER BY p.preferred_department_id DESC LIMIT 1`, [visitId, h])).rows[0];
  if (chosen) return chosen;
  const r = (await pool.query(
    `SELECT e.employee_id, e.first_name, e.last_name, e.designation, e.specialization FROM opd_visits v
       LEFT JOIN appointments a ON a.patient_id = v.patient_id AND a.appointment_date::date = v.visit_date::date
       LEFT JOIN employees e ON e.employee_id = a.emp_id
      WHERE v.visit_id = $1 AND v.hospital_id = $2 ORDER BY a.appointment_id DESC LIMIT 1`, [visitId, h])).rows[0];
  if (r?.employee_id) return r;
  return (await pool.query("SELECT employee_id, first_name, last_name, designation, specialization FROM employees WHERE employee_id = $1 AND hospital_id = $2", [userId, h])).rows[0] || null;
}

const specialtiesOf = async (doc, h, user) => {
  if (!doc) return [];
  const extra = (await pool.query("SELECT specialization FROM doctor_specializations WHERE employee_id = $1 AND hospital_id = $2 ORDER BY is_primary DESC, id", [doc.employee_id, h])).rows.map((r) => r.specialization);
  const names = [...new Set([doc.specialization, ...extra].filter(Boolean))];
  return names.map((name) => ({ name, key: keyFor(name), panel: hasPanel(keyFor(name)) && canAccess(keyFor(name), user) }));
};

// what a finalised specialty record adds to the patient's own specialty history
const rec = (t, extra) => ({ h, patient_id, user }, kind, vals) => pool.query(
  `INSERT INTO ${t} (hospital_id, patient_id, kind, recorded_at, ${extra ? "value, context, " : ""}details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,NOW(),${extra ? "$4,$5," : ""}$${extra ? 6 : 4},$${extra ? 7 : 5},$${extra ? 8 : 6},$${extra ? 9 : 7})`,
  [h, patient_id, kind, ...vals.slice(0, extra ? 2 : 0), JSON.stringify(vals.at(-2)), vals.at(-1), user.id ?? null, user.name ?? null]);
const addPaeds = rec("paeds_records"), addDiabetes = rec("diabetes_records", true);
const addPsych = async ({ h, patient_id, user }, kind, score, details, note) => pool.query(
  "INSERT INTO psychiatry_records (hospital_id, patient_id, kind, recorded_at, score, details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,NOW(),$4,$5,$6,$7,$8)",
  [h, patient_id, kind, score, JSON.stringify(details), note, user.id ?? null, user.name ?? null]);
const addEye = ({ h, patient_id, user }, kind, details, note) => pool.query(
  "INSERT INTO eye_records (hospital_id, patient_id, kind, recorded_at, details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,NOW(),$4,$5,$6,$7)",
  [h, patient_id, kind, JSON.stringify(details), note, user.id ?? null, user.name ?? null]);
const activePregnancy = async (h, patient_id) => (await pool.query("SELECT pregnancy_id FROM ob_pregnancies WHERE patient_id = $1 AND hospital_id = $2 AND status = 'active' ORDER BY lmp DESC LIMIT 1", [patient_id, h])).rows[0];
// refusals that need the database, checked before anything is saved
const dentalCond = async (h, patient_id) => new Map((await pool.query("SELECT tooth, condition FROM dental_teeth WHERE hospital_id = $1 AND patient_id = $2", [h, patient_id])).rows.map((r) => [r.tooth, r.condition]));
const setTooth = (h, patient, tooth, condition, note, by) => pool.query(`INSERT INTO dental_teeth (hospital_id, patient_id, tooth, condition, note, updated_by) VALUES ($1,$2,$3,$4,$5,$6)
  ON CONFLICT (hospital_id, patient_id, tooth) DO UPDATE SET condition = EXCLUDED.condition, note = COALESCE(EXCLUDED.note, dental_teeth.note), updated_by = EXCLUDED.updated_by, updated_at = NOW()`, [h, patient, tooth, condition, note, by ?? null]);
const hasVisit = (d) => d.complaint || d.findings || d.procedure_notes || d.done_item_ids.length;
const CHECK = {
  dental: async ({ h, patient_id, data }) => {
    if (data.done_item_ids.length && (await pool.query("SELECT 1 FROM dental_plan_items WHERE item_id = ANY($1) AND hospital_id = $2 AND patient_id = $3 AND status = 'accepted'", [data.done_item_ids, h, patient_id])).rowCount !== data.done_item_ids.length)
      return "Only accepted procedures of this patient can be marked done.";
    const chart = await dentalCond(h, patient_id); for (const t of data.teeth) chart.set(t.tooth, t.condition);
    for (const r of data.plan) { const v = validateItem(r, chart.get(r.tooth) ?? null); if (v.error) return v.error; }
    return null;
  },
  obgyn: async ({ h, patient_id, data }) => (data.visit && !(await activePregnancy(h, patient_id)) ? "This patient has no active pregnancy. Start one on the Pregnancy Care page first." : null),
};
const ON_FINAL = {
  dental: async (c) => {
    const { h, patient_id, user, data: d } = c;
    for (const t of d.teeth) await setTooth(h, patient_id, t.tooth, t.condition, t.note, user.id);
    for (const x of d.plan) await pool.query("INSERT INTO dental_plan_items (hospital_id, patient_id, tooth, procedure, cost, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)", [h, patient_id, x.tooth, x.procedure, x.cost, x.note, user.id ?? null]);
    if (!hasVisit(d) && !d.next_visit_on) return;
    const v = validateVisit({ complaint: d.complaint, findings: d.findings, procedure_notes: d.procedure_notes, done_item_ids: d.done_item_ids, next_visit_on: d.next_visit_on || null });
    if (v.error) return;
    const x = v.value, r = await pool.query("INSERT INTO dental_visits (hospital_id, patient_id, visit_date, complaint, findings, procedure_notes, next_visit_on, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING visit_id", [h, patient_id, x.day, x.complaint, x.findings, x.notes, x.next, user.id ?? null]);
    const items = x.ids.length ? (await pool.query("SELECT item_id, tooth, procedure FROM dental_plan_items WHERE item_id = ANY($1) AND hospital_id = $2 AND patient_id = $3", [x.ids, h, patient_id])).rows : [];
    for (const it of items) {
      await pool.query("UPDATE dental_plan_items SET status = 'done', done_on = $2::date, visit_id = $3, updated_at = NOW() WHERE item_id = $1", [it.item_id, x.day, r.rows[0].visit_id]);
      const result = DENTAL_PROCEDURES[it.procedure]?.result; if (it.tooth && result) await setTooth(h, patient_id, it.tooth, result, null, user.id);
    }
  },
  obgyn: async (c) => {
    if (!c.data.visit) return;
    const g = await activePregnancy(c.h, c.patient_id), d = validateOb("visit", { details: c.data.visit }).details;
    await pool.query("INSERT INTO ob_records (hospital_id, pregnancy_id, patient_id, kind, recorded_at, details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,'visit',NOW(),$4,$5,$6,$7)",
      [c.h, g.pregnancy_id, c.patient_id, JSON.stringify(d), `From consultation ${c.vid}`, c.user.id ?? null, c.user.name ?? null]);
  },
  ophthalmology: async (c) => {
    for (const [k, kind] of [["acuity", "acuity"], ["slitlamp", "slitlamp"], ["followup", "followup"]])
      if (c.data[k]) await addEye(c, kind, validateEye(kind, { details: c.data[k] }).details, `From consultation ${c.vid}`);
  },
  psychiatry: async (c) => {
    const note = `From consultation ${c.vid}`;
    for (const k of ["phq9", "gad7"]) if (c.data[k]) await addPsych(c, k, c.data[k].score, { answers: c.data[k].answers, severity: c.data[k].severity, ...(k === "phq9" ? { item9: c.data[k].answers[8] } : {}) }, note);
    for (const k of ["mse", "risk"]) if (c.data[k]) await addPsych(c, k, null, c.data[k], note);
  },
  paediatrics: (c) => c.data.growth && addPaeds(c, "growth", [c.data.growth, `From consultation ${c.vid}`]),
  diabetology: async (c) => {
    const note = `From consultation ${c.vid}`;
    if (c.data.glucose) await addDiabetes(c, "glucose", [c.data.glucose.value, c.data.glucose.context, {}, note]);
    if (c.data.hba1c != null) await addDiabetes(c, "hba1c", [c.data.hba1c, null, {}, note]);
  },
};

router.get("/context/:visit_id", wrap(async (req, res) => {
  const h = req.user.hospital_id, vid = req.params.visit_id;
  if (!(await pool.query("SELECT 1 FROM opd_visits WHERE visit_id = $1 AND hospital_id = $2", [vid, h])).rowCount) return bad(res, "Visit not found.", 404);
  const doc = await doctorOf(vid, h, req.user.id);
  const specialties = await specialtiesOf(doc, h, req.user);
  res.json({ success: true, doctor: doc && { id: doc.employee_id, name: `${doc.first_name} ${doc.last_name}`.trim(), designation: doc.designation },
    specialties, active: specialties.find((s) => s.panel) || null, fallback: "general" });
}));

// what goes on the printed slip: every specialty record of the visit this user may see, as short lines
router.get("/:visit_id/summary", wrap(async (req, res) => {
  const rows = (await pool.query("SELECT specialization_key, data, status FROM consultation_specialty_data WHERE visit_id = $1 AND hospital_id = $2 ORDER BY id", [req.params.visit_id, req.user.hospital_id])).rows;
  res.json({ success: true, sections: rows.filter((r) => canAccess(r.specialization_key, req.user)).map((r) => ({ key: r.specialization_key, title: TITLES[r.specialization_key] || r.specialization_key, status: r.status, lines: summaryLines(r.specialization_key, r.data) })).filter((x) => x.lines.length) });
}));

router.use("/:visit_id/specialty/:key", (req, res, next) => (canAccess(req.params.key, req.user) ? next() : bad(res, "You do not have access to this record.", 403)));

router.get("/:visit_id/specialty/:key", wrap(async (req, res) => {
  const row = (await pool.query("SELECT data, status, template_version, updated_at FROM consultation_specialty_data WHERE visit_id = $1 AND hospital_id = $2 AND specialization_key = $3",
    [req.params.visit_id, req.user.hospital_id, req.params.key])).rows[0];
  res.json({ success: true, data: row || null });
}));

router.put("/:visit_id/specialty/:key", wrap(async (req, res) => {
  const h = req.user.hospital_id, { visit_id: vid, key } = req.params, status = req.body?.status === "final" ? "final" : "draft";
  const visit = (await pool.query("SELECT patient_id FROM opd_visits WHERE visit_id = $1 AND hospital_id = $2", [vid, h])).rows[0];
  if (!visit) return bad(res, "Visit not found.", 404);
  const v = validateSpecialty(key, req.body?.data); if (v.error) return bad(res, v.error);
  const refuse = await CHECK[key]?.({ h, patient_id: visit.patient_id, data: v.data }); if (refuse) return bad(res, refuse, 409);
  const old = (await pool.query("SELECT status FROM consultation_specialty_data WHERE visit_id = $1 AND hospital_id = $2 AND specialization_key = $3", [vid, h, key])).rows[0];
  if (old?.status === "final") return bad(res, "This record is final and cannot be changed.", 409);
  await pool.query(
    `INSERT INTO consultation_specialty_data (hospital_id, visit_id, patient_id, specialization_key, template_key, template_version, data, status, recorded_by)
     VALUES ($1,$2,$3,$4,$4,1,$5,$6,$7)
     ON CONFLICT (hospital_id, visit_id, specialization_key) DO UPDATE SET data = $5, status = $6, recorded_by = $7, updated_at = NOW()`,
    [h, vid, visit.patient_id, key, JSON.stringify(v.data), status, req.user.id]);
  if (status === "final") await ON_FINAL[key]?.({ h, patient_id: visit.patient_id, data: v.data, user: req.user, vid });
  res.json({ success: true, status });
}));

export default router;
