// Surgery and OT beyond the theatre diary (routes/ot.js): surgery orders with the anaesthesia fitness check and pre-surgery vitals,
// recovery room, theatre rates and equipment, billing of a finished case, and the OT dashboard and analytics.
import express from "express";
import pool from "../config/database.js";
import { clash } from "./ot.js";
import { validateOrder, validateFitness, validateVitals, aldrete, canLeaveRecovery, charges, validateEquipment, DISCHARGE_TO, money2 } from "../utils/surgery.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("SURGERY:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const bad = (res, message, code = 400) => res.status(code).json({ success: false, message });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
router.use((req, res, next) => (req.user?.role && !roles(req.user).includes("patient") ? next() : bad(res, "Staff only.", 403)));
const h = (req) => req.user.hospital_id;
const id = (req, k = "id") => parseInt(req.params[k]) || 0;
const pname = "TRIM(CONCAT_WS(' ', p.first_name, p.last_name))";

// ---- surgery orders ----
// the status is worked out, never typed: cancelled > done (case completed) > scheduled (live case) > cleared (fit) > ordered
const ORDER = `SELECT o.order_id, o.patient_id, o.procedure_name, o.diagnosis, o.site_side, o.priority, o.planned_date::text AS planned_date, o.est_duration_min, o.needs, o.notes, o.consent_risks,
    o.case_id, o.cancel_reason, o.created_at, ${pname} AS patient_name, p.umr_no, p.age, p.gender,
    f.decision, f.asa_grade, c.status AS case_status, c.scheduled_start, t.name AS theatre_name, TRIM(CONCAT_WS(' ', s.first_name, s.last_name)) AS surgeon_name,
    CASE WHEN o.cancelled_at IS NOT NULL THEN 'Cancelled' WHEN c.status = 'Completed' THEN 'Done'
         WHEN c.status IN ('Scheduled', 'In theatre') THEN 'Scheduled' WHEN f.decision IN ('Fit', 'Fit with conditions') THEN 'Cleared' ELSE 'Ordered' END AS status
  FROM surgery_orders o JOIN patients p ON p.patient_id = o.patient_id
  LEFT JOIN anaesthesia_fitness f ON f.order_id = o.order_id
  LEFT JOIN ot_cases c ON c.case_id = o.case_id AND c.status <> 'Cancelled'
  LEFT JOIN ot_theatres t ON t.theatre_id = c.theatre_id LEFT JOIN employees s ON s.employee_id = c.surgeon_id`;

router.get("/orders", wrap(async (req, res) => {
  const q = `%${String(req.query.q || "").trim()}%`, st = String(req.query.status || "");
  const rows = (await pool.query(`SELECT * FROM (${ORDER} WHERE o.hospital_id = $1 AND (CONCAT_WS(' ', p.first_name, p.last_name) ILIKE $2 OR p.umr_no ILIKE $2 OR o.procedure_name ILIKE $2)) x
    WHERE ($3 = '' OR x.status = $3) ORDER BY (x.status IN ('Done', 'Cancelled')), x.planned_date NULLS LAST, x.order_id DESC LIMIT 300`, [h(req), q, st])).rows;
  res.json({ success: true, data: rows });
}));

const loadOrder = async (req, oid) => (await pool.query(`${ORDER} WHERE o.hospital_id = $1 AND o.order_id = $2`, [h(req), oid])).rows[0];

router.get("/orders/:id", wrap(async (req, res) => {
  const o = await loadOrder(req, id(req));
  if (!o) return bad(res, "Order not found.", 404);
  const fitness = (await pool.query("SELECT * FROM anaesthesia_fitness WHERE order_id = $1 AND hospital_id = $2", [o.order_id, h(req)])).rows[0] || null;
  const vitals = (await pool.query("SELECT * FROM surgery_vitals WHERE order_id = $1 AND hospital_id = $2 ORDER BY vital_id DESC", [o.order_id, h(req)])).rows;
  const hospital = (await pool.query("SELECT hospital_name FROM hospital_info WHERE hospital_id = $1", [h(req)])).rows[0]?.hospital_name;
  res.json({ success: true, data: { ...o, fitness, vitals, hospital_name: hospital } });
}));

