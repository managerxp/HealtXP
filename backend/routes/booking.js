// Online booking. Public part: a clinic's page (doctors, fees, open times), only when the clinic has switched it on.
// Patient part: book, cancel, move, bills and family, for the signed-in patient only (the id comes from the token).
import express from "express";
import crypto from "node:crypto";
import pool from "../config/database.js";
import { tenant } from "../config/tenant.js";
import { bookedElsewhere } from "../services/doctorClash.js";
import { notifyAppointment } from "../services/appointmentNotify.js";
import { addFamilyProfile } from "../controllers/patientController.js";
import { doctorBoard, photoKey, photoFile } from "../services/doctorBoard.js";
import { payMethods, canPayOnline } from "../utils/clinicPayments.js";

const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const no = (res, message, code = 400) => res.status(code).json({ success: false, message });
const MAX_UPCOMING = 3; // stops one phone from filling a doctor's day
const DAYS = 30;

// ponytail: in-memory limit per address, 60 a minute; use a shared store if the server ever runs more than one copy
const hits = new Map();
const limited = (req, res, next) => {
  const now = Date.now(), recent = (hits.get(req.ip) ?? []).filter((t) => now - t < 60000);
  recent.push(now); hits.set(req.ip, recent);
  if (hits.size > 5000) hits.clear();
  return recent.length > 60 ? no(res, "Too many tries. Please wait a minute.", 429) : next();
};

const clinic = async (id) => (await pool.query(
  "SELECT hospital_id, hospital_name, address, contact_number, facility_type, registration_fee::float AS first_visit_fee FROM hospital_info WHERE hospital_id = $1 AND online_booking IS TRUE AND is_active IS NOT FALSE", [Number(id) || 0])).rows[0];

// a day on the clinic's holiday list takes no online bookings, unless the list says staff still cover it
const NOT_HOLIDAY = "NOT EXISTS (SELECT 1 FROM holidays hl WHERE hl.hospital_id = m.hospital_id AND hl.holiday_date = s.slot_date AND hl.is_mandatory_coverage IS NOT TRUE)";
// open = not taken, still to come, within the next month, and in this hospital's own shifts
const OPEN = `s.slot_date BETWEEN CURRENT_DATE AND CURRENT_DATE + ${DAYS} AND (s.slot_date + s.slot_start_time) > LOCALTIMESTAMP
  AND (s.status = 'Available' OR (s.status = 'Reserved' AND s.reserved_until < NOW()))`;
const openSlots = async (hospitalId, doctorId) => (await pool.query(
  `SELECT s.slot_id, TO_CHAR(s.slot_date, 'YYYY-MM-DD') AS date, TO_CHAR(s.slot_start_time, 'HH24:MI') AS time
     FROM doctor_slots s JOIN doctor_shift_master m ON m.shift_id = s.shift_id AND m.is_active IS NOT FALSE
    WHERE m.hospital_id = $1 AND s.employee_id = $2 AND ${OPEN} AND ${NOT_HOLIDAY} ORDER BY s.slot_date, s.slot_start_time LIMIT 400`, [hospitalId, Number(doctorId) || 0])).rows;

export const publicClinic = express.Router();
// before the rate limit: a list of doctors loads many photos at once, and each link is signed
publicClinic.get("/photo/:id", safe(async (req, res) => {
  const id = Number(req.params.id) || 0;
  if (req.query.k !== photoKey(id)) return res.sendStatus(404);
  const e = (await tenant.exit(() => pool.query("SELECT photo_url FROM employees WHERE employee_id = $1 AND is_active IS NOT FALSE AND role ILIKE '%doctor%'", [id]))).rows[0];
  const file = photoFile(e?.photo_url);
  if (!file) return res.sendStatus(404);
  res.set("Cross-Origin-Resource-Policy", "cross-origin").sendFile(file, (error) => { if (error && !res.headersSent) res.sendStatus(404); });
}));
publicClinic.use(limited);
publicClinic.get("/:id", safe(async (req, res) => {
  const h = await clinic(req.params.id);
  if (!h) return no(res, "Online booking is not available for this clinic.", 404);
  res.json({ success: true, data: { ...h, doctors: await doctorBoard(h.hospital_id) } });
}));
publicClinic.get("/:id/slots", safe(async (req, res) => {
  const h = await clinic(req.params.id);
  if (!h) return no(res, "Online booking is not available for this clinic.", 404);
  res.json({ success: true, data: await openSlots(h.hospital_id, req.query.doctor) });
}));

