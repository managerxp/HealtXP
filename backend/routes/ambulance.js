// Ambulance desk: the vehicles, which one is out, and a record of every trip.
// "Out" is worked out from the open trip, never stored; the database allows one open trip per vehicle.
import express from "express";
import pool from "../config/database.js";
import { postCounterReceipt, postPatientInvoiceVoucher } from "../services/accounting/accountingEngine.service.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("AMBULANCE:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const bad = (res, message, code = 400) => res.status(code).json({ success: false, message });
const has = (u, re) => String(u?.role).toLowerCase().split(",").some((r) => re.test(r.trim()));
// patient names and pickup addresses: only the people who run the desk
router.use((req, res, next) => (has(req.user, /admin|manager|reception|front|nurs|doctor|emergency|casualty|ambulance|driver/) ? next() : bad(res, "Only the front desk, nurses, doctors and ambulance staff can use this.", 403)));
const managerOnly = (req, res, next) => (has(req.user, /admin|manager/) ? next() : bad(res, "Only the admin can change the vehicle list.", 403));
const text = (v, max) => String(v ?? "").trim().slice(0, max);
const MODES = ["cash", "upi", "card"];
const OPEN = "t.completed_at IS NULL AND t.cancelled IS NOT TRUE";

router.get("/vehicles", wrap(async (req, res) => {
  const { rows } = await pool.query(`SELECT v.*, t.trip_id, t.patient_name, t.pickup, t.drop_to, t.started_at, t.picked_at, t.patient_phone, t.lat::float AS lat, t.lng::float AS lng,
      EXTRACT(EPOCH FROM (NOW() - t.located_at))::int / 60 AS located_minutes,
      EXTRACT(EPOCH FROM (NOW() - t.started_at))::int / 60 AS minutes_out
    FROM ambulance_vehicles v LEFT JOIN ambulance_trips t ON t.vehicle_id = v.vehicle_id AND ${OPEN}
    WHERE v.hospital_id = $1 ORDER BY v.is_active DESC, v.vehicle_no`, [req.user.hospital_id]);
  res.json({ success: true, data: rows });
}));

const vehicle = (b) => ({ no: text(b?.vehicle_no, 20).toUpperCase(), type: text(b?.vehicle_type, 30), driver: text(b?.driver_name, 100), phone: text(b?.driver_phone, 20) });
const saveVehicle = wrap(async (req, res) => {
  const v = vehicle(req.body);
  if (!v.no) return bad(res, "Type the vehicle number.");
  const values = [req.user.hospital_id, v.no, v.type, v.driver, v.phone];
  try {
    const r = req.params.id
      ? await pool.query("UPDATE ambulance_vehicles SET vehicle_no=$2, vehicle_type=$3, driver_name=$4, driver_phone=$5, is_active=$6 WHERE vehicle_id=$7 AND hospital_id=$1 RETURNING vehicle_id", [...values, req.body.is_active !== false, Number(req.params.id)])
      : await pool.query("INSERT INTO ambulance_vehicles (hospital_id, vehicle_no, vehicle_type, driver_name, driver_phone) VALUES ($1,$2,$3,$4,$5) RETURNING vehicle_id", values);
    if (!r.rowCount) return bad(res, "Vehicle not found.", 404);
    res.status(req.params.id ? 200 : 201).json({ success: true, vehicle_id: r.rows[0].vehicle_id });
  } catch (e) { if (e.code === "23505") return bad(res, "That vehicle number is already in the list.", 409); throw e; }
});
router.post("/vehicles", managerOnly, saveVehicle);
router.put("/vehicles/:id", managerOnly, saveVehicle);

router.post("/trips", wrap(async (req, res) => {
  const h = req.user.hospital_id, b = req.body || {};
  const v = (await pool.query("SELECT * FROM ambulance_vehicles WHERE vehicle_id=$1 AND hospital_id=$2 AND is_active", [Number(b.vehicle_id) || 0, h])).rows[0];
  if (!v) return bad(res, "Choose an ambulance.", 404);
  const pickup = text(b.pickup, 300), patient = text(b.patient_name, 150);
  if (!pickup) return bad(res, "Type the pickup place.");
  try {
    const r = await pool.query(`INSERT INTO ambulance_trips (hospital_id, vehicle_id, patient_name, patient_phone, pickup, drop_to, driver_name, notes, recorded_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING trip_id`, [h, v.vehicle_id, patient, text(b.patient_phone, 20), pickup, text(b.drop_to, 300), text(b.driver_name, 100) || v.driver_name, text(b.notes, 500), req.user.id]);
    res.status(201).json({ success: true, trip_id: r.rows[0].trip_id });
  } catch (e) { if (e.code === "23505") return bad(res, "That ambulance is already out on a trip.", 409); throw e; }
}));

