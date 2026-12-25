// Operation theatre: theatre diary (no double booking), team, consent, pre-op and WHO checklists, anaesthesia record,
// operation note, implant log and counts. A signed operation note is locked.
import express from "express";
import pool from "../config/database.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const bad = (res, message, status = 400) => res.status(status).json({ message });
const name = (a) => `TRIM(CONCAT_WS(' ', ${a}.first_name, ${a}.last_name))`;

const CASE = `
  SELECT c.*, ${name("p")} AS patient_name, p.age, p.gender, p.umr_no, t.name AS theatre_name,
         ${name("s")} AS surgeon_name, ${name("an")} AS anaesthetist_name, ${name("sn")} AS scrub_nurse_name, ${name("a1")} AS assistant_name,
         ${name("sg")} AS signed_by_name
    FROM ot_cases c
    JOIN patients p ON p.patient_id = c.patient_id
    LEFT JOIN ot_theatres t ON t.theatre_id = c.theatre_id
    LEFT JOIN employees s ON s.employee_id = c.surgeon_id
    LEFT JOIN employees an ON an.employee_id = c.anaesthetist_id
    LEFT JOIN employees sn ON sn.employee_id = c.scrub_nurse_id
    LEFT JOIN employees a1 ON a1.employee_id = c.assistant_id
    LEFT JOIN employees sg ON sg.employee_id = c.signed_by`;

// what the surgeon may change on an open case
const EDITABLE = ["theatre_id", "scheduled_start", "scheduled_end", "procedure_name", "diagnosis", "site_side", "priority", "surgeon_id", "assistant_id",
  "anaesthetist_id", "scrub_nurse_id", "consent_surgery", "consent_anaesthesia", "consent_note", "preop", "anaesthesia_type", "anaesthesia_notes",
  "findings", "procedure_done", "blood_loss_ml", "complications", "postop_instructions", "swab_count_ok", "instrument_count_ok"];
const JSONS = new Set(["preop"]);

export async function clash(c, id) {
  if (!c.scheduled_start || !c.scheduled_end || new Date(c.scheduled_end) <= new Date(c.scheduled_start)) return "End time must be after the start time";
  const { rows } = await pool.query(
    `SELECT (theatre_id = $3) AS theatre, (surgeon_id = $4) AS surgeon FROM ot_cases
      WHERE status <> 'Cancelled' AND case_id <> $6 AND tstzrange(scheduled_start, scheduled_end) && tstzrange($1::timestamptz, $2::timestamptz)
        AND (theatre_id = $3 OR surgeon_id = $4 OR anaesthetist_id = $5) LIMIT 1`,
    [c.scheduled_start, c.scheduled_end, c.theatre_id, c.surgeon_id ?? null, c.anaesthetist_id ?? null, id ?? 0]);
  const r = rows[0];
  if (!r) return null;
  return r.theatre ? "This theatre is already booked at that time" : r.surgeon ? "This surgeon is already booked at that time" : "This anaesthetist is already booked at that time";
}

router.get("/theatres", safe(async (req, res) => res.json({ data: (await pool.query("SELECT theatre_id, name, status FROM ot_theatres ORDER BY name")).rows })));
router.post("/theatres", safe(async (req, res) => {
  const n = String(req.body.name ?? "").trim();
  if (!n) return bad(res, "Give the theatre a name");
  const { rows } = await pool.query("INSERT INTO ot_theatres (hospital_id, name) VALUES ($1, $2) RETURNING theatre_id, name, status", [req.user.hospital_id, n]);
  res.status(201).json({ data: rows[0] });
}));

router.get("/staff", safe(async (req, res) => res.json({ data: (await pool.query(
  `SELECT employee_id, ${name("employees")} AS name, designation FROM employees ORDER BY first_name LIMIT 500`)).rows })));
