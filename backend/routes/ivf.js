// IVF: cycles, stimulation monitoring, retrieval, embryos, cryobank, two-person witness log, transfer and outcome.
import express from "express";
import pool from "../config/database.js";
import { CYCLE_TYPES, validateCycle, validateMonitor, monitorHints, validateRetrieval, validateEmbryo, validateLocation, checkWitness, validateTransfer, validateOutcome, canMove } from "../utils/ivf.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("IVF:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|embryolog|ivf|nurse|consultant|ophthal|gyn)/.test(r)) ? next() : bad(res, "Only IVF clinical staff can open this.", 403)));
const id = (req) => Number(req.params.id);

const cycleOf = async (req) => (await pool.query("SELECT * FROM ivf_cycles WHERE cycle_id = $1 AND hospital_id = $2", [id(req), req.user.hospital_id])).rows[0];
const witnessOk = async (req, res) => {
  const w = checkWitness(req.user.id, req.body?.witness_id); if (w.error) { bad(res, w.error); return null; }
  const e = (await pool.query("SELECT employee_id, TRIM(CONCAT_WS(' ', first_name, last_name)) AS name FROM employees WHERE employee_id = $1 AND hospital_id = $2 AND is_active IS NOT FALSE", [w.value, req.user.hospital_id])).rows[0];
  if (!e) { bad(res, "Witness not found in this clinic.", 404); return null; }
  return e;
};
const log = (req, cycle, embryo, action, w, details = null) => pool.query("INSERT INTO ivf_log (hospital_id, cycle_id, embryo_id, action, by_user, by_name, witness_id, witness_name, details) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)",
  [req.user.hospital_id, cycle, embryo, action, req.user.id ?? null, req.user.name ?? null, w?.employee_id ?? null, w?.name ?? null, details ? JSON.stringify(details) : null]);

