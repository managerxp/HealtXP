// Ambulance desk: the vehicles, which one is out, and a record of every trip.
// "Out" is worked out from the open trip, never stored; the database allows one open trip per vehicle.
import express from "express";
import pool from "../config/database.js";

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
  const { rows } = await pool.query(`SELECT v.*, t.trip_id, t.patient_name, t.pickup, t.drop_to, t.started_at, t.picked_at,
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
router.post("/trips/:id/complete", change("completed_at = NOW(), charge = $3, payment_mode = $4", OPEN,
  (b) => [Number(b.charge) || 0, b.payment_mode || null],
  (b) => (!(Number(b.charge || 0) >= 0 && Number(b.charge || 0) < 1e7) ? "Type the charge as a number." : b.payment_mode && !MODES.includes(b.payment_mode) ? "Choose cash, UPI or card." : null)));
router.post("/trips/:id/paid", change("payment_mode = $3", "t.completed_at IS NOT NULL AND t.payment_mode IS NULL",
  (b) => [b.payment_mode], (b) => (MODES.includes(b.payment_mode) ? null : "Choose cash, UPI or card.")));

router.get("/trips", wrap(async (req, res) => {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : new Date().toLocaleDateString("en-CA");
  const { rows } = await pool.query(`SELECT t.*, v.vehicle_no FROM ambulance_trips t JOIN ambulance_vehicles v USING (vehicle_id)
    WHERE t.hospital_id=$1 AND (t.started_at::date = $2::date OR (t.completed_at IS NOT NULL AND t.payment_mode IS NULL AND t.charge > 0))
    ORDER BY t.started_at DESC`, [req.user.hospital_id, day]);
  res.json({ success: true, data: rows });
}));

export default router;
