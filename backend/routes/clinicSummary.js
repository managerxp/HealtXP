// Today's numbers for the clinic home screen (also fine for a hospital's front desk).
import express from "express";
import pool from "../config/database.js";

const router = express.Router();
// range: today | 7 | 30 | month | year. Business-intelligence numbers cover [from, today].
const FROM = { today: "CURRENT_DATE", 7: "CURRENT_DATE - 6", 30: "CURRENT_DATE - 29", month: "date_trunc('month', CURRENT_DATE)::date", year: "date_trunc('year', CURRENT_DATE)::date" };
router.get("/", async (req, res) => {
  try {
    const h = req.user.hospital_id, range = String(req.query.range ?? "30") in FROM ? String(req.query.range ?? "30") : "30", from = FROM[range];
    const rows = async (sql) => (await pool.query(sql, [h])).rows;
    const one = async (sql) => (await pool.query(sql, [h])).rows[0];
    const [pts, vis, apt, cash, due, trend] = await Promise.all([
      one("SELECT COUNT(*)::int AS n FROM patients WHERE hospital_id = $1 AND DATE(created_at) = CURRENT_DATE"),
      one("SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE queue_stage = 'nurse_queue')::int AS with_nurse, COUNT(*) FILTER (WHERE queue_stage = 'doctor_queue')::int AS with_doctor, COUNT(*) FILTER (WHERE queue_stage = 'completed')::int AS seen FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) = CURRENT_DATE"),
      one("SELECT COUNT(*)::int AS n FROM appointments WHERE hospital_id = $1 AND appointment_date = CURRENT_DATE AND LOWER(COALESCE(status, '')) NOT IN ('cancelled', 'rescheduled')"),
      one("SELECT COALESCE(SUM(amount), 0)::float AS amount, COUNT(*)::int AS n FROM billing_payments WHERE hospital_id = $1 AND DATE(received_at) = CURRENT_DATE"),
      one("SELECT COUNT(*)::int AS n, COALESCE(SUM(COALESCE(final_amount, total_amount)), 0)::float AS amount FROM billing_invoice WHERE hospital_id = $1 AND is_paid IS NOT TRUE AND COALESCE(final_amount, total_amount) > 0"),
      pool.query("SELECT d::date::text AS day, COUNT(v.visit_id)::int AS visits FROM generate_series(CURRENT_DATE - 6, CURRENT_DATE, '1 day') d LEFT JOIN opd_visits v ON v.hospital_id = $1 AND DATE(v.visit_date) = d::date GROUP BY d ORDER BY d", [h]),
    ]);
    const bi = {
      range,
      totals: (await rows(`SELECT
        (SELECT COUNT(*)::int FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) BETWEEN ${from} AND CURRENT_DATE) AS visits,
        (SELECT COUNT(DISTINCT patient_id)::int FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) BETWEEN ${from} AND CURRENT_DATE) AS patients_seen,
        (SELECT COUNT(*)::int FROM patients WHERE hospital_id = $1 AND DATE(created_at) BETWEEN ${from} AND CURRENT_DATE) AS new_patients,
        (SELECT COUNT(*)::int FROM appointments WHERE hospital_id = $1 AND appointment_date BETWEEN ${from} AND CURRENT_DATE) AS appointments,
        (SELECT COALESCE(SUM(amount), 0)::float FROM billing_payments WHERE hospital_id = $1 AND DATE(received_at) BETWEEN ${from} AND CURRENT_DATE) AS income,
        (SELECT COALESCE(SUM(COALESCE(final_amount, total_amount)), 0)::float FROM billing_invoice WHERE hospital_id = $1 AND DATE(invoice_date) BETWEEN ${from} AND CURRENT_DATE) AS billed,
        (SELECT COUNT(*)::int FROM billing_invoice WHERE hospital_id = $1 AND DATE(invoice_date) BETWEEN ${from} AND CURRENT_DATE) AS invoices`))[0],
      byDay: await rows(`SELECT d::date::text AS day, (SELECT COUNT(*)::int FROM opd_visits v WHERE v.hospital_id = $1 AND DATE(v.visit_date) = d::date) AS visits,
        (SELECT COALESCE(SUM(p.amount), 0)::float FROM billing_payments p WHERE p.hospital_id = $1 AND DATE(p.received_at) = d::date) AS income
        FROM generate_series(${from}, CURRENT_DATE, '1 day') d ORDER BY d`),
      incomeByMode: await rows(`SELECT COALESCE(NULLIF(CASE WHEN LOWER(TRIM(payment_mode)) = 'upi' THEN 'UPI' ELSE INITCAP(TRIM(payment_mode)) END, ''), 'Other') AS name, SUM(amount)::float AS value FROM billing_payments WHERE hospital_id = $1 AND DATE(received_at) BETWEEN ${from} AND CURRENT_DATE GROUP BY 1 ORDER BY 2 DESC`),
      incomeByService: await rows(`SELECT i.service_name AS name, SUM(i.total_price)::float AS value, SUM(i.quantity)::int AS count FROM billing_invoice_items i JOIN billing_invoice b ON b.id = i.invoice_id WHERE b.hospital_id = $1 AND DATE(b.invoice_date) BETWEEN ${from} AND CURRENT_DATE GROUP BY 1 ORDER BY 2 DESC LIMIT 8`),
      byDoctor: await rows(`SELECT TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name, COUNT(DISTINCT v.visit_id)::int AS visits FROM opd_visits v JOIN preferred_departments pd ON pd.visit_id = v.visit_id AND pd.hospital_id = v.hospital_id JOIN employees e ON e.employee_id = pd.employee_id WHERE v.hospital_id = $1 AND DATE(v.visit_date) BETWEEN ${from} AND CURRENT_DATE GROUP BY e.employee_id, e.first_name, e.last_name ORDER BY 2 DESC LIMIT 8`),
      byGender: await rows(`SELECT COALESCE(NULLIF(INITCAP(TRIM(p.gender)), ''), 'Not stated') AS name, COUNT(DISTINCT p.patient_id)::int AS value FROM opd_visits v JOIN patients p ON p.patient_id = v.patient_id WHERE v.hospital_id = $1 AND DATE(v.visit_date) BETWEEN ${from} AND CURRENT_DATE GROUP BY 1 ORDER BY 2 DESC`),
      byAge: await rows(`SELECT band AS name, COUNT(*)::int AS value FROM (SELECT DISTINCT p.patient_id, CASE WHEN a IS NULL THEN 'Not stated' WHEN a < 13 THEN '0-12' WHEN a < 25 THEN '13-24' WHEN a < 45 THEN '25-44' WHEN a < 60 THEN '45-59' ELSE '60+' END AS band FROM opd_visits v JOIN patients p ON p.patient_id = v.patient_id, LATERAL (SELECT COALESCE(p.age, DATE_PART('year', AGE(p.date_of_birth))::int) AS a) x WHERE v.hospital_id = $1 AND DATE(v.visit_date) BETWEEN ${from} AND CURRENT_DATE) t GROUP BY 1 ORDER BY 1`),
      returning: (await rows(`SELECT COUNT(DISTINCT v.patient_id) FILTER (WHERE EXISTS (SELECT 1 FROM opd_visits o WHERE o.patient_id = v.patient_id AND o.hospital_id = v.hospital_id AND DATE(o.visit_date) < ${from}))::int AS returning, COUNT(DISTINCT v.patient_id)::int AS total FROM opd_visits v WHERE v.hospital_id = $1 AND DATE(v.visit_date) BETWEEN ${from} AND CURRENT_DATE`))[0],
      byHour: await rows(`SELECT EXTRACT(HOUR FROM visit_date)::int AS hour, COUNT(*)::int AS visits FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) BETWEEN ${from} AND CURRENT_DATE GROUP BY 1 ORDER BY 1`),
      appointmentsByStatus: await rows(`SELECT COALESCE(NULLIF(INITCAP(TRIM(status)), ''), 'Unknown') AS name, COUNT(*)::int AS value FROM appointments WHERE hospital_id = $1 AND appointment_date BETWEEN ${from} AND CURRENT_DATE GROUP BY 1 ORDER BY 2 DESC`),
      topDiagnoses: await rows(`SELECT LOWER(TRIM(diagnosis)) AS name, COUNT(*)::int AS value FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) BETWEEN ${from} AND CURRENT_DATE AND COALESCE(TRIM(diagnosis), '') <> '' GROUP BY 1 ORDER BY 2 DESC LIMIT 6`),
    };
    // the same number of days just before the chosen period, to say "up" or "down"
    const before = `BETWEEN ${from} - (CURRENT_DATE - ${from} + 1) AND ${from} - 1`;
    bi.previous = (await rows(`SELECT
        (SELECT COUNT(*)::int FROM opd_visits WHERE hospital_id = $1 AND DATE(visit_date) ${before}) AS visits,
        (SELECT COUNT(*)::int FROM patients WHERE hospital_id = $1 AND DATE(created_at) ${before}) AS new_patients,
        (SELECT COUNT(*)::int FROM appointments WHERE hospital_id = $1 AND appointment_date ${before}) AS appointments,
        (SELECT COALESCE(SUM(amount), 0)::float FROM billing_payments WHERE hospital_id = $1 AND DATE(received_at) ${before}) AS income`))[0];
    const todayList = await rows(`SELECT a.appointment_id, TO_CHAR(s.slot_start_time, 'HH24:MI') AS time, TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS doctor, a.status
      FROM appointments a JOIN patients p ON p.patient_id = a.patient_id LEFT JOIN employees e ON e.employee_id = a.emp_id LEFT JOIN doctor_slots s ON s.slot_id = a.slot_id
      WHERE a.hospital_id = $1 AND a.appointment_date = CURRENT_DATE AND LOWER(COALESCE(a.status, '')) NOT IN ('cancelled', 'rescheduled') ORDER BY s.slot_start_time NULLS LAST, a.appointment_id LIMIT 8`);
    const attention = (await rows(`SELECT
        (SELECT COUNT(*)::int FROM investigation_orders WHERE hospital_id = $1 AND LOWER(COALESCE(status, '')) NOT IN ('completed', 'cancelled')) AS lab_pending,
        (SELECT COUNT(*)::int FROM stock WHERE hospital_id = $1 AND quantity <= 10) AS low_stock,
        (SELECT COUNT(*)::int FROM stock WHERE hospital_id = $1 AND quantity > 0 AND expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' AND expiry_date::date <= CURRENT_DATE + 30) AS expiring`))[0];
    const live = await one(`SELECT
        (SELECT COUNT(*)::int FROM investigation_orders WHERE hospital_id = $1 AND LOWER(test_type) = 'lab' AND LOWER(COALESCE(status, '')) NOT IN ('completed', 'cancelled')) AS lab_waiting,
        COUNT(*)::int AS total_beds,
        COUNT(*) FILTER (WHERE status = 'Available' AND is_occupied IS NOT TRUE)::int AS free_beds
      FROM beds WHERE hospital_id = $1 AND is_active IS NOT FALSE`);
    res.json({ success: true, data: { labWaiting: live.lab_waiting, freeBeds: live.free_beds, totalBeds: live.total_beds, todayList, attention, bi, registeredToday: pts.n, visitsToday: vis.total, waitingNurse: vis.with_nurse, waitingDoctor: vis.with_doctor, seenToday: vis.seen, appointmentsToday: apt.n, collectedToday: cash.amount, paymentsToday: cash.n, unpaidInvoices: due.n, unpaidAmount: due.amount, last7Days: trend.rows } });
  } catch (e) { console.error("CLINIC SUMMARY:", e.message); res.status(500).json({ success: false, message: "Could not load today's numbers." }); }
});
export default router;