router.get("/options", (req, res) => res.json({ success: true, cycleTypes: CYCLE_TYPES }));
router.get("/witnesses", wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT employee_id, TRIM(CONCAT_WS(' ', first_name, last_name)) AS name FROM employees WHERE hospital_id = $1 AND is_active IS NOT FALSE AND employee_id <> $2 ORDER BY first_name", [req.user.hospital_id, req.user.id ?? 0])).rows })));

router.get("/patient/:id/cycles", wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT cycle_id, cycle_type, status, started_on::text AS started_on, partner_name, protocol FROM ivf_cycles WHERE hospital_id = $1 AND patient_id = $2 ORDER BY cycle_id DESC", [req.user.hospital_id, id(req)])).rows })));
router.post("/patient/:id/cycles", wrap(async (req, res) => {
  const v = validateCycle(req.body); if (v.error) return bad(res, v.error);
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1", [id(req)])).rowCount) return bad(res, "Patient not found.", 404);
  const x = v.value, r = await pool.query("INSERT INTO ivf_cycles (hospital_id, patient_id, cycle_type, started_on, partner_name, protocol, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING cycle_id", [req.user.hospital_id, id(req), x.cycle_type, x.started_on, x.partner_name, x.protocol, req.user.id ?? null]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
router.get("/cycles/:id", wrap(async (req, res) => {
  const c = await cycleOf(req); if (!c) return bad(res, "Cycle not found.", 404);
  const q = (t) => pool.query(t, [c.cycle_id]);
  const events = (await q("SELECT event_id, kind, details, recorded_at FROM ivf_events WHERE cycle_id = $1 ORDER BY event_id")).rows.map((e) => ({ ...e, hints: e.kind === "monitor" ? monitorHints(e.details) : undefined }));
  const embryos = (await q("SELECT * FROM ivf_embryos WHERE (cycle_id = $1 OR transferred_cycle_id = $1) ORDER BY embryo_id")).rows;
  const log2 = (await q("SELECT action, embryo_id, by_name, witness_name, details, at FROM ivf_log WHERE cycle_id = $1 ORDER BY log_id")).rows;
  const patient = (await pool.query("SELECT TRIM(CONCAT_WS(' ', first_name, last_name)) AS name, umr_no FROM patients WHERE patient_id = $1", [c.patient_id])).rows[0];
  // embryos of this patient frozen in earlier cycles, available for a frozen transfer
  const banked = (await pool.query("SELECT embryo_id, label, day, grade, tank, canister, straw, position, cycle_id FROM ivf_embryos WHERE hospital_id = $1 AND patient_id = $2 AND status = 'frozen' AND cycle_id <> $3", [req.user.hospital_id, c.patient_id, c.cycle_id])).rows;
  res.json({ success: true, data: { cycle: { ...c, started_on: String(c.started_on).slice(0, 10), ...patient }, events, embryos, banked, log: log2 } });
}));
router.put("/cycles/:id/status", wrap(async (req, res) => {
  if (!["completed", "cancelled"].includes(req.body?.status)) return bad(res, "Choose completed or cancelled.");
  const r = await pool.query("UPDATE ivf_cycles SET status = $3, updated_at = NOW() WHERE cycle_id = $1 AND hospital_id = $2 AND status = 'active' RETURNING cycle_id", [id(req), req.user.hospital_id, req.body.status]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Cycle not found or already closed.", 404);
}));

// events: monitoring visits, retrieval, outcome
async function addEvent(req, res, kind, v) {
  const c = await cycleOf(req); if (!c) return bad(res, "Cycle not found.", 404);
  if (c.status !== "active") return bad(res, "This cycle is closed.", 409);
  await pool.query("INSERT INTO ivf_events (hospital_id, cycle_id, kind, details, recorded_by) VALUES ($1,$2,$3,$4,$5)", [req.user.hospital_id, c.cycle_id, kind, JSON.stringify(v.value), req.user.id ?? null]);
  res.status(201).json({ success: true, hints: kind === "monitor" ? monitorHints(v.value) : undefined });
}
router.post("/cycles/:id/monitor", wrap(async (req, res) => { const v = validateMonitor(req.body); v.error ? bad(res, v.error) : addEvent(req, res, "monitor", v); }));
router.post("/cycles/:id/retrieval", wrap(async (req, res) => { const v = validateRetrieval(req.body); v.error ? bad(res, v.error) : addEvent(req, res, "retrieval", v); }));
router.post("/cycles/:id/outcome", wrap(async (req, res) => { const v = validateOutcome(req.body); v.error ? bad(res, v.error) : addEvent(req, res, "outcome", v); }));

// embryos
router.post("/cycles/:id/embryos", wrap(async (req, res) => {
  const v = validateEmbryo(req.body); if (v.error) return bad(res, v.error);
  const c = await cycleOf(req); if (!c) return bad(res, "Cycle not found.", 404);
  if (c.status !== "active") return bad(res, "This cycle is closed.", 409);
  if ((await pool.query("SELECT 1 FROM ivf_embryos WHERE cycle_id = $1 AND lower(label) = lower($2)", [c.cycle_id, v.value.label])).rowCount) return bad(res, "This label is already used in the cycle.", 409);
  const x = v.value, r = await pool.query("INSERT INTO ivf_embryos (hospital_id, cycle_id, patient_id, label, day, grade) VALUES ($1,$2,$3,$4,$5,$6) RETURNING embryo_id", [req.user.hospital_id, c.cycle_id, c.patient_id, x.label, x.day, x.grade]);
  await log(req, c.cycle_id, r.rows[0].embryo_id, "created", null, { label: x.label, day: x.day, grade: x.grade });
  res.status(201).json({ success: true, data: r.rows[0] });
}));
const embryo = async (req) => (await pool.query("SELECT * FROM ivf_embryos WHERE embryo_id = $1 AND hospital_id = $2", [id(req), req.user.hospital_id])).rows[0];
// move one embryo with a witness; the WHERE on status makes a double click harmless
async function move(req, res, to, extra, setSql, setVals) {
  const e = await embryo(req); if (!e) return bad(res, "Embryo not found.", 404);
  if (!canMove(e.status, to)) return bad(res, `An embryo that is ${e.status} cannot become ${to}.`, 409);
  const w = await witnessOk(req, res); if (!w) return;
  try {
    const r = await pool.query(`UPDATE ivf_embryos SET status = $2::text, ${setSql}, updated_at = NOW() WHERE embryo_id = $1 AND status = $${setVals.length + 3} RETURNING embryo_id`, [e.embryo_id, to, ...setVals, e.status]);
    if (!r.rowCount) return bad(res, "This embryo was just changed by someone else.", 409);
  } catch (x) { if (x.code === "23505") return bad(res, "That tank position already holds another embryo.", 409); throw x; }
  await log(req, e.cycle_id, e.embryo_id, to, w, extra);
  res.json({ success: true });
}
router.put("/embryos/:id/freeze", wrap(async (req, res) => {
  const l = validateLocation(req.body); if (l.error) return bad(res, l.error);
  const { tank, canister, straw, position } = l.value;
  await move(req, res, "frozen", l.value, "tank = $3, canister = $4, straw = $5, position = $6, frozen_on = CURRENT_DATE", [tank, canister, straw, position]);
}));
router.put("/embryos/:id/thaw", wrap(async (req, res) => move(req, res, "thawed", null, "thawed_on = CURRENT_DATE, tank = NULL, canister = NULL, straw = NULL, position = NULL", [])));
router.put("/embryos/:id/discard", wrap(async (req, res) => {
  const reason = String(req.body?.reason ?? "").trim().slice(0, 200); if (reason.length < 3) return bad(res, "Give the reason for discarding.");
  await move(req, res, "discarded", { reason }, "tank = NULL, canister = NULL, straw = NULL, position = NULL", []);
}));
router.post("/cycles/:id/transfer", wrap(async (req, res) => {
  const v = validateTransfer(req.body); if (v.error) return bad(res, v.error);
  const c = await cycleOf(req); if (!c) return bad(res, "Cycle not found.", 404);
  if (c.status !== "active") return bad(res, "This cycle is closed.", 409);
  const found = (await pool.query("SELECT * FROM ivf_embryos WHERE embryo_id = ANY($1) AND hospital_id = $2 AND patient_id = $3", [v.value.ids, req.user.hospital_id, c.patient_id])).rows;
  if (found.length !== v.value.ids.length) return bad(res, "An embryo was not found for this patient.", 404);
  const stuck = found.find((e) => !canMove(e.status, "transferred"));
  if (stuck) return bad(res, `${stuck.label} is ${stuck.status}. ${stuck.status === "frozen" ? "Thaw it first." : "It cannot be transferred."}`, 409);
  const w = await witnessOk(req, res); if (!w) return;
  const r = await pool.query("UPDATE ivf_embryos SET status = 'transferred', transferred_cycle_id = $2, transferred_on = CURRENT_DATE, updated_at = NOW() WHERE embryo_id = ANY($1) AND status IN ('culture','thawed') RETURNING embryo_id, label", [v.value.ids, c.cycle_id]);
  if (r.rowCount !== v.value.ids.length) return bad(res, "An embryo was just changed by someone else. Please check and try again.", 409);
  for (const e of r.rows) await log(req, c.cycle_id, e.embryo_id, "transferred", w, { label: e.label });
  await pool.query("INSERT INTO ivf_events (hospital_id, cycle_id, kind, details, recorded_by) VALUES ($1,$2,'transfer',$3,$4)", [req.user.hospital_id, c.cycle_id, JSON.stringify({ embryos: r.rows.map((e) => e.label), note: v.value.note }), req.user.id ?? null]);
  res.json({ success: true });
}));

router.get("/cryobank", wrap(async (req, res) => res.json({ success: true, data: (await pool.query(`SELECT e.embryo_id, e.label, e.day, e.grade, e.tank, e.canister, e.straw, e.position, e.frozen_on::text AS frozen_on, e.cycle_id, TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient, p.umr_no
  FROM ivf_embryos e JOIN patients p ON p.patient_id = e.patient_id WHERE e.hospital_id = $1 AND e.status = 'frozen' ORDER BY e.tank, e.canister, e.straw, e.position`, [req.user.hospital_id])).rows })));
export default router;
