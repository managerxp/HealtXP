import pool from "../../config/database.js";
import { calcPay, DEFAULTS } from "../../services/payrollCalc.js";
import { monthTds, fyStartYear } from "../../services/tds.js";
import { summarize } from "../../utils/staffMeals.js";

// ── Salary Structure ───────────────────────────────────────────────────────
export const getSalaryStructure = async (req, res) => {
  const { employee_id } = req.params;
  try {
    const result = await pool.query(
      `SELECT ss.*, e.first_name, e.last_name, e.designation, e.department
       FROM salary_structure ss
       JOIN employees e ON e.employee_id = ss.employee_id
       WHERE ss.employee_id = $1`,
      [employee_id]
    );
    res.json({ success: true, data: result.rows[0] || null });
  } catch (error) {
    console.error("getSalaryStructure error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch salary structure" });
  }
};

export const getAllSalaryStructures = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ss.*, e.first_name, e.last_name, e.designation, e.department
       FROM salary_structure ss
       JOIN employees e ON e.employee_id = ss.employee_id
       ORDER BY e.first_name`
    );
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getAllSalaryStructures error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch salary structures" });
  }
};

export const upsertSalaryStructure = async (req, res) => {
  const { employee_id, basic, hra, allowances, deductions, effective_from, pf_applicable, esi_applicable, uan, esi_no, pan, fee_share_pct } = req.body;

  if (!employee_id || basic === undefined) {
    return res.status(400).json({ success: false, message: "employee_id and basic are required" });
  }

  const gross = Number(basic) + Number(hra || 0) + Number(allowances || 0);
  const net   = gross - Number(deductions || 0);

  try {
    const result = await pool.query(
      `INSERT INTO salary_structure (employee_id, basic, hra, allowances, deductions, effective_from, pf_applicable, esi_applicable, uan, esi_no, pan, fee_share_pct, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,COALESCE($7,TRUE),COALESCE($8,TRUE),$9,$10,$11,COALESCE($12,0),CURRENT_TIMESTAMP)
       ON CONFLICT (employee_id)
       DO UPDATE SET basic=$2, hra=$3, allowances=$4, deductions=$5, effective_from=$6, pf_applicable=COALESCE($7,salary_structure.pf_applicable),
         esi_applicable=COALESCE($8,salary_structure.esi_applicable), uan=$9, esi_no=$10, pan=$11, fee_share_pct=COALESCE($12,salary_structure.fee_share_pct), updated_at=CURRENT_TIMESTAMP
       RETURNING *`,
      [employee_id, basic, hra || 0, allowances || 0, deductions || 0, effective_from || new Date().toISOString().split("T")[0],
        pf_applicable ?? null, esi_applicable ?? null, uan || null, esi_no || null, pan || null, fee_share_pct ?? null]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("upsertSalaryStructure error:", error);
    res.status(500).json({ success: false, message: "Failed to save salary structure" });
  }
};

// ── Payroll Generation ─────────────────────────────────────────────────────
export const generatePayroll = async (req, res) => {
  const { month, year, employee_ids } = req.body;
  // employee_ids: optional array, if omitted, generate for all employees with salary structure

  if (!month || !year) {
    return res.status(400).json({ success: false, message: "month and year are required" });
  }

  // Bug 13 fix: block future-month payroll generation
  const now = new Date();
  const currentYear  = now.getFullYear();
  const currentMonth = now.getMonth() + 1;
  if (
    parseInt(year)  > currentYear ||
    (parseInt(year) === currentYear && parseInt(month) > currentMonth)
  ) {
    return res.status(400).json({ success: false, message: "Cannot generate payroll for a future month" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    let empQuery = `SELECT ss.* FROM salary_structure ss`;
    const empParams = [];
    if (Array.isArray(employee_ids) && employee_ids.length > 0) {
      empQuery += ` WHERE ss.employee_id = ANY($1)`;
      empParams.push(employee_ids);
    }
    const empResult = await client.query(empQuery, empParams);
    const settings = (await client.query("SELECT * FROM payroll_settings LIMIT 1")).rows[0] ?? {};

    // Working days = every day except Sunday. Paid days = present, half days as half, approved leave, and holidays.
    const daysInMonth = new Date(year, month, 0).getDate();
    let workingDays = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      if (new Date(year, month - 1, d).getDay() !== 0) workingDays++;
    }
    const first = `${year}-${String(month).padStart(2, "0")}-01`;

    const generated = [];
    for (const emp of empResult.rows) {
      const days = (await client.query(
        `WITH att AS (SELECT date, status FROM attendance WHERE employee_id=$1 AND date >= $2::date AND date < ($2::date + INTERVAL '1 month'))
         SELECT COALESCE((SELECT SUM(CASE WHEN status IN ('Present','Late','On-Leave') THEN 1 WHEN status='Half-day' THEN 0.5 ELSE 0 END) FROM att), 0) AS worked,
                (SELECT COUNT(*) FROM holidays h WHERE h.holiday_date >= $2::date AND h.holiday_date < ($2::date + INTERVAL '1 month')
                    AND EXTRACT(DOW FROM h.holiday_date) <> 0
                    AND NOT EXISTS (SELECT 1 FROM att a WHERE a.date = h.holiday_date AND a.status IN ('Present','Late','Half-day','On-Leave'))) AS holidays`,
        [emp.employee_id, first]
      )).rows[0];
      const paidDays = Number(days.worked) + Number(days.holidays);

      // consultation fees paid for this doctor's visits this month, after any discount, excluding the first-visit fee
      let feeBase = 0;
      if (Number(emp.fee_share_pct) > 0) {
        feeBase = Number((await client.query(
          `SELECT COALESCE(SUM(ii.total_price * COALESCE(bi.final_amount, bi.total_amount) / NULLIF(bi.total_amount, 0)), 0) AS base
             FROM billing_invoice bi JOIN billing_invoice_items ii ON ii.invoice_id = bi.id
            WHERE bi.is_paid AND ii.service_name ILIKE '%consult%'
              AND bi.invoice_date >= $2::date AND bi.invoice_date < ($2::date + INTERVAL '1 month')
              AND bi.visits_id IN (SELECT visit_id FROM preferred_departments WHERE employee_id = $1)`,
          [emp.employee_id, first]
        )).rows[0].base);
      }

      const p = calcPay({ structure: emp, settings, paidDays, workingDays, feeBase });
      // income tax on salary: the year's tax on projected pay, less what earlier months already took
      p.tds = 0;
      if (settings.tds_enabled) {
        const fyKey = fyStartYear(Number(month), Number(year)) * 12 + 4, nowKey = Number(year) * 12 + Number(month);
        const prior = (await client.query(
          `SELECT COALESCE(SUM(gross_salary),0) AS g, COALESCE(SUM(tds),0) AS t FROM payroll WHERE employee_id=$1 AND (year*12+month) >= $2 AND (year*12+month) < $3`,
          [emp.employee_id, fyKey, nowKey])).rows[0];
        p.tds = monthTds({ priorGross: Number(prior.g), priorTds: Number(prior.t), gross: p.gross_salary, month: Number(month) });
        p.net_salary = Math.max(0, Math.round((p.net_salary - p.tds) * 100) / 100);
      }
      // staff meals eaten this month are taken from the pay (after any monthly limit)
      const mealRows = (await client.query("SELECT employee_id, meal_type, unit_price, waived FROM staff_meals WHERE employee_id = $1 AND meal_date >= $2::date AND meal_date < ($2::date + INTERVAL '1 month')", [emp.employee_id, first])).rows;
      const mealCap = (await client.query("SELECT monthly_cap FROM staff_meal_settings LIMIT 1")).rows[0]?.monthly_cap;
      p.meal_deduction = summarize(mealRows, mealCap == null ? null : Number(mealCap))[0]?.deduction ?? 0;
      p.net_salary = Math.max(0, Math.round((p.net_salary - p.meal_deduction) * 100) / 100);
      const row = await client.query(
        `INSERT INTO payroll
           (employee_id, month, year, basic, hra, allowances, deductions, gross_salary, net_salary, working_days, present_days, paid_days,
            pf_wage, pf_employee, pf_employer, esi_employee, esi_employer, professional_tax, fee_share_base, fee_share_amount, tds, meal_deduction, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,ROUND($11::numeric),$11::numeric,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,'processed')
         ON CONFLICT (employee_id, month, year)
         -- never overwrite a 'paid' record
         DO UPDATE SET basic=$4, hra=$5, allowances=$6, deductions=$7, gross_salary=$8, net_salary=$9, working_days=$10, present_days=ROUND($11::numeric), paid_days=$11::numeric,
                       pf_wage=$12, pf_employee=$13, pf_employer=$14, esi_employee=$15, esi_employer=$16, professional_tax=$17, fee_share_base=$18, fee_share_amount=$19, tds=$20, meal_deduction=$21,
                       status = CASE WHEN payroll.status = 'paid' THEN 'paid' ELSE 'processed' END,
                       generated_at = CURRENT_TIMESTAMP
         WHERE payroll.status <> 'paid'
         RETURNING *`,
        [emp.employee_id, month, year, p.basic, p.hra, p.allowances, p.deductions, p.gross_salary, p.net_salary, workingDays, paidDays,
          p.pf_wage, p.pf_employee, p.pf_employer, p.esi_employee, p.esi_employer, p.professional_tax, p.fee_share_base, p.fee_share_amount, p.tds, p.meal_deduction]
      );
      if (row.rows[0]) generated.push(row.rows[0]);
    }

    await client.query("COMMIT");
    res.json({ success: true, data: generated, count: generated.length });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("generatePayroll error:", error);
    res.status(500).json({ success: false, message: "Payroll generation failed" });
  } finally {
    client.release();
  }
};

// ── Get payroll for a month ────────────────────────────────────────────────
export const getPayrollByMonth = async (req, res) => {
  const { month, year } = req.query;
  if (!month || !year) {
    return res.status(400).json({ success: false, message: "month and year are required" });
  }
  try {
    const result = await pool.query(
      `SELECT p.*, e.first_name, e.last_name, e.designation, e.department
       FROM payroll p
       JOIN employees e ON e.employee_id = p.employee_id
       WHERE p.month=$1 AND p.year=$2
       ORDER BY e.first_name`,
      [month, year]
    );
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getPayrollByMonth error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch payroll" });
  }
};

// ── Employee: get own payslips ─────────────────────────────────────────────
export const getMyPayslips = async (req, res) => {
  const employee_id = req.user?.id;
  try {
    const result = await pool.query(
      `SELECT p.*, e.first_name, e.last_name, e.designation, e.department
       FROM payroll p
       JOIN employees e ON e.employee_id = p.employee_id
       WHERE p.employee_id=$1
       ORDER BY p.year DESC, p.month DESC`,
      [employee_id]
    );
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getMyPayslips error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch payslips" });
  }
};

// ── Mark payroll as paid ───────────────────────────────────────────────────
export const markAsPaid = async (req, res) => {
  const { payroll_id } = req.params;
  try {
    const result = await pool.query(
      `UPDATE payroll SET status='paid', paid_at=CURRENT_TIMESTAMP
       WHERE payroll_id=$1 RETURNING *`,
      [payroll_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Payroll record not found" });
    }
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("markAsPaid error:", error);
    res.status(500).json({ success: false, message: "Failed to update status" });
  }
};

// ── Leave Balance ──────────────────────────────────────────────────────────
export const getLeaveBalance = async (req, res) => {
  const employee_id = req.params.employee_id || req.user?.id;
  try {
    const result = await pool.query(
      `SELECT lb.balance_id, lb.employee_id, lb.sick_leave, lb.earned_leave, lb.optional_holiday, lb.year, lb.updated_at,
              e.first_name, e.last_name
       FROM leave_balance lb
       JOIN employees e ON e.employee_id = lb.employee_id
       WHERE lb.employee_id=$1`,
      [employee_id]
    );
    res.json({ success: true, data: result.rows[0] || null });
  } catch (error) {
    console.error("getLeaveBalance error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch leave balance" });
  }
};

export const upsertLeaveBalance = async (req, res) => {
  const { employee_id, sick_leave, earned_leave, optional_holiday, year } = req.body;
  if (!employee_id) {
    return res.status(400).json({ success: false, message: "employee_id is required" });
  }
  try {
    const result = await pool.query(
      `INSERT INTO leave_balance (employee_id, sick_leave, earned_leave, optional_holiday, year, updated_at)
       VALUES ($1,$2,$3,$4,$5,CURRENT_TIMESTAMP)
       ON CONFLICT (employee_id)
       DO UPDATE SET sick_leave=$2, earned_leave=$3, optional_holiday=$4, year=$5, updated_at=CURRENT_TIMESTAMP
       RETURNING *`,
      [employee_id, sick_leave ?? 12, earned_leave ?? 15, optional_holiday ?? 2, year ?? new Date().getFullYear()]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("upsertLeaveBalance error:", error);
    res.status(500).json({ success: false, message: "Failed to save leave balance" });
  }
};

export const getAllLeaveBalances = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT lb.balance_id, lb.employee_id, lb.sick_leave, lb.earned_leave, lb.optional_holiday, lb.year, lb.updated_at,
              e.first_name, e.last_name, e.designation, e.department
       FROM leave_balance lb
       JOIN employees e ON e.employee_id = lb.employee_id
       ORDER BY e.first_name`
    );
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getAllLeaveBalances error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch leave balances" });
  }
};