export const portalBooking = express.Router();
portalBooking.use((req, res, next) => (req.user?.role === "patient" && req.user.hospital_id ? next() : no(res, "Sign in as a patient", 403)));
const me = (req) => Number(req.user.patientId ?? req.user.id);
const hid = (req) => Number(req.user.hospital_id);

portalBooking.get("/booking", safe(async (req, res) => {
  const h = await clinic(hid(req));
  // a signed-in patient sees who works here and when, whether or not the clinic takes online bookings
  res.json({ success: true, data: { enabled: !!h, phone: h?.contact_number, doctors: await doctorBoard(hid(req)) } });
}));
portalBooking.get("/slots", safe(async (req, res) => res.json({ success: true, data: (await clinic(hid(req))) ? await openSlots(hid(req), req.query.doctor) : [] })));

// the reception desk's view of the same list
export const staffDoctorBoard = express.Router();
staffDoctorBoard.get("/", safe(async (req, res) => (req.user?.role === "patient" || !req.user?.hospital_id
  ? no(res, "Staff only", 403) : res.json({ success: true, data: await doctorBoard(Number(req.user.hospital_id)) }))));

// Takes an open slot inside the caller's transaction and returns what an appointment needs, or a message.
async function takeSlot(c, hospitalId, patientId, slotId, exceptAppointment = 0) {
  const want = (await c.query(`SELECT s.employee_id, TO_CHAR(s.slot_date, 'YYYY-MM-DD') AS d, s.slot_start_time AS s, s.slot_end_time AS e
      FROM doctor_slots s JOIN doctor_shift_master m ON m.shift_id = s.shift_id WHERE s.slot_id = $1 AND m.hospital_id = $2 AND m.is_active IS NOT FALSE AND ${NOT_HOLIDAY}`, [Number(slotId) || 0, hospitalId])).rows[0];
  if (!want) return { error: "That time is not available." };
  if (await tenant.exit(() => bookedElsewhere(pool, { empId: want.employee_id, hospitalId, date: want.d, start: want.s, end: want.e }))) return { error: "That time is not available." };
  const same = await c.query("SELECT 1 FROM appointments WHERE patient_id = $1 AND emp_id = $2 AND appointment_date = $3 AND status <> 'cancelled' AND appointment_id <> $4", [patientId, want.employee_id, want.d, exceptAppointment]);
  if (same.rowCount) return { error: "You already have a booking with this doctor on that day." };
  const got = await c.query(`UPDATE doctor_slots s SET status = 'Booked', reserved_until = NULL, reserved_by = NULL WHERE s.slot_id = $1 AND ${OPEN} RETURNING s.slot_no`, [Number(slotId)]);
  if (!got.rowCount) return { error: "That time was just taken. Please choose another." };
  await c.query("SELECT pg_advisory_xact_lock(7312, $1)", [hospitalId]); // token numbers are handed out one at a time
  const next = async (col, where, args) => (await c.query(`SELECT COALESCE(MAX(${col}), 0) + 1 AS n FROM appointments WHERE ${where}`, args)).rows[0].n;
  return { doctor: want.employee_id, date: want.d,
    doctorNo: got.rows[0].slot_no || await next("doctor_queue_no", "hospital_id = $1 AND emp_id = $2 AND appointment_date = $3", [hospitalId, want.employee_id, want.d]),
    overallNo: await next("overall_queue_no", "hospital_id = $1 AND appointment_date = $2", [hospitalId, want.d]) };
}

