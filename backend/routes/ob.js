// Pregnancy care: register, antenatal visits, scans, vaccines, delivery, postnatal.
import express from "express";
import pool from "../config/database.js";
import { validatePregnancy, validateEntry, summarize, PRESENTATION, PROTEIN, VACCINES, DELIVERY_MODES } from "../utils/ob.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("OB:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const isAdmin = (u) => roles(u).includes("admin");
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|midwife|gyn|obs|consultant)/.test(r)) ? next() : res.status(403).json({ success: false, message: "Only clinical staff can open pregnancy records." })));
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });

router.get("/forms", (req, res) => res.json({ success: true, presentation: PRESENTATION, protein: PROTEIN, vaccines: VACCINES, deliveryModes: DELIVERY_MODES }));

// women in the clinic who are pregnant now, soonest due date first
router.get("/active", wrap(async (req, res) => {
  const rows = (await pool.query(`SELECT g.pregnancy_id, g.patient_id, g.lmp::text AS lmp, g.edd::text AS edd, p.first_name, p.last_name, p.umr_no,
      (SELECT MAX(recorded_at) FROM ob_records r WHERE r.pregnancy_id = g.pregnancy_id AND r.kind = 'visit') AS last_visit
      FROM ob_pregnancies g JOIN patients p ON p.patient_id = g.patient_id WHERE g.hospital_id = $1 AND g.status = 'active' ORDER BY g.edd LIMIT 300`, [req.user.hospital_id])).rows;
  res.json({ success: true, data: rows.map((r) => ({ ...r, ...(() => { const s = summarize({ lmp: r.lmp, edd: r.edd, status: "active" }, r.last_visit ? [{ kind: "visit", recorded_at: r.last_visit, details: { weight: null } }] : []); return { weeks: s.ga.text, nextVisit: s.nextVisit, nextOverdue: s.nextOverdue }; })() })) });
}));

const fmt = (g) => ({ ...g, lmp: g.lmp_t, edd: g.edd_t }); // DATE columns are read as text so time zones cannot shift them

router.get("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), h = req.user.hospital_id;
  const patient = (await pool.query("SELECT patient_id, umr_no, first_name, last_name, age, gender FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rows[0];
  if (!patient) return bad(res, "Patient not found.", 404);
  const pregnancies = (await pool.query("SELECT *, lmp::text AS lmp_t, edd::text AS edd_t FROM ob_pregnancies WHERE patient_id = $1 AND hospital_id = $2 ORDER BY lmp DESC", [id, h])).rows.map(fmt);
  const want = Number(req.query.pregnancy) || pregnancies[0]?.pregnancy_id, cur = pregnancies.find((g) => g.pregnancy_id === want) || null;
  const records = cur ? (await pool.query("SELECT * FROM ob_records WHERE pregnancy_id = $1 AND hospital_id = $2 ORDER BY recorded_at DESC LIMIT 500", [cur.pregnancy_id, h])).rows : [];
  res.json({ success: true, patient, pregnancies, current: cur, records, summary: cur ? summarize({ ...cur, age: patient.age }, records) : null });
}));

router.post("/patient/:id/pregnancy", wrap(async (req, res) => {
  const id = Number(req.params.id), h = req.user.hospital_id, v = validatePregnancy(req.body || {});
  if (v.error) return bad(res, v.error);
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rowCount) return bad(res, "Patient not found.", 404);
  if ((await pool.query("SELECT 1 FROM ob_pregnancies WHERE patient_id = $1 AND hospital_id = $2 AND status = 'active'", [id, h])).rowCount) return bad(res, "This patient already has an active pregnancy. Close it first.", 409);
  const x = v.value;
  const row = (await pool.query(`INSERT INTO ob_pregnancies (hospital_id, patient_id, lmp, edd, edd_source, gravida, para, abortions, living, previous_csection, blood_group, notes, created_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING *, lmp::text AS lmp_t, edd::text AS edd_t`,
    [h, id, x.lmp, x.edd, x.edd_source, x.gravida, x.para, x.abortions, x.living, x.previous_csection, x.blood_group, x.notes, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: fmt(row) });
}));

router.post("/pregnancy/:pid/record", wrap(async (req, res) => {
  const h = req.user.hospital_id, b = req.body || {};
  const g = (await pool.query("SELECT *, lmp::text AS lmp_t FROM ob_pregnancies WHERE pregnancy_id = $1 AND hospital_id = $2", [Number(req.params.pid), h])).rows[0];
  if (!g) return bad(res, "Pregnancy not found.", 404);
  const v = validateEntry(b.kind, b); if (v.error) return bad(res, v.error);
  if (g.status !== "active" && !["postnatal"].includes(b.kind)) return bad(res, "This pregnancy is closed. Only postnatal checks can be added.", 409);
  if (b.kind === "postnatal" && g.status === "active") return bad(res, "Record the delivery first.", 409);
  const at = b.recordedAt ? new Date(b.recordedAt) : new Date();
  if (isNaN(at) || at.getTime() > Date.now() + 5 * 60000) return bad(res, "The date and time cannot be in the future.");
  if (b.kind === "delivery" && (v.details.date < g.lmp_t || v.details.date > new Date().toISOString().slice(0, 10))) return bad(res, "Date of birth must be after the last period and not in the future.");
  const row = (await pool.query(`INSERT INTO ob_records (hospital_id, pregnancy_id, patient_id, kind, recorded_at, details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING *`,
    [h, g.pregnancy_id, g.patient_id, b.kind, at, JSON.stringify(v.details), v.notes, req.user.id ?? null, req.user.name ?? null])).rows[0];
  if (b.kind === "delivery") await pool.query("UPDATE ob_pregnancies SET status = 'delivered' WHERE pregnancy_id = $1", [g.pregnancy_id]);
  res.status(201).json({ success: true, data: row });
}));

// close a pregnancy without a delivery (miscarriage, termination, moved away)
router.patch("/pregnancy/:pid/close", wrap(async (req, res) => {
  if (!["miscarriage", "termination", "transferred"].includes(req.body?.status)) return bad(res, "Status must be miscarriage, termination or transferred.");
  const r = await pool.query("UPDATE ob_pregnancies SET status = $3 WHERE pregnancy_id = $1 AND hospital_id = $2 AND status = 'active' RETURNING pregnancy_id", [Number(req.params.pid), req.user.hospital_id, req.body.status]);
  r.rowCount ? res.json({ success: true }) : bad(res, "No active pregnancy found.", 404);
}));

router.delete("/record/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT pregnancy_id, kind, recorded_by FROM ob_records WHERE record_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return bad(res, "Entry not found.", 404);
  if (!isAdmin(req.user) && r.recorded_by !== req.user.id) return bad(res, "Only the person who entered it, or an admin, can remove it.", 403);
  await pool.query("DELETE FROM ob_records WHERE record_id = $1", [Number(req.params.id)]);
  if (r.kind === "delivery") await pool.query("UPDATE ob_pregnancies SET status = 'active' WHERE pregnancy_id = $1 AND status = 'delivered'", [r.pregnancy_id]);
  res.json({ success: true });
}));
export default router;
