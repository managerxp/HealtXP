// Dental: tooth chart (FDI), treatment plan with costs, visit notes that complete plan items.
import express from "express";
import pool from "../config/database.js";
import { validateTooth, validateImplant, validateRecord, recordFor, RECORDS, validateItem, canMove, totals, validateVisit, billable, itemLabel, CONDITIONS, PROCEDURES, PERMANENT, MILK } from "../utils/dental.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("DENTAL:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|dent|nurse|consultant|assistant|receptionist|front)/.test(r)) ? next() : bad(res, "Only clinic staff can open dental records.", 403)));
const pid = (req) => Number(req.params.id);
const h = (req) => req.user.hospital_id;
const clinician = (req) => roles(req.user).some((r) => /^(admin|doctor|dent|consultant)/.test(r));
const patientOk = async (req) => (await pool.query("SELECT 1 FROM patients WHERE patient_id = $1", [pid(req)])).rowCount > 0;
const setTooth = (hosp, patient, tooth, condition, note, by) => pool.query(`INSERT INTO dental_teeth (hospital_id, patient_id, tooth, condition, note, updated_by) VALUES ($1,$2,$3,$4,$5,$6)
  ON CONFLICT (hospital_id, patient_id, tooth) DO UPDATE SET condition = EXCLUDED.condition, note = COALESCE(EXCLUDED.note, dental_teeth.note), updated_by = EXCLUDED.updated_by, updated_at = NOW()`, [hosp, patient, tooth, condition, note, by ?? null]);

