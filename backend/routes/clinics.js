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
      `SELECT e.hospital_id, e.role, h.hospital_name, h.parent_hospital_id FROM employees e JOIN hospital_info h ON h.hospital_id = e.hospital_id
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
    month_collected: await one("SELECT COALESCE(SUM(total_amount), 0) AS n FROM billing_invoice WHERE hospital_id = $1 AND is_paid AND date_trunc('month', invoice_date) = date_trunc('month', CURRENT_DATE)"),
  };
};

router.post("/mine", safe((req, res) => tenant.exit(async () => {
  const { email, hospital_id } = req.user;
  if (!email || !hospital_id || typeof req.body?.password !== "string") return res.status(400).json({ message: "Enter your password" });
  const accounts = await myAccounts(email, req.body.password);
  if (!accounts.some((a) => String(a.hospital_id) === String(hospital_id))) return res.status(401).json({ message: "Wrong password" });
  const clinics = [];
  for (const a of accounts) {
    clinics.push({ hospital_id: a.hospital_id, hospital_name: a.hospital_name, role: a.role, is_branch: Boolean(a.parent_hospital_id), current: String(a.hospital_id) === String(hospital_id),
      today: String(a.role).toLowerCase() === "admin" ? await today(a.hospital_id) : null });
  }
  res.json({ clinics });
})));

// An administrator adds a branch under a different name. It is a clinic of its own (own patients, staff, stock, bills)
// run by the same person: same email and password, so it shows up in "My clinics". It starts its own free trial.
router.post("/branches", safe((req, res) => tenant.exit(async () => {
  const { id: employeeId, hospital_id, role } = req.user;
  if (String(role).toLowerCase() !== "admin") return res.status(403).json({ message: "Only an administrator can add a branch" });
  const b = req.body || {};
  const name = String(b.branch_name || "").trim().slice(0, 100);
  if (name.length < 2) return res.status(400).json({ message: "Enter the branch name" });
  const client = await pool.connect();
  try {
    const { rows: [me] } = await client.query(
      `SELECT e.*, c.email_id, c.password, c.phone_number AS admin_phone, h.country_id, h.facility_type, h.contact_number, h.logo_url, h.parent_hospital_id
         FROM employees e JOIN communication c ON c.contact_id = e.contact_id JOIN hospital_info h ON h.hospital_id = e.hospital_id
        WHERE e.employee_id = $1 AND e.hospital_id = $2`, [employeeId, hospital_id]);
    if (!me) return res.status(404).json({ message: "Your account was not found" });
    const taken = await client.query(
      `SELECT 1 FROM employees e JOIN communication c ON c.contact_id = e.contact_id JOIN hospital_info h ON h.hospital_id = e.hospital_id
        WHERE LOWER(c.email_id) = LOWER($1) AND LOWER(h.hospital_name) = LOWER($2)`, [me.email_id, name]);
    if (taken.rowCount) return res.status(409).json({ message: "You already have a clinic or branch with that name. Use a different name." });
    await client.query("BEGIN");
    const phone = String(b.contact_number || "").trim() || me.contact_number;
    const { rows: [h] } = await client.query(
      `INSERT INTO hospital_info (country_id, hospital_name, address, contact_number, email, logo_url, facility_type, parent_hospital_id, is_active, date_created, date_updated)
       VALUES ($1,$2,$3,$4,NULL,$5,$6,$7,true,NOW(),NOW()) RETURNING hospital_id`, // the clinic email column is unique, so a branch leaves it empty; the login email lives on the admin record
      [me.country_id, name, String(b.address || "").trim() || null, phone, me.logo_url, me.facility_type, me.parent_hospital_id || hospital_id]);
    const addr = async (type) => (await client.query(
      `INSERT INTO address (hospital_id, address_line1, city, address_type, created_at, updated_at) VALUES ($1,$2,$3,$4,NOW(),NOW()) RETURNING address_id`,
      [h.hospital_id, String(b.address || "").trim() || null, String(b.city || "").trim() || null, type])).rows[0].address_id;
    await addr("hospital");
    const { rows: [contact] } = await client.query(
      `INSERT INTO communication (hospital_id, phone_number, email_id, password, contact_type, is_active, created_at, updated_at)
       VALUES ($1,$2,$3,$4,'work',true,NOW(),NOW()) RETURNING contact_id`, [h.hospital_id, me.admin_phone || phone, me.email_id, me.password]); // the same password hash: no plain password is needed
    await client.query(
      `INSERT INTO employees (hospital_id, first_name, last_name, gender, dob, designation, department, role, address_id, contact_id, is_active, is_admin, joining_date, employment_type, created_at, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'admin',$8,$9,true,true,CURRENT_DATE,'full-time',NOW(),NOW())`,
      [h.hospital_id, me.first_name, me.last_name, me.gender, me.dob, me.designation, me.department, await addr("work"), contact.contact_id]);
    await client.query("COMMIT");
    res.status(201).json({ hospital_id: h.hospital_id, hospital_name: name });
  } catch (e) {
    await client.query("ROLLBACK").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
})));

export default router;
