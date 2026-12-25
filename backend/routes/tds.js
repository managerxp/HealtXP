// TDS on salary: clinic settings, quarterly totals, and the yearly salary-and-tax statement (Form 16 Part B layout).
import express from "express";
import pool from "../config/database.js";
import { requireAdmin } from "../middleware/authMiddleware.js";
import { annualTax, taxableFromGross, FY_RULES } from "../services/tds.js";

const router = express.Router();
router.use(requireAdmin);
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("TDS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const MONTHS = ["Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb", "Mar"];
const fyOf = (q) => { const y = Number(q); return Number.isInteger(y) && y >= 2020 && y <= 2100 ? y : null; };
const range = (y) => [y * 12 + 4, y * 12 + 15]; // payroll month key = year*12+month; April of y .. March of y+1
const KEY = "(p.year*12+p.month)";

router.get("/settings", wrap(async (req, res) => {
  const r = (await pool.query("SELECT tds_enabled, tan, employer_pan FROM payroll_settings LIMIT 1")).rows[0] || {};
  res.json({ success: true, data: { tds_enabled: !!r.tds_enabled, tan: r.tan || "", employer_pan: r.employer_pan || "" } });
}));
router.put("/settings", wrap(async (req, res) => {
  const tan = String(req.body.tan || "").toUpperCase().trim(), pan = String(req.body.employer_pan || "").toUpperCase().trim();
  if (tan && !/^[A-Z]{4}\d{5}[A-Z]$/.test(tan)) return res.status(400).json({ success: false, message: "TAN looks wrong. It is 4 letters, 5 digits, 1 letter (like ABCD12345E)." });
  if (pan && !/^[A-Z]{5}\d{4}[A-Z]$/.test(pan)) return res.status(400).json({ success: false, message: "PAN looks wrong. It is 5 letters, 4 digits, 1 letter (like ABCDE1234F)." });
  await pool.query(`INSERT INTO payroll_settings (hospital_id, tds_enabled, tan, employer_pan) VALUES ($1,$2,$3,$4)
    ON CONFLICT (hospital_id) DO UPDATE SET tds_enabled=$2, tan=$3, employer_pan=$4`, [req.user.hospital_id, !!req.body.tds_enabled, tan || null, pan || null]);
  res.json({ success: true });
}));

// TDS and pay by quarter, per employee, for the quarterly return
router.get("/quarterly", wrap(async (req, res) => {
  const y = fyOf(req.query.fy); if (!y) return res.status(400).json({ success: false, message: "fy is the year the financial year starts, like 2026." });
  const [a, b] = range(y);
  const rows = (await pool.query(
    `SELECT p.employee_id, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name, ss.pan,
            SUM(p.gross_salary) AS gross, SUM(p.tds) AS tds,
            ${[0, 1, 2, 3].map((q) => `COALESCE(SUM(p.tds) FILTER (WHERE ${KEY} BETWEEN ${a + q * 3} AND ${a + q * 3 + 2}),0) AS q${q + 1}`).join(", ")}
       FROM payroll p JOIN employees e ON e.employee_id = p.employee_id LEFT JOIN salary_structure ss ON ss.employee_id = p.employee_id
      WHERE ${KEY} BETWEEN $1 AND $2 GROUP BY p.employee_id, e.first_name, e.last_name, ss.pan ORDER BY e.first_name`, [a, b])).rows;
  res.json({ success: true, fy: `${y}-${String(y + 1).slice(2)}`, data: rows });
}));

// One employee's year: pay, tax worked out on the full year, TDS deducted, balance
router.get("/statement", wrap(async (req, res) => {
  const y = fyOf(req.query.fy), emp = Number(req.query.employee_id);
  if (!y || !emp) return res.status(400).json({ success: false, message: "fy and employee_id are required." });
  const [a, b] = range(y);
  const e = (await pool.query(`SELECT TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name, ss.pan FROM employees e LEFT JOIN salary_structure ss ON ss.employee_id = e.employee_id WHERE e.employee_id = $1`, [emp])).rows[0];
  if (!e) return res.status(404).json({ success: false, message: "Employee not found." });
  const pay = (await pool.query(`SELECT p.month, p.year, p.gross_salary, p.tds, p.status FROM payroll p WHERE p.employee_id = $1 AND ${KEY} BETWEEN $2 AND $3`, [emp, a, b])).rows;
  const set = (await pool.query("SELECT tan, employer_pan FROM payroll_settings LIMIT 1")).rows[0] || {};
  const co = (await pool.query("SELECT hospital_name, address FROM hospital_info WHERE hospital_id = $1", [req.user.hospital_id])).rows[0] || {};
  const months = MONTHS.map((label, i) => {
    const m = i < 9 ? i + 4 : i - 8, yr = i < 9 ? y : y + 1, r = pay.find((x) => x.month === m && x.year === yr);
    return { label: `${label} ${yr}`, gross: r ? Number(r.gross_salary) : null, tds: r ? Number(r.tds || 0) : null, status: r?.status || null };
  });
  const gross = Math.round(pay.reduce((t, r) => t + Number(r.gross_salary), 0)), tds = Math.round(pay.reduce((t, r) => t + Number(r.tds || 0), 0));
  const taxable = taxableFromGross(gross), t = annualTax(taxable);
  const warnings = [];
  if (!e.pan) warnings.push("This employee has no PAN on the salary page. Add it before giving the statement.");
  if (!set.tan) warnings.push("Your TAN is not set. Add it in the TDS settings.");
  if (months.some((m) => m.gross === null)) warnings.push("Some months have no payroll yet, so the year is not complete.");
  res.json({ success: true, data: {
    fy: `${y}-${String(y + 1).slice(2)}`, ay: `${y + 1}-${String(y + 2).slice(2)}`, regime: "New tax regime",
    employer: { name: co.hospital_name, address: co.address, tan: set.tan || null, pan: set.employer_pan || null }, employee: { id: emp, name: e.name, pan: e.pan || null },
    months, gross, standardDeduction: FY_RULES.standardDeduction, taxable, taxOnIncome: t.slab, rebate: t.rebate, cess: t.cess, totalTax: t.total, tdsDeducted: tds, balance: t.total - tds, warnings } });
}));
export default router;