router.post("/orders", wrap(async (req, res) => {
  const v = validateOrder(req.body); if (v.error) return bad(res, v.error);
  const x = v.value;
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [x.patient_id, h(req)])).rows[0]) return bad(res, "Patient not found.", 404);
  const r = await pool.query(`INSERT INTO surgery_orders (hospital_id, patient_id, procedure_name, diagnosis, site_side, priority, planned_date, est_duration_min, needs, notes, ordered_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING order_id`, [h(req), x.patient_id, x.procedure_name, x.diagnosis, x.site_side, x.priority, x.planned_date, x.est_duration_min, x.needs, x.notes, req.user.id]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));

const closed = (res, o) => !o ? bad(res, "Order not found.", 404) : ["Done", "Cancelled"].includes(o.status) ? bad(res, `This order is ${o.status.toLowerCase()} and can no longer be changed.`, 409) : null;

router.put("/orders/:id", wrap(async (req, res) => {
  const o = await loadOrder(req, id(req)); if (closed(res, o)) return;
  const v = validateOrder({ ...o, ...req.body, patient_id: o.patient_id }); if (v.error) return bad(res, v.error);
  const x = v.value, risks = "consent_risks" in req.body ? String(req.body.consent_risks ?? "").trim().slice(0, 3000) || null : o.consent_risks;
  await pool.query(`UPDATE surgery_orders SET procedure_name=$3, diagnosis=$4, site_side=$5, priority=$6, planned_date=$7, est_duration_min=$8, needs=$9, notes=$10, consent_risks=$11, updated_at=NOW()
    WHERE order_id=$1 AND hospital_id=$2`, [o.order_id, h(req), x.procedure_name, x.diagnosis, x.site_side, x.priority, x.planned_date, x.est_duration_min, x.needs, x.notes, risks]);
  res.json({ success: true, message: "Saved." });
}));

router.put("/orders/:id/fitness", wrap(async (req, res) => {
  const o = await loadOrder(req, id(req)); if (closed(res, o)) return;
  if (o.status === "Scheduled") return bad(res, "The case is already booked. Cancel the booking before changing the fitness decision.", 409);
  const v = validateFitness(req.body); if (v.error) return bad(res, v.error);
  const x = v.value;
  await pool.query(`INSERT INTO anaesthesia_fitness (hospital_id, order_id, asa_grade, mallampati, comorbidities, medications, fasting_from, decision, conditions, assessed_by)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
    ON CONFLICT (order_id) DO UPDATE SET asa_grade=EXCLUDED.asa_grade, mallampati=EXCLUDED.mallampati, comorbidities=EXCLUDED.comorbidities, medications=EXCLUDED.medications,
      fasting_from=EXCLUDED.fasting_from, decision=EXCLUDED.decision, conditions=EXCLUDED.conditions, assessed_by=EXCLUDED.assessed_by, assessed_at=NOW(), updated_at=NOW()`,
    [h(req), o.order_id, x.asa_grade, x.mallampati, x.comorbidities, x.medications, x.fasting_from, x.decision, x.conditions, req.user.id]);
  res.json({ success: true, message: x.decision === "Unfit, defer" ? "Saved. The patient is marked unfit, so the case cannot be booked yet." : "Saved." });
}));

router.post("/orders/:id/vitals", wrap(async (req, res) => {
  const o = await loadOrder(req, id(req)); if (closed(res, o)) return;
  const v = validateVitals(req.body); if (v.error) return bad(res, v.error);
  const x = v.value;
  await pool.query("INSERT INTO surgery_vitals (hospital_id, order_id, bp_sys, bp_dia, pulse, spo2, temp, weight, resp_rate, notes, recorded_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
    [h(req), o.order_id, x.bp_sys, x.bp_dia, x.pulse, x.spo2, x.temp, x.weight, x.resp_rate, x.notes, req.user.id]);
  res.status(201).json({ success: true, message: "Vitals saved." });
}));