router.get("/patients", safe(async (req, res) => {
  const q = `%${String(req.query.q ?? "").trim()}%`;
  res.json({ data: (await pool.query(
    `SELECT patient_id, ${name("patients")} AS name, umr_no, age, gender FROM patients
      WHERE CONCAT_WS(' ', first_name, last_name) ILIKE $1 OR umr_no ILIKE $1 ORDER BY first_name LIMIT 10`, [q])).rows });
}));

router.get("/cases", safe(async (req, res) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : null;
  const { rows } = await pool.query(`${CASE} WHERE ($1::date IS NULL OR c.scheduled_start::date = $1::date) ORDER BY c.scheduled_start LIMIT 300`, [day]);
  res.json({ data: rows });
}));

router.get("/cases/:id", safe(async (req, res) => {
  const { rows } = await pool.query(`${CASE} WHERE c.case_id = $1`, [req.params.id]);
  if (!rows[0]) return bad(res, "Case not found", 404);
  const implants = (await pool.query("SELECT * FROM ot_implants WHERE case_id = $1 ORDER BY implant_id", [req.params.id])).rows;
  res.json({ data: { ...rows[0], implants } });
}));

router.post("/cases", safe(async (req, res) => {
  const b = req.body;
  if (!b.patient_id || !b.theatre_id || !b.surgeon_id || !String(b.procedure_name ?? "").trim()) return bad(res, "Choose the patient, theatre, surgeon and write the operation");
  const problem = await clash(b);
  if (problem) return bad(res, problem, problem.startsWith("End") ? 400 : 409);
  const { rows } = await pool.query(
    `INSERT INTO ot_cases (hospital_id, patient_id, theatre_id, procedure_name, diagnosis, site_side, priority, scheduled_start, scheduled_end, surgeon_id, assistant_id, anaesthetist_id, scrub_nurse_id, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7,'Elective'),$8,$9,$10,$11,$12,$13,$14) RETURNING case_id`,
    [req.user.hospital_id, b.patient_id, b.theatre_id, b.procedure_name.trim(), b.diagnosis ?? null, b.site_side ?? null, b.priority ?? null, b.scheduled_start, b.scheduled_end,
      b.surgeon_id, b.assistant_id || null, b.anaesthetist_id || null, b.scrub_nurse_id || null, req.user.id]);
  res.status(201).json({ data: rows[0] });
}));

const openCase = async (id) => (await pool.query("SELECT * FROM ot_cases WHERE case_id = $1", [id])).rows[0];
const locked = (res, c) => !c ? bad(res, "Case not found", 404) : ["Completed", "Cancelled"].includes(c.status) ? bad(res, `This case is ${c.status.toLowerCase()} and can no longer be changed`, 409) : null;

router.put("/cases/:id", safe(async (req, res) => {
  const c = await openCase(req.params.id);
  if (locked(res, c)) return;
  const sets = [], values = [];
  for (const k of EDITABLE) if (k in req.body) { values.push(JSONS.has(k) ? JSON.stringify(req.body[k]) : req.body[k] === "" ? null : req.body[k]); sets.push(`${k} = $${values.length}`); }
  if (!sets.length) return bad(res, "Nothing to save");
  const merged = { ...c, ...Object.fromEntries(EDITABLE.filter((k) => k in req.body).map((k) => [k, req.body[k] === "" ? null : req.body[k]])) };
  const problem = await clash(merged, c.case_id);
  if (problem) return bad(res, problem, problem.startsWith("End") ? 400 : 409);
  values.push(req.params.id);
  await pool.query(`UPDATE ot_cases SET ${sets.join(", ")}, updated_at = NOW() WHERE case_id = $${values.length}`, values);
  res.json({ message: "Saved" });
}));

// WHO surgical safety checklist: sign in (before anaesthesia), time out (before the cut), sign out (before the patient leaves)
router.post("/cases/:id/who/:step", safe(async (req, res) => {
  const c = await openCase(req.params.id);
  if (locked(res, c)) return;
  if (!["sign_in", "time_out", "sign_out"].includes(req.params.step)) return bad(res, "Unknown step");
  await pool.query("UPDATE ot_cases SET who = COALESCE(who, '{}'::jsonb) || jsonb_build_object($2::text, jsonb_build_object('at', NOW(), 'by', $3::int)) WHERE case_id = $1",
    [req.params.id, req.params.step, req.user.id]);
  res.json({ message: "Recorded" });
}));