async function inTransaction(res, work) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const out = await work(c);
    if (out.error) { await c.query("ROLLBACK"); return no(res, out.error, out.code || 409); }
    await c.query("COMMIT");
    if (out.notify) notifyAppointment(...out.notify); // after the booking is saved; not awaited
    return res.status(out.status || 200).json({ success: true, data: out.data });
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}

// the patient's own appointment that can still be changed
const mine = async (c, req) => (await c.query(
  "SELECT * FROM appointments WHERE appointment_id = $1 AND patient_id = $2 AND hospital_id = $3 AND status IN ('scheduled', 'confirmed') AND appointment_date >= CURRENT_DATE FOR UPDATE",
  [Number(req.params.id) || 0, me(req), hid(req)])).rows[0];

portalBooking.post("/bookings", safe(async (req, res) => {
  if (!(await clinic(hid(req)))) return no(res, "Online booking is switched off. Please call the clinic.", 403);
  await inTransaction(res, async (c) => {
    await c.query("SELECT pg_advisory_xact_lock(7313, $1)", [me(req)]);
    const n = Number((await c.query("SELECT COUNT(*) AS n FROM appointments WHERE patient_id = $1 AND status IN ('scheduled', 'confirmed') AND appointment_date >= CURRENT_DATE", [me(req)])).rows[0].n);
    if (n >= MAX_UPCOMING) return { error: `You already have ${MAX_UPCOMING} upcoming bookings. Cancel one, or call the clinic.` };
    const slot = await takeSlot(c, hid(req), me(req), req.body.slot_id);
    if (slot.error) return slot;
    const { appointment_id: id } = (await c.query(`INSERT INTO appointments (emp_id, patient_id, slot_id, notes, hospital_id, appointment_date, overall_queue_no, doctor_queue_no)
      VALUES ($1, $2, $3, 'Booked online', $4, $5, $6, $7) RETURNING appointment_id`, [slot.doctor, me(req), Number(req.body.slot_id), hid(req), slot.date, slot.overallNo, slot.doctorNo])).rows[0];
    const number = `APT-${slot.date.replace(/-/g, "")}-${String(id).padStart(5, "0")}`;
    await c.query("UPDATE appointments SET booking_number = $1 WHERE appointment_id = $2", [number, id]);
    return { status: 201, data: { appointment_id: id, booking_number: number, date: slot.date, token: slot.doctorNo }, notify: ["confirmed", id] };
  });
}));

portalBooking.post("/bookings/:id/cancel", safe(async (req, res) => inTransaction(res, async (c) => {
  const a = await mine(c, req);
  if (!a) return { error: "This booking cannot be changed.", code: 404 };
  await c.query("UPDATE appointments SET status = 'cancelled', remarks = CONCAT_WS(E'\\n', remarks, 'Cancelled by the patient online'), updated_at = CURRENT_TIMESTAMP WHERE appointment_id = $1", [a.appointment_id]);
  await c.query("UPDATE doctor_slots SET status = 'Available' WHERE slot_id = $1", [a.slot_id]);
  return { data: { appointment_id: a.appointment_id }, notify: ["cancelled", a.appointment_id] };
})));

portalBooking.post("/bookings/:id/reschedule", safe(async (req, res) => inTransaction(res, async (c) => {
  const a = await mine(c, req);
  if (!a) return { error: "This booking cannot be changed.", code: 404 };
  const slot = await takeSlot(c, hid(req), me(req), req.body.slot_id, a.appointment_id);
  if (slot.error) return slot;
  if (slot.doctor !== a.emp_id) return { error: "Choose a time with the same doctor." };
  await c.query("UPDATE doctor_slots SET status = 'Available' WHERE slot_id = $1", [a.slot_id]);
  await c.query("UPDATE appointments SET slot_id = $2, appointment_date = $3, overall_queue_no = $4, doctor_queue_no = $5, updated_at = CURRENT_TIMESTAMP WHERE appointment_id = $1",
    [a.appointment_id, Number(req.body.slot_id), slot.date, slot.overallNo, slot.doctorNo]);
  return { data: { appointment_id: a.appointment_id, date: slot.date }, notify: ["confirmed", a.appointment_id] };
})));