// book the case in the theatre diary: needs a fit decision (an emergency may go ahead without one)
router.post("/orders/:id/schedule", wrap(async (req, res) => {
  const o = await loadOrder(req, id(req)); if (closed(res, o)) return;
  if (o.status === "Scheduled") return bad(res, "This operation is already booked.", 409);
  if (o.status !== "Cleared" && o.priority !== "Emergency") return bad(res, o.decision === "Unfit, defer" ? "The patient was marked unfit. Change the fitness decision first." : "Do the anaesthesia fitness check first (an emergency can be booked without it).", 409);
  const b = req.body || {};
  if (!b.theatre_id || !b.surgeon_id) return bad(res, "Choose the theatre and the surgeon.");
  if (!(await pool.query("SELECT 1 FROM ot_theatres WHERE theatre_id = $1 AND hospital_id = $2", [b.theatre_id, h(req)])).rows[0]) return bad(res, "Theatre not found.", 404);
  const problem = await clash(b);
  if (problem) return bad(res, problem, problem.startsWith("End") ? 400 : 409);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const made = await c.query(`INSERT INTO ot_cases (hospital_id, patient_id, theatre_id, procedure_name, diagnosis, site_side, priority, scheduled_start, scheduled_end, surgeon_id, assistant_id, anaesthetist_id, scrub_nurse_id, created_by, consent_note)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) RETURNING case_id`,
      [h(req), o.patient_id, b.theatre_id, o.procedure_name, o.diagnosis, o.site_side, o.priority, b.scheduled_start, b.scheduled_end, b.surgeon_id, b.assistant_id || null, b.anaesthetist_id || null, b.scrub_nurse_id || null, req.user.id,
        o.consent_risks ? "Risks explained (see surgery order)." : null]);
    await c.query("UPDATE surgery_orders SET case_id = $2, updated_at = NOW() WHERE order_id = $1", [o.order_id, made.rows[0].case_id]);
    await c.query("COMMIT");
    res.status(201).json({ success: true, data: { case_id: made.rows[0].case_id } });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}));

router.post("/orders/:id/cancel", wrap(async (req, res) => {
  const o = await loadOrder(req, id(req)); if (closed(res, o)) return;
  const reason = String(req.body?.reason || "").trim().slice(0, 300);
  if (!reason) return bad(res, "Say why it is cancelled.");
  if (o.case_status === "In theatre") return bad(res, "The operation has started, so it cannot be cancelled.", 409);
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    if (o.case_id && o.case_status === "Scheduled") await c.query("UPDATE ot_cases SET status = 'Cancelled', consent_note = $2, updated_at = NOW() WHERE case_id = $1 AND hospital_id = $3", [o.case_id, `Cancelled: ${reason}`, h(req)]);
    await c.query("UPDATE surgery_orders SET cancelled_at = NOW(), cancel_reason = $2, updated_at = NOW() WHERE order_id = $1", [o.order_id, reason]);
    await c.query("COMMIT");
    res.json({ success: true, message: "Cancelled." });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}));