router.post("/cases/:id/start", safe(async (req, res) => {
  const c = await openCase(req.params.id);
  if (locked(res, c)) return;
  if (c.status !== "Scheduled") return bad(res, "This case has already started", 409);
  if (!c.consent_surgery) return bad(res, "Surgical consent must be taken before the case starts", 409);
  if (c.anaesthesia_type && c.anaesthesia_type !== "None" && !c.consent_anaesthesia) return bad(res, "Anaesthesia consent must be taken before the case starts", 409);
  if (!c.who?.sign_in) return bad(res, "Do the WHO sign in check before the case starts", 409);
  await pool.query("UPDATE ot_cases SET status = 'In theatre', started_at = NOW(), updated_at = NOW() WHERE case_id = $1", [req.params.id]);
  res.json({ message: "Case started" });
}));

// Signing locks the note. ponytail: no addendum flow; add one if hospitals need to amend signed notes.
router.post("/cases/:id/complete", safe(async (req, res) => {
  const c = await openCase(req.params.id);
  if (locked(res, c)) return;
  if (c.status !== "In theatre") return bad(res, "Start the case before finishing it", 409);
  if (!c.who?.time_out || !c.who?.sign_out) return bad(res, "Do the WHO time out and sign out checks first", 409);
  if (!String(c.procedure_done ?? "").trim()) return bad(res, "Write what was done in the operation note", 409);
  if (c.swab_count_ok == null || c.instrument_count_ok == null) return bad(res, "Record the swab and instrument counts (correct or not)", 409);
  await pool.query("UPDATE ot_cases SET status = 'Completed', ended_at = NOW(), signed_by = $2, signed_at = NOW(), updated_at = NOW() WHERE case_id = $1", [req.params.id, req.user.id]);
  res.json({ message: "Operation note signed" });
}));

router.post("/cases/:id/cancel", safe(async (req, res) => {
  const c = await openCase(req.params.id);
  if (locked(res, c)) return;
  if (c.status !== "Scheduled") return bad(res, "Only a case that has not started can be cancelled", 409);
  await pool.query("UPDATE ot_cases SET status = 'Cancelled', consent_note = COALESCE($2, consent_note), updated_at = NOW() WHERE case_id = $1", [req.params.id, req.body.reason ? `Cancelled: ${req.body.reason}` : null]);
  res.json({ message: "Cancelled" });
}));

router.post("/cases/:id/implants", safe(async (req, res) => {
  const c = await openCase(req.params.id);
  if (locked(res, c)) return;
  const b = req.body;
  if (!String(b.name ?? "").trim() || !String(b.batch_no ?? b.serial_no ?? "").trim()) return bad(res, "Write the implant name and its batch or serial number");
  await pool.query("INSERT INTO ot_implants (hospital_id, case_id, name, manufacturer, size, batch_no, serial_no, quantity, expiry_date) VALUES ($1,$2,$3,$4,$5,$6,$7,COALESCE($8,1),$9)",
    [req.user.hospital_id, req.params.id, b.name.trim(), b.manufacturer || null, b.size || null, b.batch_no || null, b.serial_no || null, b.quantity || null, b.expiry_date || null]);
  res.status(201).json({ message: "Implant recorded" });
}));
router.delete("/implants/:id", safe(async (req, res) => {
  const { rowCount } = await pool.query("DELETE FROM ot_implants i USING ot_cases c WHERE i.implant_id = $1 AND c.case_id = i.case_id AND c.status NOT IN ('Completed', 'Cancelled')", [req.params.id]);
  res.status(rowCount ? 200 : 409).json({ message: rowCount ? "Removed" : "Not found, or the case is already signed" });
}));

export default router;
