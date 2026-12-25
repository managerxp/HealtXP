// Dental: tooth chart (FDI), treatment plan with costs, visit notes that complete plan items.
import express from "express";
import pool from "../config/database.js";
import { validateTooth, validateItem, canMove, totals, validateVisit, CONDITIONS, PROCEDURES, PERMANENT, MILK } from "../utils/dental.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("DENTAL:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|dent|nurse|consultant|assistant|receptionist|front)/.test(r)) ? next() : bad(res, "Only clinic staff can open dental records.", 403)));
const pid = (req) => Number(req.params.id);
const h = (req) => req.user.hospital_id;
const patientOk = async (req) => (await pool.query("SELECT 1 FROM patients WHERE patient_id = $1", [pid(req)])).rowCount > 0;
const setTooth = (hosp, patient, tooth, condition, note, by) => pool.query(`INSERT INTO dental_teeth (hospital_id, patient_id, tooth, condition, note, updated_by) VALUES ($1,$2,$3,$4,$5,$6)
  ON CONFLICT (hospital_id, patient_id, tooth) DO UPDATE SET condition = EXCLUDED.condition, note = COALESCE(EXCLUDED.note, dental_teeth.note), updated_by = EXCLUDED.updated_by, updated_at = NOW()`, [hosp, patient, tooth, condition, note, by ?? null]);

router.get("/options", (req, res) => res.json({ success: true, conditions: CONDITIONS, procedures: Object.entries(PROCEDURES).map(([name, p]) => ({ name, wholeMouth: !!p.wholeMouth })), permanent: PERMANENT, milk: MILK }));
router.get("/patient/:id", wrap(async (req, res) => {
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  const q = (t) => pool.query(t, [h(req), pid(req)]);
  const teeth = (await q("SELECT tooth, condition, note, updated_at FROM dental_teeth WHERE hospital_id = $1 AND patient_id = $2 ORDER BY tooth")).rows;
  const plan = (await q("SELECT item_id, tooth, procedure, cost, status, note, done_on::text AS done_on FROM dental_plan_items WHERE hospital_id = $1 AND patient_id = $2 ORDER BY item_id")).rows;
  const visits = (await q("SELECT visit_id, visit_date::text AS visit_date, complaint, findings, procedure_notes, next_visit_on::text AS next_visit_on FROM dental_visits WHERE hospital_id = $1 AND patient_id = $2 ORDER BY visit_date DESC, visit_id DESC LIMIT 50")).rows;
  res.json({ success: true, data: { teeth, plan, visits, totals: totals(plan) } });
}));
router.put("/patient/:id/teeth", wrap(async (req, res) => {
  const v = validateTooth(req.body); if (v.error) return bad(res, v.error);
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  await setTooth(h(req), pid(req), v.value.tooth, v.value.condition, v.value.note, req.user.id);
  res.json({ success: true });
}));
router.post("/patient/:id/plan", wrap(async (req, res) => {
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  const cur = req.body?.tooth ? (await pool.query("SELECT condition FROM dental_teeth WHERE hospital_id = $1 AND patient_id = $2 AND tooth = $3", [h(req), pid(req), Number(req.body.tooth)])).rows[0]?.condition : null;
  const v = validateItem(req.body, cur); if (v.error) return bad(res, v.error);
  const x = v.value, r = await pool.query("INSERT INTO dental_plan_items (hospital_id, patient_id, tooth, procedure, cost, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING item_id", [h(req), pid(req), x.tooth, x.procedure, x.cost, x.note, req.user.id ?? null]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.put("/plan/:id/status", wrap(async (req, res) => {
  const it = (await pool.query("SELECT status FROM dental_plan_items WHERE item_id = $1 AND hospital_id = $2", [Number(req.params.id), h(req)])).rows[0];
  if (!it) return bad(res, "Plan item not found.", 404);
  const to = req.body?.status;
  if (!canMove(it.status, to)) return bad(res, it.status === "done" ? "A completed procedure cannot be changed." : `A ${it.status} item cannot become ${to}.`, 409);
  await pool.query("UPDATE dental_plan_items SET status = $2::text, updated_at = NOW() WHERE item_id = $1", [Number(req.params.id), to]);
  res.json({ success: true });
}));
// a visit note; procedures ticked as done must be accepted ones of this patient, and they update the chart
router.post("/patient/:id/visits", wrap(async (req, res) => {
  const v = validateVisit(req.body); if (v.error) return bad(res, v.error);
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  const x = v.value, items = x.ids.length ? (await pool.query("SELECT item_id, tooth, procedure FROM dental_plan_items WHERE item_id = ANY($1) AND hospital_id = $2 AND patient_id = $3 AND status = 'accepted'", [x.ids, h(req), pid(req)])).rows : [];
  if (items.length !== x.ids.length) return bad(res, "Only accepted procedures of this patient can be marked done.", 409);
  const r = await pool.query("INSERT INTO dental_visits (hospital_id, patient_id, visit_date, complaint, findings, procedure_notes, next_visit_on, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING visit_id", [h(req), pid(req), x.day, x.complaint, x.findings, x.notes, x.next, req.user.id ?? null]);
  for (const it of items) {
    await pool.query("UPDATE dental_plan_items SET status = 'done', done_on = $2::date, visit_id = $3, updated_at = NOW() WHERE item_id = $1", [it.item_id, x.day, r.rows[0].visit_id]);
    const result = PROCEDURES[it.procedure]?.result;
    if (it.tooth && result) await setTooth(h(req), pid(req), it.tooth, result, null, req.user.id);
  }
  res.status(201).json({ success: true, data: r.rows[0], chartUpdated: items.filter((i) => i.tooth && PROCEDURES[i.procedure]?.result).length });
}));
export default router;
