// "My clinics": one person (same email and password) who works at, or owns, several clinics.
// The password is asked again, so a staff record typed in with someone else's email never opens their other clinics.
import express from "express";
import bcryptjs from "bcryptjs";
import pool from "../config/database.js";
import { tenant } from "../config/tenant.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);

// every active account with this email whose password matches: [{ hospital_id, hospital_name, role }]
export const myAccounts = async (email, password) => {
  const { rows: contacts } = await pool.query("SELECT contact_id, password FROM communication WHERE LOWER(email_id) = LOWER($1)", [email]);
  const out = [];
  for (const c of contacts) {
    if (!c.password || !(await bcryptjs.compare(password, c.password))) continue;
    const { rows } = await pool.query(
      `SELECT e.hospital_id, e.role, h.hospital_name FROM employees e JOIN hospital_info h ON h.hospital_id = e.hospital_id
        WHERE e.contact_id = $1 AND e.is_active IS NOT FALSE AND h.is_active IS NOT FALSE`, [c.contact_id]);
    out.push(...rows);
  }
  return out.sort((a, b) => a.hospital_name.localeCompare(b.hospital_name));
};

// today's numbers for one clinic, shown only to its administrator
const today = async (hospitalId) => {
  const one = (sql) => pool.query(sql, [hospitalId]).then((r) => Number(r.rows[0].n));
  return {
    appointments: await one("SELECT COUNT(*) AS n FROM appointments WHERE hospital_id = $1 AND appointment_date = CURRENT_DATE AND status NOT IN ('cancelled', 'rescheduled')"),
    visits: await one("SELECT COUNT(*) AS n FROM opd_visits WHERE hospital_id = $1 AND visit_date::date = CURRENT_DATE"),
    collected: await one("SELECT COALESCE(SUM(total_amount), 0) AS n FROM billing_invoice WHERE hospital_id = $1 AND is_paid AND invoice_date::date = CURRENT_DATE"),
  };
};

router.post("/mine", safe((req, res) => tenant.exit(async () => {
  const { email, hospital_id } = req.user;
  if (!email || !hospital_id || typeof req.body?.password !== "string") return res.status(400).json({ message: "Enter your password" });
  const accounts = await myAccounts(email, req.body.password);
  if (!accounts.some((a) => String(a.hospital_id) === String(hospital_id))) return res.status(401).json({ message: "Wrong password" });
  const clinics = [];
  for (const a of accounts) {
    clinics.push({ hospital_id: a.hospital_id, hospital_name: a.hospital_name, role: a.role, current: String(a.hospital_id) === String(hospital_id),
      today: String(a.role).toLowerCase() === "admin" ? await today(a.hospital_id) : null });
  }
  res.json({ clinics });
})));

export default router;