// one change to one of this clinic's trips; `when` says which trips may still be changed
const change = (set, when, values = () => [], check = () => null) => wrap(async (req, res) => {
  const error = check(req.body || {});
  if (error) return bad(res, error);
  const r = await pool.query(`UPDATE ambulance_trips t SET ${set} WHERE t.trip_id=$1 AND t.hospital_id=$2 AND ${when}`, [Number(req.params.id) || 0, req.user.hospital_id, ...values(req.body || {})]);
  return r.rowCount ? res.json({ success: true }) : bad(res, "This trip cannot be changed any more.", 409);
});
router.post("/trips/:id/picked", change("picked_at = NOW()", `${OPEN} AND t.picked_at IS NULL`));
router.post("/trips/:id/cancel", change("cancelled = TRUE", OPEN));
// the driver's phone says where the ambulance is; only the latest point of an open trip is kept
const point = (b) => [Number(b.lat), Number(b.lng)];
router.post("/trips/:id/location", change("lat = $3, lng = $4, located_at = NOW()", OPEN, point,
  (b) => (b.lat != null && b.lng != null && Math.abs(Number(b.lat)) <= 90 && Math.abs(Number(b.lng)) <= 180 ? null : "No location received.")));

// registered patients matching a whole mobile number or UMR, to put a charge on their bill
router.get("/patients", wrap(async (req, res) => {
  const q = text(req.query.q, 30);
  if (q.length < 4) return res.json({ success: true, data: [] });
  const { rows } = await pool.query(`SELECT p.patient_id, p.umr_no, TRIM(CONCAT(p.first_name, ' ', p.last_name)) AS name FROM patients p
    LEFT JOIN communication c ON c.contact_id = p.contact_id WHERE p.hospital_id = $1 AND (c.phone_number = $2 OR UPPER(p.umr_no) = UPPER($2)) ORDER BY p.patient_id LIMIT 10`, [req.user.hospital_id, q]);
  res.json({ success: true, data: rows });
}));

// an unpaid bill for the billing counter to collect; accounts are posted the same way as any patient bill
const billTrip = async (client, req, trip, patient) => {
  const h = req.user.hospital_id;
  await client.query("SELECT pg_advisory_xact_lock(hashtext('ambulance-bill'), $1)", [h]);
  const service = (await client.query("SELECT service_id FROM service_item_mapping WHERE hospital_id=$1 AND service_name='Ambulance' LIMIT 1", [h])).rows[0]
    || (await client.query("INSERT INTO service_item_mapping (hospital_id, service_name, service_type, service_ref_id, price, currency) VALUES ($1,'Ambulance','Ambulance',0,0,'INR') RETURNING service_id", [h])).rows[0];
  const d = new Date(), stamp = [d.getDate(), d.getMonth() + 1, d.getFullYear() % 100].map((n) => String(n).padStart(2, "0")).join("");
  const last = (await client.query("SELECT MAX(CAST(SUBSTRING(invoice_number FROM '-(\\d{4})$') AS INTEGER)) AS n FROM billing_invoice WHERE hospital_id=$1 AND invoice_number LIKE $2", [h, `INV-${stamp}-%`])).rows[0].n || 0;
  const number = `INV-${stamp}-${String(last + 1).padStart(4, "0")}`;
  const staff = (await client.query("SELECT employee_id FROM employees WHERE employee_id=$1 AND hospital_id=$2", [req.user.id, h])).rows[0]?.employee_id || null;
  const invoice = (await client.query(`INSERT INTO billing_invoice (patient_id, hospital_id, umr_number, invoice_number, invoice_date, total_amount, final_amount, is_paid, created_by)
    VALUES ($1,$2,$3,$4,CURRENT_TIMESTAMP,$5,$5,FALSE,$6) RETURNING id, invoice_date`, [patient.patient_id, h, patient.umr_no, number, trip.charge, staff])).rows[0];
  await client.query("INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price) VALUES ($1,$2,'Ambulance',1,$3,$3)", [invoice.id, service.service_id, trip.charge]);
  await postPatientInvoiceVoucher(client, { hospitalId: h, invoiceId: invoice.id, invoiceNumber: number, invoiceDate: invoice.invoice_date, patientId: patient.patient_id,
    totalAmount: trip.charge, finalAmount: trip.charge, items: [{ service_type: "ambulance", total_price: trip.charge }], createdBy: staff });
  await client.query("UPDATE ambulance_trips SET invoice_id=$2, patient_id=$3 WHERE trip_id=$1", [trip.trip_id, invoice.id, patient.patient_id]);
  return number;
};