// ── HR Reports ─────────────────────────────────────────────────────────────
export const getHRStats = async (req, res) => {
  try {
    const [empCount, payrollSum, attendanceToday, leaveCount] = await Promise.all([
      pool.query(`SELECT COUNT(*) AS total FROM employees`),
      pool.query(
        `SELECT COALESCE(SUM(net_salary),0) AS total_payroll
         FROM payroll
         WHERE month=EXTRACT(MONTH FROM CURRENT_DATE) AND year=EXTRACT(YEAR FROM CURRENT_DATE) AND status='paid'`
      ),
      pool.query(
        `SELECT COUNT(*) AS present
         FROM attendance
         WHERE date=CURRENT_DATE AND status='Present'`
      ),
      pool.query(
        `SELECT COUNT(*) AS pending_leaves
         FROM leaves
         WHERE status='pending'`
      ),
    ]);

    res.json({
      success: true,
      data: {
        total_employees: Number(empCount.rows[0].total),
        total_payroll_paid: Number(payrollSum.rows[0].total_payroll),
        present_today: Number(attendanceToday.rows[0].present),
        pending_leaves: Number(leaveCount.rows[0].pending_leaves),
      },
    });
  } catch (error) {
    console.error("getHRStats error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch HR stats" });
  }
};

// ── Monthly Leave Report (for Finance) ────────────────────────────────────
// Optional: ?employee_id=X to filter to one employee
export const getMonthlyLeaveReport = async (req, res) => {
  const { month, year, employee_id } = req.query;
  if (!month || !year) {
    return res.status(400).json({ success: false, message: "month and year are required" });
  }
  try {
    const params = [month, year];
    const empFilter = employee_id ? `AND e.employee_id = $3` : "";
    if (employee_id) params.push(employee_id);

    const result = await pool.query(
      `SELECT
         e.employee_id,
         e.first_name,
         e.last_name,
         e.department,
         e.designation,
         COALESCE(p.working_days, 0)         AS working_days,
         COALESCE(p.present_days, 0)         AS present_days,
         COALESCE(p.gross_salary, 0)         AS gross_salary,
         COALESCE(p.net_salary, 0)           AS net_salary,
         COALESCE(p.basic, 0)               AS basic,
         COALESCE(p.hra, 0)                 AS hra,
         COALESCE(p.allowances, 0)          AS allowances,
         COALESCE(p.deductions, 0)          AS deductions, COALESCE(p.meal_deduction, 0) AS meal_deduction,
         COALESCE(p.status, 'not_generated') AS payroll_status,
         COALESCE(SUM(CASE WHEN l.leave_type='sick'     AND l.status='approved' THEN (l.end_date - l.start_date + 1) ELSE 0 END), 0) AS sl_days,
         COALESCE(SUM(CASE WHEN l.leave_type='earned'   AND l.status='approved' THEN (l.end_date - l.start_date + 1) ELSE 0 END), 0) AS el_days,
         COALESCE(SUM(CASE WHEN l.leave_type='optional' AND l.status='approved' THEN (l.end_date - l.start_date + 1) ELSE 0 END), 0) AS oh_days,
         COALESCE(SUM(CASE WHEN l.leave_type='lop'      AND l.status='approved' THEN (l.end_date - l.start_date + 1) ELSE 0 END), 0) AS lop_days,
         COALESCE(SUM(CASE WHEN l.status='approved'     THEN (l.end_date - l.start_date + 1) ELSE 0 END), 0) AS total_leave_days
       FROM employees e
       LEFT JOIN payroll p ON p.employee_id = e.employee_id AND p.month = $1 AND p.year = $2
       LEFT JOIN leaves l  ON l.employee_id = e.employee_id
                           AND EXTRACT(MONTH FROM l.start_date) = $1
                           AND EXTRACT(YEAR  FROM l.start_date) = $2
       WHERE 1=1 ${empFilter}
       GROUP BY e.employee_id, e.first_name, e.last_name, e.department, e.designation,
                p.working_days, p.present_days, p.gross_salary, p.net_salary,
                p.basic, p.hra, p.allowances, p.deductions, p.status
       ORDER BY e.department, e.first_name`,
      params
    );
    res.json({ success: true, data: result.rows, count: result.rows.length, month, year });
  } catch (error) {
    console.error("getMonthlyLeaveReport error:", error);
    res.status(500).json({ success: false, message: "Failed to generate leave report" });
  }
};