const IMPLANT = "i.implant_id, i.patient_id, i.tooth, i.maker, i.model, i.size, i.lot_no, i.serial_no, i.placed_on::text AS placed_on, i.note";
// prices: what this clinic last charged for each treatment, so it is typed only once
router.get("/options", wrap(async (req, res) => {
  const last = (await pool.query("SELECT DISTINCT ON (procedure) procedure, cost::float AS cost FROM dental_plan_items WHERE hospital_id = $1 AND cost > 0 ORDER BY procedure, item_id DESC", [h(req)])).rows;
  res.json({ success: true, conditions: CONDITIONS, procedures: Object.entries(PROCEDURES).map(([name, p]) => ({ name, wholeMouth: !!p.wholeMouth })), permanent: PERMANENT, milk: MILK, records: RECORDS, prices: Object.fromEntries(last.map((r) => [r.procedure, r.cost])) });
}));
router.put("/plan/:id/cost", wrap(async (req, res) => {
  const cost = Number(req.body?.cost);
  if (!Number.isFinite(cost) || cost < 0 || cost > 9999999) return bad(res, "The price must be a number.");
  const r = await pool.query("UPDATE dental_plan_items SET cost = $3, updated_at = NOW() WHERE item_id = $1 AND hospital_id = $2 AND invoice_id IS NULL", [Number(req.params.id), h(req), cost]);
  r.rowCount ? res.json({ success: true }) : bad(res, "This treatment is already on an invoice, or was not found.", 409);
}));
// a tap by mistake: only an offer nobody has acted on can be taken off; anything else stays on record
router.delete("/plan/:id", wrap(async (req, res) => {
  const r = await pool.query(`DELETE FROM dental_plan_items p WHERE p.item_id = $1 AND p.hospital_id = $2 AND p.status = 'planned' AND p.invoice_id IS NULL
    AND NOT EXISTS (SELECT 1 FROM dental_consents c WHERE c.item_id = p.item_id) AND NOT EXISTS (SELECT 1 FROM dental_sittings s WHERE s.item_id = p.item_id)`, [Number(req.params.id), h(req)]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Only a new offer can be removed. Mark it declined instead.", 409);
}));
router.get("/last-record", wrap(async (req, res) => {
  const r = await pool.query("SELECT details FROM dental_plan_items WHERE hospital_id = $1 AND procedure = $2 AND details IS NOT NULL AND item_id <> $3 ORDER BY updated_at DESC LIMIT 1", [h(req), String(req.query.procedure || ""), Number(req.query.not) || 0]);
  res.json({ success: true, data: r.rows[0]?.details || null });
}));
router.get("/patient/:id", wrap(async (req, res) => {
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  const q = (t) => pool.query(t, [h(req), pid(req)]);
  const teeth = (await q("SELECT tooth, condition, note, updated_at FROM dental_teeth WHERE hospital_id = $1 AND patient_id = $2 ORDER BY tooth")).rows;
  const plan = (await q("SELECT p.item_id, p.tooth, p.procedure, p.cost, p.status, p.note, p.details, p.done_on::text AS done_on, p.invoice_id, i.invoice_number, i.is_paid FROM dental_plan_items p LEFT JOIN billing_invoice i ON i.id = p.invoice_id WHERE p.hospital_id = $1 AND p.patient_id = $2 ORDER BY p.item_id")).rows;
  const visits = (await q("SELECT visit_id, visit_date::text AS visit_date, complaint, findings, procedure_notes, next_visit_on::text AS next_visit_on FROM dental_visits WHERE hospital_id = $1 AND patient_id = $2 ORDER BY visit_date DESC, visit_id DESC LIMIT 50")).rows;
  const sittings = (await q("SELECT sitting_id, item_id, sitting_date::text AS sitting_date, step, note FROM dental_sittings WHERE hospital_id = $1 AND patient_id = $2 ORDER BY sitting_date, sitting_id")).rows;
  const quotes = (await q("SELECT quote_id, items, total::float AS total, valid_until::text AS valid_until, accepted_at, created_at::date::text AS made_on FROM dental_quotes WHERE hospital_id = $1 AND patient_id = $2 ORDER BY quote_id DESC LIMIT 20")).rows;
  const consents = (await q("SELECT consent_id, item_id, procedure, consent_text, signed_name, relation, signature, created_at FROM dental_consents WHERE hospital_id = $1 AND patient_id = $2 ORDER BY consent_id DESC LIMIT 20")).rows;
  const implants = (await q(`SELECT ${IMPLANT} FROM dental_implants i WHERE i.hospital_id = $1 AND i.patient_id = $2 ORDER BY i.implant_id`)).rows;
  res.json({ success: true, data: { teeth, plan, visits, sittings, quotes, consents, implants, totals: totals(plan) } });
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
// --- sittings: work on an accepted procedure that takes more than one visit. Finishing it is still done through a visit note.
router.post("/plan/:id/sittings", wrap(async (req, res) => {
  const day = String(req.body?.sitting_date || ""), note = String(req.body?.note || "").trim().slice(0, 500) || null;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(day)) || Date.parse(day) > Date.now() + 864e5) return bad(res, "Choose the day of the sitting. It cannot be in the future.");
  const it = (await pool.query("SELECT patient_id, status, procedure FROM dental_plan_items WHERE item_id = $1 AND hospital_id = $2", [Number(req.params.id), h(req)])).rows[0];
  if (!it) return bad(res, "Plan item not found.", 404);
  if (it.status !== "accepted") return bad(res, "Sittings are added while the procedure is accepted and not yet finished.", 409);
  const step = String(req.body?.step || "") || null;
  if (step && !recordFor(it.procedure).steps.includes(step)) return bad(res, "Choose a stage from the list.");
  await pool.query("INSERT INTO dental_sittings (hospital_id, patient_id, item_id, sitting_date, step, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7)", [h(req), it.patient_id, Number(req.params.id), day, step, note, req.user.id ?? null]);
  res.status(201).json({ success: true });
}));

// --- treatment record (canals, materials, shade...): kept with the procedure, editable also after it is done
router.put("/plan/:id/record", wrap(async (req, res) => {
  if (!clinician(req)) return bad(res, "Only a dentist or admin can write the treatment record.", 403);
  const it = (await pool.query("SELECT procedure, status FROM dental_plan_items WHERE item_id = $1 AND hospital_id = $2", [Number(req.params.id), h(req)])).rows[0];
  if (!it) return bad(res, "Plan item not found.", 404);
  if (!["accepted", "done"].includes(it.status)) return bad(res, "The patient has to accept the procedure first.", 409);
  const v = validateRecord(it.procedure, req.body); if (v.error) return bad(res, v.error);
  await pool.query("UPDATE dental_plan_items SET details = $2, updated_at = NOW() WHERE item_id = $1", [Number(req.params.id), JSON.stringify(v.value)]);
  res.json({ success: true });
}));

// --- quotation: a dated copy of chosen procedures and their prices, so what the patient was told stays on record
router.post("/patient/:id/quotes", wrap(async (req, res) => {
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  const ids = [...new Set((Array.isArray(req.body?.item_ids) ? req.body.item_ids : []).map(Number).filter(Boolean))];
  const items = (await pool.query("SELECT item_id, tooth, procedure, cost::float AS cost FROM dental_plan_items WHERE item_id = ANY($1) AND hospital_id = $2 AND patient_id = $3 AND status IN ('planned', 'accepted') AND invoice_id IS NULL ORDER BY item_id", [ids, h(req), pid(req)])).rows;
  if (!items.length || items.length !== ids.length) return bad(res, "Choose offered or accepted procedures that are not billed yet.", 409);
  const until = /^\d{4}-\d{2}-\d{2}$/.test(req.body?.valid_until || "") ? req.body.valid_until : null;
  const r = await pool.query("INSERT INTO dental_quotes (hospital_id, patient_id, items, total, valid_until, created_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING quote_id", [h(req), pid(req), JSON.stringify(items), items.reduce((a, i) => a + i.cost, 0), until, req.user.id ?? null]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.post("/quotes/:id/accept", wrap(async (req, res) => {
  const qu = (await pool.query("UPDATE dental_quotes SET accepted_at = NOW(), updated_at = NOW() WHERE quote_id = $1 AND hospital_id = $2 AND accepted_at IS NULL AND (valid_until IS NULL OR valid_until >= CURRENT_DATE) RETURNING items, patient_id", [Number(req.params.id), h(req)])).rows[0];
  if (!qu) return bad(res, "This quotation was already accepted, has run out, or was not found.", 409);
  await pool.query("UPDATE dental_plan_items SET status = 'accepted', updated_at = NOW() WHERE item_id = ANY($1) AND hospital_id = $2 AND patient_id = $3 AND status = 'planned'", [qu.items.map((i) => i.item_id), h(req), qu.patient_id]);
  res.json({ success: true });
}));

// --- consent: the clinic's own wording, signed on screen. There is no route to change or delete one.
router.post("/patient/:id/consents", wrap(async (req, res) => {
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  const b = req.body || {}, text = String(b.consent_text || "").trim(), name = String(b.signed_name || "").trim().slice(0, 120), sig = String(b.signature || "");
  if (text.length < 20 || text.length > 5000) return bad(res, "Write the consent wording the patient is agreeing to.");
  if (!name) return bad(res, "Write the name of the person signing.");
  if (!["Patient", "Parent", "Guardian", "Relative"].includes(b.relation)) return bad(res, "Choose who is signing.");
  if (!/^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(sig) || sig.length > 90000) return bad(res, "The signature is missing. Please sign in the box.");
  const it = b.item_id ? (await pool.query("SELECT item_id, procedure FROM dental_plan_items WHERE item_id = $1 AND hospital_id = $2 AND patient_id = $3", [Number(b.item_id), h(req), pid(req)])).rows[0] : null;
  if (b.item_id && !it) return bad(res, "That procedure is not on this patient's plan.", 404);
  await pool.query("INSERT INTO dental_consents (hospital_id, patient_id, item_id, procedure, consent_text, signed_name, relation, signature, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)", [h(req), pid(req), it?.item_id ?? null, it?.procedure ?? null, text, name, b.relation, sig, req.user.id ?? null]);
  res.status(201).json({ success: true });
}));
// the wording this clinic used last time for the same procedure, so it is typed once
router.get("/consent-text", wrap(async (req, res) => {
  const r = await pool.query("SELECT consent_text FROM dental_consents WHERE hospital_id = $1 AND procedure IS NOT DISTINCT FROM $2 ORDER BY consent_id DESC LIMIT 1", [h(req), req.query.procedure || null]);
  res.json({ success: true, data: r.rows[0]?.consent_text || "" });
}));

// --- implant register: recorded per patient, found across the clinic by lot or serial number
router.post("/patient/:id/implants", wrap(async (req, res) => {
  const v = validateImplant(req.body); if (v.error) return bad(res, v.error);
  if (!(await patientOk(req))) return bad(res, "Patient not found.", 404);
  const x = v.value;
  if (x.serial && (await pool.query("SELECT 1 FROM dental_implants WHERE hospital_id = $1 AND lower(serial_no) = lower($2) AND lower(coalesce(maker, '')) = lower(coalesce($3, ''))", [h(req), x.serial, x.maker])).rowCount) return bad(res, "That serial number is already recorded.", 409);
  const r = await pool.query("INSERT INTO dental_implants (hospital_id, patient_id, tooth, maker, model, size, lot_no, serial_no, placed_on, note, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING implant_id", [h(req), pid(req), x.tooth, x.maker, x.model, x.size, x.lot, x.serial, x.placed, x.note, req.user.id ?? null]);
  await setTooth(h(req), pid(req), x.tooth, "implant", null, req.user.id);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.delete("/implants/:id", wrap(async (req, res) => {
  if (!clinician(req)) return bad(res, "Only a dentist or admin can remove an implant record.", 403);
  const r = await pool.query("DELETE FROM dental_implants WHERE implant_id = $1 AND hospital_id = $2", [Number(req.params.id), h(req)]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Record not found.", 404);
}));
router.get("/implants", wrap(async (req, res) => {
  const q = String(req.query.q || "").trim().slice(0, 60).replace(/[\\%_]/g, "\\$&");
  const rows = (await pool.query(`SELECT ${IMPLANT}, p.first_name, p.last_name, p.umr_no, c.phone_number
     FROM dental_implants i JOIN patients p ON p.patient_id = i.patient_id LEFT JOIN communication c ON c.contact_id = p.contact_id
    WHERE i.hospital_id = $1 AND ($2 = '' OR concat_ws(' ', i.lot_no, i.serial_no, i.maker, i.model) ILIKE '%' || $2 || '%')
    ORDER BY i.implant_id DESC LIMIT 200`, [h(req), q])).rows;
  res.json({ success: true, data: rows });
}));

// --- chairs: who sits where on a day
router.post("/chairs", wrap(async (req, res) => {
  const name = String(req.body?.name || "").trim().slice(0, 40);
  if (!name) return bad(res, "Give the chair a name.");
  await pool.query("INSERT INTO dental_chairs (hospital_id, name) VALUES ($1,$2)", [h(req), name]);
  res.status(201).json({ success: true });
}));
router.delete("/chairs/:id", wrap(async (req, res) => {
  await pool.query("UPDATE dental_chairs SET is_active = FALSE, updated_at = NOW() WHERE chair_id = $1 AND hospital_id = $2", [Number(req.params.id), h(req)]);
  res.json({ success: true });
}));
router.get("/day", wrap(async (req, res) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date || "") ? req.query.date : new Date().toISOString().slice(0, 10);
  const chairs = (await pool.query("SELECT chair_id, name FROM dental_chairs WHERE hospital_id = $1 AND is_active ORDER BY chair_id", [h(req)])).rows;
  const appointments = (await pool.query(`SELECT a.appointment_id, a.chair_id, a.status, p.patient_id, p.first_name, p.last_name, TO_CHAR(s.slot_start_time, 'HH24:MI') AS start, TO_CHAR(s.slot_end_time, 'HH24:MI') AS "end",
      CONCAT_WS(' ', p.first_name, p.last_name) AS patient, CONCAT_WS(' ', e.first_name, e.last_name) AS doctor
    FROM appointments a JOIN patients p ON p.patient_id = a.patient_id JOIN employees e ON e.employee_id = a.emp_id LEFT JOIN doctor_slots s ON s.slot_id = a.slot_id
    WHERE a.hospital_id = $1 AND a.appointment_date = $2 AND a.status NOT IN ('cancelled', 'rescheduled') ORDER BY s.slot_start_time NULLS LAST, a.appointment_id`, [h(req), day])).rows;
  const closed = (await pool.query("SELECT name FROM holidays WHERE hospital_id = $1 AND holiday_date = $2 AND is_mandatory_coverage IS NOT TRUE", [h(req), day])).rows[0]?.name || null;
  // patients who walked in and were checked in at the desk have no booking, so they are listed separately
  const walkins = (await pool.query(`SELECT DISTINCT p.patient_id, p.first_name, p.last_name FROM check_ins c JOIN patients p ON p.patient_id = c.patient_id
    WHERE p.hospital_id = $1 AND c.check_in_time::date = $2 ORDER BY p.first_name, p.last_name`, [h(req), day])).rows;
  res.json({ success: true, data: { date: day, chairs, appointments, walkins, closed } });
}));
router.put("/appointments/:id/chair", wrap(async (req, res) => {
  const chair = Number(req.body?.chair_id) || null, c = await pool.connect();
  try {
    await c.query("BEGIN");
    await c.query("SELECT pg_advisory_xact_lock(7314, $1)", [h(req)]); // two desks must not fill one chair at once
    const stop = async (m, code) => { await c.query("ROLLBACK"); return bad(res, m, code); };
    const a = (await c.query("SELECT a.appointment_id, a.appointment_date, s.slot_start_time AS s, s.slot_end_time AS e FROM appointments a LEFT JOIN doctor_slots s ON s.slot_id = a.slot_id WHERE a.appointment_id = $1 AND a.hospital_id = $2", [Number(req.params.id), h(req)])).rows[0];
    if (!a) return await stop("Appointment not found.", 404);
    if (chair) {
      if (!(await c.query("SELECT 1 FROM dental_chairs WHERE chair_id = $1 AND hospital_id = $2 AND is_active", [chair, h(req)])).rowCount) return await stop("Chair not found.", 404);
      const busy = await c.query("SELECT TO_CHAR(s.slot_start_time, 'HH24:MI') AS t FROM appointments o JOIN doctor_slots s ON s.slot_id = o.slot_id WHERE o.hospital_id = $1 AND o.chair_id = $2 AND o.appointment_date = $3 AND o.appointment_id <> $4 AND o.status NOT IN ('cancelled', 'rescheduled') AND s.slot_start_time < $6 AND s.slot_end_time > $5 LIMIT 1", [h(req), chair, a.appointment_date, a.appointment_id, a.s, a.e]);
      if (busy.rowCount) return await stop(`That chair is taken at ${busy.rows[0].t}.`, 409);
    }
    await c.query("UPDATE appointments SET chair_id = $2, updated_at = CURRENT_TIMESTAMP WHERE appointment_id = $1", [a.appointment_id, chair]);
    await c.query("COMMIT");
    res.json({ success: true });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}));
export default router;