// Finishing a trip, or taking payment for a finished one: the trip, the bill and the books change together or not at all.
const settle = (finishing) => wrap(async (req, res) => {
  const h = req.user.hospital_id, b = req.body || {}, mode = b.payment_mode || null;
  const charge = Math.round((Number(b.charge) || 0) * 100) / 100;
  if (finishing && !(Number(b.charge || 0) >= 0 && Number(b.charge || 0) < 1e7)) return bad(res, "Type the charge as a number.");
  if (finishing ? mode && !MODES.includes(mode) && mode !== "bill" : !MODES.includes(mode)) return bad(res, "Choose cash, UPI or card.");
  if (mode === "bill" && !(charge > 0)) return bad(res, "Type the charge to put on the bill.");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const patient = mode === "bill" ? (await client.query("SELECT patient_id, umr_no FROM patients WHERE patient_id=$1 AND hospital_id=$2", [Number(b.patient_id) || 0, h])).rows[0] : null;
    if (mode === "bill" && !patient) { await client.query("ROLLBACK"); return bad(res, "Choose the registered patient whose bill this goes on."); }
    const r = finishing
      ? await client.query(`UPDATE ambulance_trips t SET completed_at = NOW(), charge = $3, payment_mode = $4 WHERE t.trip_id=$1 AND t.hospital_id=$2 AND ${OPEN} RETURNING trip_id, charge::float AS charge`, [Number(req.params.id) || 0, h, charge, mode])
      : await client.query("UPDATE ambulance_trips SET payment_mode = $3 WHERE trip_id=$1 AND hospital_id=$2 AND completed_at IS NOT NULL AND payment_mode IS NULL RETURNING trip_id, charge::float AS charge", [Number(req.params.id) || 0, h, mode]);
    const trip = r.rows[0];
    if (!trip) { await client.query("ROLLBACK"); return bad(res, "This trip cannot be changed any more.", 409); }
    const invoice_number = mode === "bill" ? await billTrip(client, req, trip, patient) : null;
    if (MODES.includes(mode)) await postCounterReceipt(client, { hospitalId: h, incomeCode: "INCOME_AMBULANCE", amount: trip.charge, paymentMode: mode,
      sourceModule: "AMBULANCE", sourceTable: "ambulance_trips", sourceId: trip.trip_id, narration: `Ambulance trip ${trip.trip_id}` });
    await client.query("COMMIT");
    res.json({ success: true, invoice_number });
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); if (/Financial period/.test(e.message)) return bad(res, e.message, 409); throw e; } finally { client.release(); }
});
router.post("/trips/:id/complete", settle(true));
router.post("/trips/:id/paid", settle(false));

router.get("/trips", wrap(async (req, res) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : new Date().toLocaleDateString("en-CA");
  const { rows } = await pool.query(`SELECT t.*, v.vehicle_no FROM ambulance_trips t JOIN ambulance_vehicles v USING (vehicle_id)
    WHERE t.hospital_id=$1 AND (t.started_at::date = $2::date OR (t.completed_at IS NOT NULL AND t.payment_mode IS NULL AND t.charge > 0))
    ORDER BY t.started_at DESC`, [req.user.hospital_id, day]);
  res.json({ success: true, data: rows });
}));

export default router;
