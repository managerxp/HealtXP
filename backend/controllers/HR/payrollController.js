import pool from "../../config/database.js";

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
  const { employee_id, basic, hra, allowances, deductions, effective_from } = req.body;

  if (!employee_id || basic === undefined) {
    return res.status(400).json({ success: false, message: "employee_id and basic are required" });
  }

  const gross = Number(basic) + Number(hra || 0) + Number(allowances || 0);
  const net   = gross - Number(deductions || 0);

  try {
    const result = await pool.query(
      `INSERT INTO salary_structure (employee_id, basic, hra, allowances, deductions, effective_from, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP)
       ON CONFLICT (employee_id)
       DO UPDATE SET basic=$2, hra=$3, allowances=$4, deductions=$5, effective_from=$6, updated_at=CURRENT_TIMESTAMP
       RETURNING *`,
      [employee_id, basic, hra || 0, allowances || 0, deductions || 0, effective_from || new Date().toISOString().split("T")[0]]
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
  // employee_ids: optional array — if omitted, generate for all employees with salary structure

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

    // Determine which employees to process
    let empQuery = `SELECT ss.employee_id, ss.basic, ss.hra, ss.allowances, ss.deductions
                    FROM salary_structure ss`;
    const empParams = [];
    if (Array.isArray(employee_ids) && employee_ids.length > 0) {
      empQuery += ` WHERE ss.employee_id = ANY($1)`;
      empParams.push(employee_ids);
    }
    const empResult = await client.query(empQuery, empParams);

    // Count working days (weekdays) in the given month (Mon-Sat = 6 days/week)
    const daysInMonth = new Date(year, month, 0).getDate();
    let workingDays = 0;
    for (let d = 1; d <= daysInMonth; d++) {
      const dow = new Date(year, month - 1, d).getDay();
      if (dow !== 0) workingDays++; // exclude Sunday
    }

    const generated = [];
    for (const emp of empResult.rows) {
      // Get present days from attendance table for the month
      const attRes = await client.query(
        `SELECT COUNT(*) AS present_days
         FROM attendance
         WHERE employee_id=$1
           AND EXTRACT(MONTH FROM date)=$2
           AND EXTRACT(YEAR  FROM date)=$3
           AND status IN ('Present','Late')`,
        [emp.employee_id, month, year]
      );
      // Half-day counts as 0.5
      const halfRes = await client.query(
        `SELECT COUNT(*) AS half_days
         FROM attendance
         WHERE employee_id=$1
           AND EXTRACT(MONTH FROM date)=$2
           AND EXTRACT(YEAR  FROM date)=$3
           AND status='Half-day'`,
        [emp.employee_id, month, year]
      );

      const presentDays = Number(attRes.rows[0].present_days) + Number(halfRes.rows[0].half_days) * 0.5;
      const ratio       = workingDays > 0 ? presentDays / workingDays : 0;

      const basic      = Number(emp.basic);
      const hra        = Number(emp.hra);
      const allowances = Number(emp.allowances);
      const deductions = Number(emp.deductions);

      const earnedBasic  = parseFloat((basic      * ratio).toFixed(2));
      const earnedHra    = parseFloat((hra        * ratio).toFixed(2));
      const earnedAllow  = parseFloat((allowances * ratio).toFixed(2));
      // Bug 5 fix: deductions are also proportional to days worked; floor net at 0
      const earnedDeduct = parseFloat((deductions * ratio).toFixed(2));
      const gross        = parseFloat((earnedBasic + earnedHra + earnedAllow).toFixed(2));
      const net          = parseFloat(Math.max(0, gross - earnedDeduct).toFixed(2));

      const row = await client.query(
        `INSERT INTO payroll
           (employee_id, month, year, basic, hra, allowances, deductions, gross_salary, net_salary, working_days, present_days, status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'processed')
         ON CONFLICT (employee_id, month, year)
         -- Bug 6 fix: never overwrite a 'paid' record's status
         DO UPDATE SET basic=$4, hra=$5, allowances=$6, deductions=$7, gross_salary=$8, net_salary=$9,
                       working_days=$10, present_days=$11,
                       status = CASE WHEN payroll.status = 'paid' THEN 'paid' ELSE 'processed' END,
                       generated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [emp.employee_id, month, year, earnedBasic, earnedHra, earnedAllow, earnedDeduct, gross, net, workingDays, presentDays]
      );
      generated.push(row.rows[0]);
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
         COALESCE(p.deductions, 0)          AS deductions,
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