export const getDepartmentHeadcount = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT department, COUNT(*) AS headcount
       FROM employees
       GROUP BY department
       ORDER BY headcount DESC`
    );
    res.json({ success: true, data: result.rows });
  } catch (error) {
    console.error("getDepartmentHeadcount error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch headcount" });
  }
};

// ── Statutory settings (PF, ESI, professional tax) for this clinic ───────────
export const getPayrollSettings = async (req, res) => {
  try {
    const row = (await pool.query("SELECT * FROM payroll_settings LIMIT 1")).rows[0];
    res.json({ success: true, data: { ...DEFAULTS, ...(row ?? {}) } });
  } catch (error) {
    console.error("getPayrollSettings error:", error);
    res.status(500).json({ success: false, message: "Failed to load payroll settings" });
  }
};

export const savePayrollSettings = async (req, res) => {
  const b = req.body;
  const pct = (v) => v === undefined || v === "" ? null : Number(v);
  const bad = ["pf_employee_pct", "pf_employer_pct", "pf_wage_ceiling", "esi_employee_pct", "esi_employer_pct", "esi_wage_ceiling"].find((k) => pct(b[k]) !== null && !(pct(b[k]) >= 0));
  if (bad) return res.status(400).json({ success: false, message: `${bad.replaceAll("_", " ")} must be a number` });
  const slabs = Array.isArray(b.pt_slabs) ? b.pt_slabs.map((s) => ({ from: Number(s.from), amount: Number(s.amount) })).filter((s) => s.from >= 0 && s.amount >= 0) : null;
  try {
    const row = (await pool.query(
      `INSERT INTO payroll_settings (hospital_id, pf_enabled, pf_employee_pct, pf_employer_pct, pf_wage_ceiling, esi_enabled, esi_employee_pct, esi_employer_pct, esi_wage_ceiling, pt_slabs)
       VALUES ($1, COALESCE($2,FALSE), COALESCE($3,12), COALESCE($4,12), COALESCE($5,15000), COALESCE($6,FALSE), COALESCE($7,0.75), COALESCE($8,3.25), COALESCE($9,21000), COALESCE($10::jsonb,'[]'))
       ON CONFLICT (hospital_id) DO UPDATE SET
         pf_enabled = COALESCE($2, payroll_settings.pf_enabled), pf_employee_pct = COALESCE($3, payroll_settings.pf_employee_pct), pf_employer_pct = COALESCE($4, payroll_settings.pf_employer_pct),
         pf_wage_ceiling = COALESCE($5, payroll_settings.pf_wage_ceiling), esi_enabled = COALESCE($6, payroll_settings.esi_enabled), esi_employee_pct = COALESCE($7, payroll_settings.esi_employee_pct),
         esi_employer_pct = COALESCE($8, payroll_settings.esi_employer_pct), esi_wage_ceiling = COALESCE($9, payroll_settings.esi_wage_ceiling), pt_slabs = COALESCE($10::jsonb, payroll_settings.pt_slabs), updated_at = NOW()
       RETURNING *`,
      [req.user.hospital_id, b.pf_enabled ?? null, pct(b.pf_employee_pct), pct(b.pf_employer_pct), pct(b.pf_wage_ceiling), b.esi_enabled ?? null,
        pct(b.esi_employee_pct), pct(b.esi_employer_pct), pct(b.esi_wage_ceiling), slabs && JSON.stringify(slabs)])).rows[0];
    res.json({ success: true, data: row });
  } catch (error) {
    console.error("savePayrollSettings error:", error);
    res.status(500).json({ success: false, message: "Failed to save payroll settings" });
  }
};

// ── PF and ESI totals for the month, for the filing ──────────────────────────
export const getStatutorySummary = async (req, res) => {
  const { month, year } = req.query;
  if (!month || !year) return res.status(400).json({ success: false, message: "month and year are required" });
  try {
    const rows = (await pool.query(
      `SELECT p.employee_id, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name, ss.uan, ss.esi_no, ss.pan,
              p.gross_salary, p.pf_wage, p.pf_employee, p.pf_employer, p.esi_employee, p.esi_employer, p.professional_tax
         FROM payroll p JOIN employees e ON e.employee_id = p.employee_id LEFT JOIN salary_structure ss ON ss.employee_id = p.employee_id
        WHERE p.month = $1 AND p.year = $2 ORDER BY e.first_name`, [month, year])).rows;
    const sum = (k) => Math.round(rows.reduce((t, r) => t + Number(r[k] ?? 0), 0) * 100) / 100;
    res.json({ success: true, data: rows, totals: { pf_employee: sum("pf_employee"), pf_employer: sum("pf_employer"), esi_employee: sum("esi_employee"), esi_employer: sum("esi_employer"), professional_tax: sum("professional_tax") } });
  } catch (error) {
    console.error("getStatutorySummary error:", error);
    res.status(500).json({ success: false, message: "Failed to build the summary" });
  }
};

// ── Bank salary file (plain CSV; ask the bank if it needs another layout) ───
const cell = (v) => { const s = String(v ?? ""); return /^[=+\-@]/.test(s) ? `'${s}` : s; }; // stops spreadsheet formulas
const csv = (v) => `"${cell(v).replaceAll('"', '""')}"`;
export const downloadBankFile = async (req, res) => {
  const { month, year } = req.query;
  if (!month || !year) return res.status(400).json({ success: false, message: "month and year are required" });
  try {
    const rows = (await pool.query(
      `SELECT TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name, p.net_salary, b.account_holder_name, b.bank_name, b.account_number, b.ifsc_code
         FROM payroll p JOIN employees e ON e.employee_id = p.employee_id LEFT JOIN employee_bank_details b ON b.employee_id = p.employee_id
        WHERE p.month = $1 AND p.year = $2 AND p.status <> 'pending' AND p.net_salary > 0 ORDER BY e.first_name`, [month, year])).rows;
    const lines = [["Employee", "Account holder", "Bank", "Account number", "IFSC", "Amount", "Narration"].map(csv).join(",")];
    const missing = [];
    for (const r of rows) {
      if (!r.account_number || !r.ifsc_code) { missing.push(r.name); continue; }
      lines.push([r.name, r.account_holder_name, r.bank_name, r.account_number, r.ifsc_code, Number(r.net_salary).toFixed(2), `Salary ${month}/${year}`].map(csv).join(","));
    }
    res.set({ "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="salary-${year}-${String(month).padStart(2, "0")}.csv"`, "X-Missing-Bank-Details": encodeURIComponent(missing.join(", ")), "Access-Control-Expose-Headers": "X-Missing-Bank-Details, Content-Disposition" });
    res.send(lines.join("\r\n") + "\r\n");
  } catch (error) {
    console.error("downloadBankFile error:", error);
    res.status(500).json({ success: false, message: "Failed to build the bank file" });
  }
};