// pay the fee for one's own booking now: the same payment page the billing desk's links open
portalBooking.post("/bookings/:id/pay", safe(async (req, res) => inTransaction(res, async (c) => {
  const a = await mine(c, req); // locks the booking, so two taps give one link
  if (!a) return { error: "This booking cannot be paid for.", code: 404 };
  if (!canPayOnline(await payMethods(hid(req)))) return { error: "Online payment is not available. Please pay at the clinic." };
  const open = (await c.query("SELECT token, status FROM online_payments WHERE appointment_id = $1 AND hospital_id = $2 AND (status NOT IN ('created', 'ordered', 'claimed') OR created_at > NOW() - INTERVAL '7 days') ORDER BY online_payment_id DESC LIMIT 1", [a.appointment_id, hid(req)])).rows[0];
  if (open && !["created", "ordered", "claimed"].includes(open.status)) return { error: "This booking is already paid." };
  if (open) return { data: { token: open.token } };
  const fee = (await c.query("SELECT price::float AS fee FROM consultation_master WHERE emp_id = $1 AND hospital_id = $2 AND is_active IS NOT FALSE ORDER BY consultation_id DESC LIMIT 1", [a.emp_id, hid(req)])).rows[0]?.fee;
  if (!(fee > 0)) return { error: "No fee is set for this doctor. Please pay at the clinic." };
  const token = crypto.randomBytes(18).toString("base64url");
  await c.query("INSERT INTO online_payments (hospital_id, appointment_id, token, amount, status) VALUES ($1, $2, $3, $4, 'created')", [hid(req), a.appointment_id, token, fee]);
  return { data: { token } };
})));

portalBooking.get("/bills", safe(async (req, res) => {
  const { rows } = await pool.query(`SELECT i.id, i.invoice_number, i.invoice_date, COALESCE(i.final_amount, i.total_amount)::float AS amount, i.is_paid,
      (SELECT STRING_AGG(service_name, ', ') FROM billing_invoice_items WHERE invoice_id = i.id) AS items,
      (SELECT COALESCE(SUM(amount), 0)::float FROM billing_payments WHERE invoice_id = i.id) AS paid,
      (SELECT STRING_AGG(DISTINCT payment_mode, ', ') FROM billing_payments WHERE invoice_id = i.id AND amount > 0) AS modes,
      EXISTS (SELECT 1 FROM billing_payments WHERE invoice_id = i.id AND payment_mode = 'refund') AS refunded
    FROM billing_invoice i WHERE i.patient_id = $1 AND i.hospital_id = $2 ORDER BY i.invoice_date DESC LIMIT 100`, [me(req), hid(req)]);
  res.json({ success: true, data: rows });
}));

// add a child, parent or partner under the signed-in number: the existing staff logic, with only these fields taken from the patient
portalBooking.post("/family", safe(async (req, res) => {
  const b = req.body || {};
  if (!["child", "spouse", "parent", "sibling", "other"].includes(b.relationship)) return no(res, "Choose who this person is to you.");
  req.body = { first_name: String(b.first_name || "").trim().slice(0, 80), last_name: String(b.last_name || "").trim().slice(0, 80), date_of_birth: b.date_of_birth || null,
    gender: ["Male", "Female", "Other"].includes(b.gender) ? b.gender : null, relationship: b.relationship, hospital_id: hid(req), parent_patient_id: me(req) };
  req.params = {};
  return addFamilyProfile(req, res);
}));