// ---- recovery room ----
const CASE_LINE = `c.case_id, c.procedure_name, c.ended_at, c.status AS case_status, ${pname} AS patient_name, p.umr_no, p.age, p.gender, t.name AS theatre_name`;
router.get("/recovery", wrap(async (req, res) => {
  const rows = (await pool.query(`SELECT ${CASE_LINE}, r.recovery_id, r.bay, r.arrived_at, r.scores, r.discharged_at, r.discharged_to, r.notes
    FROM ot_cases c JOIN patients p ON p.patient_id = c.patient_id LEFT JOIN ot_theatres t ON t.theatre_id = c.theatre_id LEFT JOIN ot_recovery r ON r.case_id = c.case_id
    WHERE c.hospital_id = $1 AND c.status = 'Completed' AND (r.discharged_at IS NULL OR r.discharged_at > NOW() - INTERVAL '24 hours') AND c.ended_at > NOW() - INTERVAL '7 days'
    ORDER BY (r.discharged_at IS NOT NULL), c.ended_at DESC`, [h(req)])).rows;
  res.json({ success: true, data: rows });
}));
const finishedCase = async (req) => (await pool.query("SELECT case_id, status FROM ot_cases WHERE case_id = $1 AND hospital_id = $2", [id(req, "caseId"), h(req)])).rows[0];
router.post("/recovery/:caseId/arrive", wrap(async (req, res) => {
  const c = await finishedCase(req);
  if (!c) return bad(res, "Case not found.", 404);
  if (c.status !== "Completed") return bad(res, "The operation must be finished and signed first.", 409);
  const r = await pool.query("INSERT INTO ot_recovery (hospital_id, case_id, bay, recorded_by) VALUES ($1,$2,$3,$4) ON CONFLICT (case_id) DO NOTHING RETURNING recovery_id", [h(req), c.case_id, String(req.body?.bay || "").slice(0, 20) || null, req.user.id]);
  if (!r.rows[0]) return bad(res, "This patient is already in recovery.", 409);
  res.status(201).json({ success: true, message: "Patient received in recovery." });
}));
const openRecovery = async (req) => (await pool.query("SELECT * FROM ot_recovery WHERE case_id = $1 AND hospital_id = $2", [id(req, "caseId"), h(req)])).rows[0];
router.post("/recovery/:caseId/score", wrap(async (req, res) => {
  const r = await openRecovery(req);
  if (!r) return bad(res, "Receive the patient in recovery first.", 404);
  if (r.discharged_at) return bad(res, "This patient has left recovery.", 409);
  const a = aldrete(req.body); if (a.error) return bad(res, a.error);
  await pool.query("UPDATE ot_recovery SET scores = scores || $2::jsonb, updated_at = NOW() WHERE recovery_id = $1", [r.recovery_id, JSON.stringify([{ at: new Date().toISOString(), score: a.score, ready: a.ready, parts: Object.fromEntries(["activity", "respiration", "circulation", "consciousness", "colour"].map((k) => [k, Number(req.body[k])])), by: req.user.id }])]);
  res.status(201).json({ success: true, data: a });
}));
router.post("/recovery/:caseId/discharge", wrap(async (req, res) => {
  const r = await openRecovery(req);
  if (!r) return bad(res, "Receive the patient in recovery first.", 404);
  if (r.discharged_at) return bad(res, "This patient has already left recovery.", 409);
  if (!DISCHARGE_TO.includes(req.body?.to)) return bad(res, "Choose where the patient goes: Ward, ICU, Day care or Home.");
  const ok = canLeaveRecovery(r.scores || [], req.body?.override_reason); if (ok.error) return bad(res, ok.error, 409);
  await pool.query("UPDATE ot_recovery SET discharged_at = NOW(), discharged_to = $2, override_reason = $3, notes = $4, updated_at = NOW() WHERE recovery_id = $1",
    [r.recovery_id, req.body.to, String(req.body.override_reason || "").trim().slice(0, 500) || null, String(req.body.notes || "").trim().slice(0, 500) || null]);
  res.json({ success: true, message: `Sent to ${req.body.to}.` });
}));

