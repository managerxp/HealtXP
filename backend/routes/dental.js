// Dental: tooth chart (FDI), treatment plan with costs, visit notes that complete plan items.
import express from "express";
import pool from "../config/database.js";
import { validateTooth, validateItem, canMove, totals, validateVisit, billable, itemLabel, CONDITIONS, PROCEDURES, PERMANENT, MILK } from "../utils/dental.js";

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
  const plan = (await q("SELECT p.item_id, p.tooth, p.procedure, p.cost, p.status, p.note, p.done_on::text AS done_on, p.invoice_id, i.invoice_number, i.is_paid FROM dental_plan_items p LEFT JOIN billing_invoice i ON i.id = p.invoice_id WHERE p.hospital_id = $1 AND p.patient_id = $2 ORDER BY p.item_id")).rows;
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
  const it = (await pool.query("SELECT status, invoice_id FROM dental_plan_items WHERE item_id = $1 AND hospital_id = $2", [Number(req.params.id), h(req)])).rows[0];
  if (!it) return bad(res, "Plan item not found.", 404);
  const to = req.body?.status;
  if (it.invoice_id) return bad(res, "This procedure is already on an invoice, so its status cannot change.", 409);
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
// one invoice for the chosen accepted/done procedures; each is billed once
router.post("/patient/:id/invoice", wrap(async (req, res) => {
  const ids = [...new Set((Array.isArray(req.body?.item_ids) ? req.body.item_ids : []).map(Number).filter(Boolean))];
  const pt = (await pool.query("SELECT patient_id, umr_no FROM patients WHERE patient_id = $1", [pid(req)])).rows[0];
  if (!pt) return bad(res, "Patient not found.", 404);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const items = (await c.query("SELECT item_id, tooth, procedure, cost, status, invoice_id FROM dental_plan_items WHERE item_id = ANY($1) AND hospital_id = $2 AND patient_id = $3 ORDER BY item_id FOR UPDATE", [ids, h(req), pid(req)])).rows;
    if (items.length !== ids.length) { await c.query("ROLLBACK"); return bad(res, "A procedure was not found for this patient.", 404); }
    const b = billable(items); if (b.error) { await c.query("ROLLBACK"); return bad(res, b.error, 409); }
    const day = new Date().toISOString().slice(0, 10), n = (await c.query("SELECT COUNT(*)::int AS n FROM billing_invoice WHERE DATE(invoice_date) = CURRENT_DATE AND hospital_id = $1", [h(req)])).rows[0].n + 1;
    const number = `INV-${day.replace(/-/g, "").slice(2)}-D${String(n).padStart(4, "0")}`;
    const inv = (await c.query("INSERT INTO billing_invoice (patient_id, hospital_id, umr_number, invoice_number, total_amount, final_amount, is_paid, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$5,false,$6,$6) RETURNING id", [pid(req), h(req), pt.umr_no, number, b.total, req.user.id ?? null])).rows[0].id;
    for (const i of items) {
      // billing items need a service row: one per hospital per procedure name, created on first use
      const label = itemLabel(i);
      let sv = (await c.query("SELECT service_id FROM service_item_mapping WHERE hospital_id = $1 AND service_type = 'Dental' AND service_name = $2 LIMIT 1", [h(req), label])).rows[0];
      if (!sv) sv = (await c.query("INSERT INTO service_item_mapping (hospital_id, service_name, service_type, service_ref_id, price, currency) VALUES ($1,$2,'Dental',0,$3,'INR') RETURNING service_id", [h(req), label, i.cost])).rows[0];
      await c.query("INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price) VALUES ($1,$2,$3,1,$4,$4)", [inv, sv.service_id, label, i.cost]);
      await c.query("UPDATE dental_plan_items SET invoice_id = $2, updated_at = NOW() WHERE item_id = $1", [i.item_id, inv]);
    }
    await c.query("COMMIT");
    res.status(201).json({ success: true, data: { invoice_id: inv, invoice_number: number, total: b.total } });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); console.error("DENTAL BILL:", e.message); bad(res, "Could not create the invoice.", 500); } finally { c.release(); }
}));
export default router;