// ---- theatre rates and equipment ----
const soon = "(e.next_service IS NOT NULL AND e.next_service <= CURRENT_DATE + 14)";
router.get("/resources", wrap(async (req, res) => {
  const theatres = (await pool.query("SELECT theatre_id, name, status, rate_per_hour FROM ot_theatres WHERE hospital_id = $1 ORDER BY name", [h(req)])).rows;
  const equipment = (await pool.query(`SELECT e.equipment_id, e.name, e.category, e.theatre_id, e.status, e.rate_per_hour, e.last_service::text AS last_service, e.next_service::text AS next_service,
      ${soon} AS service_due, (e.next_service < CURRENT_DATE) AS overdue, t.name AS theatre_name FROM ot_equipment e LEFT JOIN ot_theatres t ON t.theatre_id = e.theatre_id WHERE e.hospital_id = $1 ORDER BY e.name`, [h(req)])).rows;
  res.json({ success: true, data: { theatres, equipment } });
}));
router.put("/theatres/:id/rate", wrap(async (req, res) => {
  const rate = money2(req.body?.rate_per_hour); if (rate === null) return bad(res, "Rate must be a number, 0 or more.");
  const r = await pool.query("UPDATE ot_theatres SET rate_per_hour = $3, updated_at = NOW() WHERE theatre_id = $1 AND hospital_id = $2", [id(req), h(req), rate]);
  return r.rowCount ? res.json({ success: true, message: "Rate saved. It applies to cases billed from now on." }) : bad(res, "Theatre not found.", 404);
}));
const theatreOk = async (req, tid) => !tid || (await pool.query("SELECT 1 FROM ot_theatres WHERE theatre_id = $1 AND hospital_id = $2", [tid, h(req)])).rows[0];
router.post("/equipment", wrap(async (req, res) => {
  const v = validateEquipment(req.body); if (v.error) return bad(res, v.error);
  const x = v.value; if (!(await theatreOk(req, x.theatre_id))) return bad(res, "Theatre not found.", 404);
  const r = await pool.query("INSERT INTO ot_equipment (hospital_id, name, category, theatre_id, status, rate_per_hour, last_service, next_service) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING equipment_id",
    [h(req), x.name, x.category, x.theatre_id, x.status, x.rate_per_hour, x.last_service, x.next_service]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.put("/equipment/:id", wrap(async (req, res) => {
  const v = validateEquipment(req.body); if (v.error) return bad(res, v.error);
  const x = v.value; if (!(await theatreOk(req, x.theatre_id))) return bad(res, "Theatre not found.", 404);
  const r = await pool.query("UPDATE ot_equipment SET name=$3, category=$4, theatre_id=$5, status=$6, rate_per_hour=$7, last_service=$8, next_service=$9, updated_at=NOW() WHERE equipment_id=$1 AND hospital_id=$2",
    [id(req), h(req), x.name, x.category, x.theatre_id, x.status, x.rate_per_hour, x.last_service, x.next_service]);
  return r.rowCount ? res.json({ success: true, message: "Saved." }) : bad(res, "Equipment not found.", 404);
}));

// equipment used in a case (billed at the rate on the day it was logged)
const caseOf = async (req, cid) => (await pool.query("SELECT case_id, status, invoice_id FROM ot_cases WHERE case_id = $1 AND hospital_id = $2", [cid, h(req)])).rows[0];
router.post("/cases/:id/equipment", wrap(async (req, res) => {
  const c = await caseOf(req, id(req)); if (!c) return bad(res, "Case not found.", 404);
  if (c.invoice_id) return bad(res, "This case is already on an invoice.", 409);
  const hours = Number(req.body?.hours);
  if (!Number.isFinite(hours) || hours <= 0 || hours > 24) return bad(res, "Hours must be more than 0 and at most 24.");
  const e = (await pool.query("SELECT equipment_id, rate_per_hour, status FROM ot_equipment WHERE equipment_id = $1 AND hospital_id = $2", [Number(req.body?.equipment_id) || 0, h(req)])).rows[0];
  if (!e) return bad(res, "Equipment not found.", 404);
  if (e.status === "Retired") return bad(res, "This equipment is retired.", 409);
  await pool.query("INSERT INTO ot_equipment_use (hospital_id, case_id, equipment_id, hours, rate) VALUES ($1,$2,$3,$4,$5)", [h(req), c.case_id, e.equipment_id, hours, e.rate_per_hour]);
  res.status(201).json({ success: true, message: "Added." });
}));
router.delete("/equipment-use/:id", wrap(async (req, res) => {
  const u = (await pool.query("SELECT u.use_id, c.invoice_id FROM ot_equipment_use u JOIN ot_cases c ON c.case_id = u.case_id WHERE u.use_id = $1 AND u.hospital_id = $2", [id(req), h(req)])).rows[0];
  if (!u) return bad(res, "Not found.", 404);
  if (u.invoice_id) return bad(res, "This case is already on an invoice.", 409);
  await pool.query("DELETE FROM ot_equipment_use WHERE use_id = $1 AND hospital_id = $2", [u.use_id, h(req)]);
  res.json({ success: true, message: "Removed." });
}));

// ---- billing: what each finished case should cost, what was billed, and the invoice ----
async function costOf(hosp, c) {
  const rate = (await pool.query("SELECT rate_per_hour FROM ot_theatres WHERE theatre_id = $1 AND hospital_id = $2", [c.theatre_id, hosp])).rows[0]?.rate_per_hour;
  const use = (await pool.query("SELECT e.name, u.hours, u.rate, u.use_id FROM ot_equipment_use u JOIN ot_equipment e ON e.equipment_id = u.equipment_id WHERE u.case_id = $1 AND u.hospital_id = $2 ORDER BY u.use_id", [c.case_id, hosp])).rows;
  return { ...charges(c, rate, use), rate: Number(rate || 0), use };
}
const day = (v) => (/^\d{4}-\d{2}-\d{2}$/.test(String(v || "")) ? v : null);
router.get("/reconciliation", wrap(async (req, res) => {
  const cases = (await pool.query(`SELECT c.case_id, c.theatre_id, c.procedure_name, c.scheduled_start, c.scheduled_end, c.started_at, c.ended_at, c.invoice_id, ${pname} AS patient_name, p.umr_no, t.name AS theatre_name,
      i.invoice_number, i.final_amount, i.is_paid FROM ot_cases c JOIN patients p ON p.patient_id = c.patient_id LEFT JOIN ot_theatres t ON t.theatre_id = c.theatre_id LEFT JOIN billing_invoice i ON i.id = c.invoice_id
    WHERE c.hospital_id = $1 AND c.status = 'Completed' AND ($2::date IS NULL OR c.ended_at >= $2::date) AND ($3::date IS NULL OR c.ended_at < $3::date + 1) ORDER BY c.ended_at DESC LIMIT 300`, [h(req), day(req.query.from), day(req.query.to)])).rows;
  const out = [];
  for (const c of cases) {
    const k = await costOf(h(req), c);
    const billed = c.invoice_id ? Number(c.final_amount) : null;
    out.push({ case_id: c.case_id, patient_name: c.patient_name, umr_no: c.umr_no, procedure_name: c.procedure_name, theatre_name: c.theatre_name, ended_at: c.ended_at, hours: k.hours, rate: k.rate,
      theatre_charge: k.theatre, equipment_charge: k.equipment, should_bill: k.total, invoice_id: c.invoice_id, invoice_number: c.invoice_number, billed, is_paid: c.is_paid,
      state: !c.invoice_id ? (k.total > 0 ? "Not billed" : "No rate set") : Math.abs(billed - k.total) > 0.01 ? "Differs" : "Billed" });
  }
  const sum = (f) => Math.round(out.filter(f).reduce((s, r) => s + (f === unbilled ? r.should_bill : r.billed ?? 0), 0) * 100) / 100;
  function unbilled(r) { return r.state === "Not billed"; }
  res.json({ success: true, data: out, totals: { not_billed: sum(unbilled), billed: sum((r) => r.invoice_id) } });
}));
router.get("/cases/:id/charges", wrap(async (req, res) => {
  const c = (await pool.query("SELECT case_id, theatre_id, scheduled_start, scheduled_end, started_at, ended_at, status, invoice_id FROM ot_cases WHERE case_id = $1 AND hospital_id = $2", [id(req), h(req)])).rows[0];
  if (!c) return bad(res, "Case not found.", 404);
  res.json({ success: true, data: { ...(await costOf(h(req), c)), invoice_id: c.invoice_id, status: c.status } });
}));
router.post("/cases/:id/invoice", wrap(async (req, res) => {
  const c = (await pool.query("SELECT c.*, p.umr_no FROM ot_cases c JOIN patients p ON p.patient_id = c.patient_id WHERE c.case_id = $1 AND c.hospital_id = $2", [id(req), h(req)])).rows[0];
  if (!c) return bad(res, "Case not found.", 404);
  if (c.status !== "Completed") return bad(res, "Only a finished and signed case can be billed.", 409);
  if (c.invoice_id) return bad(res, "This case is already on an invoice.", 409);
  const k = await costOf(h(req), c);
  if (k.total <= 0) return bad(res, "No theatre rate or equipment rate is set, so there is nothing to bill. Set the rates on the Resources page.", 409);
  const cl = await pool.connect();
  try {
    await cl.query("BEGIN");
    const locked = (await cl.query("SELECT invoice_id FROM ot_cases WHERE case_id = $1 FOR UPDATE", [c.case_id])).rows[0];
    if (locked.invoice_id) { await cl.query("ROLLBACK"); return bad(res, "This case is already on an invoice.", 409); }
    const dayS = new Date().toISOString().slice(0, 10), n = (await cl.query("SELECT COUNT(*)::int AS n FROM billing_invoice WHERE DATE(invoice_date) = CURRENT_DATE AND hospital_id = $1", [h(req)])).rows[0].n + 1;
    const number = `INV-${dayS.replace(/-/g, "").slice(2)}-O${String(n).padStart(4, "0")}`;
    const inv = (await cl.query("INSERT INTO billing_invoice (patient_id, hospital_id, umr_number, invoice_number, total_amount, final_amount, is_paid, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$5,false,$6,$6) RETURNING id",
      [c.patient_id, h(req), c.umr_no, number, k.total, req.user.id])).rows[0].id;
    const lines = [...(k.theatre > 0 ? [{ label: `OT: theatre ${k.hours} h, ${c.procedure_name}`, total: k.theatre }] : []), ...k.lines.map((l) => ({ label: `OT equipment: ${l.name} ${l.hours} h`, total: l.total }))];
    for (const l of lines) {
      let sv = (await cl.query("SELECT service_id FROM service_item_mapping WHERE hospital_id = $1 AND service_type = 'OT' AND service_name = $2 LIMIT 1", [h(req), l.label])).rows[0];
      if (!sv) sv = (await cl.query("INSERT INTO service_item_mapping (hospital_id, service_name, service_type, service_ref_id, price, currency) VALUES ($1,$2,'OT',0,$3,'INR') RETURNING service_id", [h(req), l.label, l.total])).rows[0];
      await cl.query("INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price) VALUES ($1,$2,$3,1,$4,$4)", [inv, sv.service_id, l.label, l.total]);
    }
    await cl.query("UPDATE ot_cases SET invoice_id = $2, updated_at = NOW() WHERE case_id = $1", [c.case_id, inv]);
    await cl.query("COMMIT");
    res.status(201).json({ success: true, data: { invoice_id: inv, invoice_number: number, total: k.total } });
  } catch (e) { await cl.query("ROLLBACK").catch(() => {}); throw e; } finally { cl.release(); }
}));

// ---- dashboard and analytics ----
const FROM = { today: "CURRENT_DATE", 7: "CURRENT_DATE - 6", 30: "CURRENT_DATE - 29", 90: "CURRENT_DATE - 89", month: "date_trunc('month', CURRENT_DATE)", year: "date_trunc('year', CURRENT_DATE)" };
router.get("/analytics", wrap(async (req, res) => {
  const from = FROM[String(req.query.range)] || FROM[30], q = (sql, v = []) => pool.query(sql, [h(req), ...v]).then((r) => r.rows);
  const cases = await q(`SELECT c.status, c.priority, c.scheduled_start, c.started_at, c.ended_at, c.consent_note, c.theatre_id, c.surgeon_id, t.name AS theatre, TRIM(CONCAT_WS(' ', s.first_name, s.last_name)) AS surgeon
    FROM ot_cases c LEFT JOIN ot_theatres t ON t.theatre_id = c.theatre_id LEFT JOIN employees s ON s.employee_id = c.surgeon_id WHERE c.hospital_id = $1 AND c.scheduled_start >= ${from}`);
  const count = (arr, key) => Object.entries(arr.reduce((m, x) => { const k = key(x); if (k) m[k] = (m[k] || 0) + 1; return m; }, {})).map(([name, n]) => ({ name, n })).sort((a, b) => b.n - a.n);
  const mins = (a, b) => (new Date(b) - new Date(a)) / 6e4;
  const done = cases.filter((c) => c.status === "Completed" && c.started_at && c.ended_at), started = cases.filter((c) => c.started_at);
  const avg = (xs) => (xs.length ? Math.round(xs.reduce((s, v) => s + v, 0) / xs.length) : null);
  const hoursBy = {}; for (const c of done) hoursBy[c.theatre] = (hoursBy[c.theatre] || 0) + mins(c.started_at, c.ended_at) / 60;
  const rec = await q(`SELECT arrived_at, discharged_at FROM ot_recovery WHERE hospital_id = $1 AND discharged_at IS NOT NULL AND arrived_at >= ${from}`);
  const pipeline = await q(`SELECT status, COUNT(*)::int AS n FROM (${ORDER} WHERE o.hospital_id = $1) x GROUP BY status`);
  const today = (await q(`SELECT
      (SELECT COUNT(*)::int FROM ot_cases WHERE hospital_id = $1 AND scheduled_start::date = CURRENT_DATE AND status <> 'Cancelled') AS cases_today,
      (SELECT COUNT(*)::int FROM ot_cases WHERE hospital_id = $1 AND status = 'In theatre') AS in_theatre,
      (SELECT COUNT(*)::int FROM ot_cases WHERE hospital_id = $1 AND scheduled_start::date = CURRENT_DATE AND status = 'Completed') AS done_today,
      (SELECT COUNT(*)::int FROM ot_recovery WHERE hospital_id = $1 AND discharged_at IS NULL) AS in_recovery,
      (SELECT COUNT(*)::int FROM ot_equipment e WHERE e.hospital_id = $1 AND e.status <> 'Retired' AND ${soon}) AS equipment_due,
      (SELECT COUNT(*)::int FROM (${ORDER} WHERE o.hospital_id = $1) x WHERE x.status = 'Ordered' AND x.decision IS NULL) AS awaiting_fitness`))[0];
  res.json({ success: true, data: {
    today,
    totals: { cases: cases.length, completed: cases.filter((c) => c.status === "Completed").length, cancelled: cases.filter((c) => c.status === "Cancelled").length, emergency: cases.filter((c) => c.priority === "Emergency").length,
      avg_duration_min: avg(done.map((c) => mins(c.started_at, c.ended_at))), avg_start_delay_min: avg(started.filter((c) => c.scheduled_start).map((c) => mins(c.scheduled_start, c.started_at))), avg_recovery_min: avg(rec.map((r) => mins(r.arrived_at, r.discharged_at))) },
    byStatus: count(cases, (c) => c.status), byPriority: count(cases, (c) => c.priority), bySurgeon: count(cases.filter((c) => c.status !== "Cancelled"), (c) => c.surgeon).slice(0, 10),
    byTheatre: count(cases.filter((c) => c.status !== "Cancelled"), (c) => c.theatre).map((t) => ({ ...t, hours: Math.round((hoursBy[t.name] || 0) * 10) / 10 })),
    cancelReasons: count(cases.filter((c) => c.status === "Cancelled"), (c) => String(c.consent_note || "").replace(/^Cancelled:\s*/, "").trim() || "No reason written").slice(0, 8),
    byDay: count(cases.filter((c) => c.status !== "Cancelled"), (c) => new Date(c.scheduled_start).toISOString().slice(0, 10)).sort((a, b) => a.name.localeCompare(b.name)), pipeline } });
}));

export default router;
