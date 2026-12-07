import pool from "../config/database.js";

export const getLeavesByEmployeeId = async (req, res) => {
  try {
    const { employeeId } = req.params;

    const query = `
      SELECT 
        l.*,
        e.first_name,
        e.last_name,
        e.designation,
        e.department
      FROM leaves l
      LEFT JOIN employees e ON l.employee_id = e.employee_id
      WHERE l.employee_id = $1
      ORDER BY l.created_at DESC
    `;

    const result = await pool.query(query, [employeeId]);

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching employee leaves:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching employee leaves",
    });
  }
};

export const getAllLeaves = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    let whereClause = "";
    let queryParams = [];

    if (status) {
      whereClause = "WHERE l.status = $1";
      queryParams.push(status);
    }

    const query = `
      SELECT 
        l.*,
        e.first_name,
        e.last_name,
        e.designation,
        e.department,
        e.employee_id
      FROM leaves l
      LEFT JOIN employees e ON l.employee_id = e.employee_id
      ${whereClause}
      ORDER BY l.created_at DESC
      LIMIT $${queryParams.length + 1} OFFSET $${queryParams.length + 2}
    `;

    const countQuery = `
      SELECT COUNT(*) 
      FROM leaves l
      ${whereClause}
    `;

    queryParams.push(limit, offset);

    const [result, countResult] = await Promise.all([
      pool.query(query, queryParams),
      pool.query(countQuery, status ? [status] : []),
    ]);

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalCount,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Error fetching all leaves:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching leaves",
    });
  }
};

export const applyForLeave = async (req, res) => {
  const client = await pool.connect();

  try {
    // Bug 10 fix: always use the authenticated user's ID — prevents applying on behalf of others
    const employee_id = req.user?.id;
    const { leave_type, start_date, end_date, notes } = req.body;

    // Validate required fields
    if (!employee_id || !leave_type || !start_date || !end_date) {
      return res.status(400).json({
        success: false,
        message: "leave_type, start_date, and end_date are required",
      });
    }

    // Validate dates
    const start = new Date(start_date);
    const end = new Date(end_date);

    if (start > end) {
      return res.status(400).json({
        success: false,
        message: "Start date cannot be after end date",
      });
    }

    if (start < new Date().setHours(0, 0, 0, 0)) {
      return res.status(400).json({
        success: false,
        message: "Cannot apply for leave in the past",
      });
    }

    // Validate leave_type early, before any DB queries
    const BALANCE_COL = { sick: "sick_leave", earned: "earned_leave", optional: "optional_holiday" };
    const balanceCol = BALANCE_COL[leave_type];
    const isLOP = leave_type === "lop";
    if (!balanceCol && !isLOP) {
      return res.status(400).json({
        success: false,
        message: `Invalid leave type '${leave_type}'. Allowed: sick, earned, optional, lop`,
      });
    }

    await client.query("BEGIN");

    // Check if employee exists
    const employeeCheck = await client.query(
      "SELECT employee_id FROM employees WHERE employee_id = $1",
      [employee_id]
    );

    if (employeeCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Employee not found",
      });
    }

    //check shift is present on applying dates
    const shiftCheckQuery = `SELECT TO_CHAR(date, 'YYYY-MM-DD') AS date
      FROM schedule_details
      WHERE employee_id = $1
        AND date BETWEEN $2 AND $3
      ORDER BY date;
      `;

    const shiftCheck = await client.query(shiftCheckQuery, [
      employee_id,
      start_date,
      end_date,
    ]);
    // console.log(shiftCheck.rows);

    if (shiftCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Employee has no shifts between the selected dates",
      });
    }

    //Partial shifts (ex: applying 3 days leave but has shift only on 1 day)
    // Build full date range
    const leaveDates = [];

    while (start <= end) {
      leaveDates.push(start.toISOString().split("T")[0]);
      start.setDate(start.getDate() + 1);
    }
    // console.log(leaveDates);

    // Extract shift dates
    const shiftDates = shiftCheck.rows.map((r) => r.date);
    // console.log(shiftDates);

    // Find dates without shifts
    const missingDates = leaveDates.filter((d) => !shiftDates.includes(d));
    // console.log(missingDates);

    if (missingDates.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: `Employee has shift only on: ${shiftDates.join(", ")}. Choose Correct Dates`,
        // message: `Employee has shift only on: ${shiftDates.join(
        //   ", "
        // )}. No shifts on: ${missingDates.join(", ")}`,
      });
    }

    // Check for overlapping leaves
    const overlapCheck = await client.query(
      `SELECT leave_id FROM leaves
       WHERE employee_id = $1
       AND status IN ('pending', 'approved')
       AND (start_date, end_date) OVERLAPS ($2::date, $3::date)`,
      [employee_id, start_date, end_date]
    );

    if (overlapCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "You already have a leave application for this period",
      });
    }

    // LOP has no balance — skip balance check
    if (!isLOP) {
      const requestedDays = Math.ceil(
        (new Date(end_date) - new Date(start_date)) / (1000 * 60 * 60 * 24) + 1
      );

      const balRes = await client.query(
        `SELECT ${balanceCol} FROM leave_balance WHERE employee_id = $1`,
        [employee_id]
      );

      const available = balRes.rows.length > 0 ? Number(balRes.rows[0][balanceCol]) : 0;
      if (available < requestedDays) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Insufficient leave balance. You have ${available} day(s) of ${leave_type} leave remaining, but requested ${requestedDays} day(s).`,
        });
      }
    }

    // Insert leave application
    const query = `
      INSERT INTO leaves (employee_id, leave_type, start_date, end_date, notes)
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const result = await client.query(query, [
      employee_id,
      leave_type,
      start_date,
      end_date,
      notes,
    ]);

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Leave application submitted successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error applying for leave:", error);
    res.status(500).json({
      success: false,
      message: "Error applying for leave",
    });
  } finally {
    client.release();
  }
};

export const updateLeaveStatus = async (req, res) => {
  const client = await pool.connect();

  try {
    const { leaveId } = req.params;
    const { status, admin_notes } = req.body;

    if (!status || !["approved", "rejected", "cancelled"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Valid status (approved/rejected/cancelled) is required",
      });
    }

    await client.query("BEGIN");

    // Check if leave exists
    const leaveCheck = await client.query(
      `SELECT l.*, e.first_name, e.last_name 
       FROM leaves l 
       LEFT JOIN employees e ON l.employee_id = e.employee_id 
       WHERE l.leave_id = $1`,
      [leaveId]
    );

    if (leaveCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Leave application not found",
      });
    }

    const leave = leaveCheck.rows[0];

    // Check if leave is already processed
    if (leave.status !== "pending") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: `Leave application is already ${leave.status}`,
      });
    }

    // Update leave status
    const query = `
      UPDATE leaves
      SET status = $1,
          updated_at = CURRENT_TIMESTAMP
      WHERE leave_id = $2
      RETURNING *
    `;

    const result = await client.query(query, [status, leaveId]);

    // Deduct leave balance when approving (LOP has no balance to deduct)
    if (status === "approved") {
      const BALANCE_COL = { sick: "sick_leave", earned: "earned_leave", optional: "optional_holiday" };
      const balanceCol = BALANCE_COL[leave.leave_type];
      const isLOP = leave.leave_type === "lop";

      if (!balanceCol && !isLOP) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Cannot approve: unrecognised leave type '${leave.leave_type}'. Allowed: sick, earned, optional, lop.`,
        });
      }

      if (!isLOP) {
        const leaveDays = Math.ceil(
          (new Date(leave.end_date) - new Date(leave.start_date)) / (1000 * 60 * 60 * 24) + 1
        );

        await client.query(
          `INSERT INTO leave_balance (employee_id, sick_leave, earned_leave, optional_holiday, year)
           VALUES ($1, 12, 15, 2, EXTRACT(YEAR FROM CURRENT_DATE)::int)
           ON CONFLICT (employee_id) DO NOTHING`,
          [leave.employee_id]
        );

        const balCheck = await client.query(
          `SELECT ${balanceCol} FROM leave_balance WHERE employee_id = $1`,
          [leave.employee_id]
        );
        const available = Number(balCheck.rows[0]?.[balanceCol] ?? 0);
        if (available < leaveDays) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: `Insufficient ${leave.leave_type} leave balance for ${leave.first_name} ${leave.last_name}. Available: ${available} day(s), Required: ${leaveDays} day(s).`,
          });
        }

        await client.query(
          `UPDATE leave_balance SET ${balanceCol} = ${balanceCol} - $1, updated_at = CURRENT_TIMESTAMP
           WHERE employee_id = $2`,
          [leaveDays, leave.employee_id]
        );
      }
    }

    await client.query("COMMIT");

    res.json({
      success: true,
      message: `Leave application ${status} successfully`,
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating leave status:", error);
    res.status(500).json({
      success: false,
      message: "Error updating leave status",
    });
  } finally {
    client.release();
  }
};

export const cancelLeave = async (req, res) => {
  try {
    const { leaveId } = req.params;
    const employeeId = req.user?.id; // from authenticateToken middleware

    if (!employeeId) {
      return res.status(401).json({ success: false, message: "Unauthorised" });
    }

    // Check if leave exists and belongs to employee
    const leaveCheck = await pool.query(
      "SELECT * FROM leaves WHERE leave_id = $1 AND employee_id = $2",
      [leaveId, employeeId]
    );

    if (leaveCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message:
          "Leave application not found or you are not authorized to cancel this leave",
      });
    }

    const leave = leaveCheck.rows[0];

    // Check if leave can be cancelled
    if (leave.status !== "pending") {
      return res.status(400).json({
        success: false,
        message: `Cannot cancel leave that is already ${leave.status}`,
      });
    }

    // Check if start date is in future
    if (new Date(leave.start_date) <= new Date()) {
      return res.status(400).json({
        success: false,
        message: "Cannot cancel leave that has already started",
      });
    }

    // Update leave status to cancelled
    const query = `
      UPDATE leaves 
      SET status = 'cancelled', 
          updated_at = CURRENT_TIMESTAMP
      WHERE leave_id = $1
      RETURNING *
    `;

    const result = await pool.query(query, [leaveId]);

    res.json({
      success: true,
      message: "Leave application cancelled successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error cancelling leave:", error);
    res.status(500).json({
      success: false,
      message: "Error cancelling leave",
    });
  }
};

export const getLeaveStats = async (req, res) => {
  try {
    const { employeeId } = req.params;
    const currentYear = new Date().getFullYear();

    const query = `
      SELECT 
        leave_type,
        COUNT(*) as total_applications,
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) as approved_count,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending_count,
        SUM(CASE WHEN status = 'rejected' THEN 1 ELSE 0 END) as rejected_count,
        SUM(CASE WHEN status = 'approved' THEN (end_date - start_date + 1) ELSE 0 END) as total_approved_days
      FROM leaves 
      WHERE employee_id = $1 
        AND EXTRACT(YEAR FROM start_date) = $2
      GROUP BY leave_type
    `;

    const result = await pool.query(query, [employeeId, currentYear]);

    const stats = {
      byType: result.rows,
      currentYear,
      summary: {
        totalApplications: result.rows.reduce(
          (sum, row) => sum + parseInt(row.total_applications),
          0
        ),
        totalApproved: result.rows.reduce(
          (sum, row) => sum + parseInt(row.approved_count),
          0
        ),
        totalPending: result.rows.reduce(
          (sum, row) => sum + parseInt(row.pending_count),
          0
        ),
        totalRejected: result.rows.reduce(
          (sum, row) => sum + parseInt(row.rejected_count),
          0
        ),
        totalDays: result.rows.reduce(
          (sum, row) => sum + parseInt(row.total_approved_days || 0),
          0
        ),
      },
    };

    res.json({
      success: true,
      data: stats,
    });
  } catch (error) {
    console.error("Error fetching leave stats:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching leave statistics",
    });
  }
};

export const getLeavesByStatus = async (req, res) => {
  try {
    const { status } = req.params;
    const validStatuses = ["pending", "approved", "rejected", "cancelled"];

    if (!validStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message:
          "Invalid status. Must be one of: pending, approved, rejected, cancelled",
      });
    }

    const query = `
      SELECT 
        l.*,
        e.first_name,
        e.last_name,
        e.designation,
        e.department,
        e.employee_id
      FROM leaves l
      LEFT JOIN employees e ON l.employee_id = e.employee_id
      WHERE l.status = $1
      ORDER BY l.created_at DESC
    `;

    const result = await pool.query(query, [status]);

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching leaves by status:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching leaves",
    });
  }
};

export const getUpcomingLeaves = async (req, res) => {
  try {
    const { department } = req.query;
    // Sanitize days: integer between 1 and 365, default 30
    const days = Math.min(365, Math.max(1, parseInt(req.query.days) || 30));

    let query = "";
    let queryParams = [];

    if (department) {
      query = `
        SELECT
          l.*,
          e.first_name,
          e.last_name,
          e.designation,
          e.department,
          e.employee_id
        FROM leaves l
        LEFT JOIN employees e ON l.employee_id = e.employee_id
        WHERE l.status = 'approved'
          AND l.start_date BETWEEN CURRENT_DATE AND CURRENT_DATE + ($1 * INTERVAL '1 day')
          AND e.department = $2
        ORDER BY l.start_date ASC
      `;
      queryParams.push(days, department);
    } else {
      query = `
        SELECT
          l.*,
          e.first_name,
          e.last_name,
          e.designation,
          e.department,
          e.employee_id
        FROM leaves l
        LEFT JOIN employees e ON l.employee_id = e.employee_id
        WHERE l.status = 'approved'
          AND l.start_date BETWEEN CURRENT_DATE AND CURRENT_DATE + ($1 * INTERVAL '1 day')
        ORDER BY l.start_date ASC
      `;
      queryParams.push(days);
    }

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching upcoming leaves:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching upcoming leaves",
    });
  }
};

// ── Employee: get own leave balance ────────────────────────────────────────
export const getMyLeaveBalance = async (req, res) => {
  const employee_id = req.user?.id;
  try {
    await pool.query(
      `INSERT INTO leave_balance (employee_id, sick_leave, earned_leave, optional_holiday, year)
       VALUES ($1, 12, 15, 2, EXTRACT(YEAR FROM CURRENT_DATE)::int)
       ON CONFLICT (employee_id) DO NOTHING`,
      [employee_id]
    );

    const result = await pool.query(
      `SELECT lb.balance_id, lb.employee_id, lb.sick_leave, lb.earned_leave, lb.optional_holiday, lb.year, lb.updated_at,
              COALESCE(SUM(CASE WHEN l.leave_type='sick'     AND l.status='approved' AND EXTRACT(YEAR FROM l.start_date)=lb.year THEN (l.end_date - l.start_date + 1) ELSE 0 END),0) AS sl_used,
              COALESCE(SUM(CASE WHEN l.leave_type='earned'   AND l.status='approved' AND EXTRACT(YEAR FROM l.start_date)=lb.year THEN (l.end_date - l.start_date + 1) ELSE 0 END),0) AS el_used,
              COALESCE(SUM(CASE WHEN l.leave_type='optional' AND l.status='approved' AND EXTRACT(YEAR FROM l.start_date)=lb.year THEN (l.end_date - l.start_date + 1) ELSE 0 END),0) AS oh_used
       FROM leave_balance lb
       LEFT JOIN leaves l ON l.employee_id = lb.employee_id
       WHERE lb.employee_id = $1
       GROUP BY lb.balance_id, lb.employee_id, lb.sick_leave, lb.earned_leave, lb.optional_holiday, lb.year, lb.updated_at`,
      [employee_id]
    );

    res.json({ success: true, data: result.rows[0] || null });
  } catch (error) {
    console.error("getMyLeaveBalance error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch leave balance" });
  }
};

// ── Admin: credit annual leaves to all employees ───────────────────────────
// Call this at the start of each year (or any time HR wants to reset/grant leaves)
export const creditLeavesToAll = async (req, res) => {
  const { sick_leave = 12, earned_leave = 15, optional_holiday = 2, year } = req.body;
  const targetYear = year || new Date().getFullYear();

  if (Number(sick_leave) < 0 || Number(earned_leave) < 0 || Number(optional_holiday) < 0) {
    return res.status(400).json({ success: false, message: "Leave values cannot be negative" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    // Bug 12 fix: only credit active employees
    const employees = await client.query(`SELECT employee_id FROM employees WHERE is_active = TRUE`);
    let credited = 0;
    for (const emp of employees.rows) {
      await client.query(
        `INSERT INTO leave_balance (employee_id, sick_leave, earned_leave, optional_holiday, year, updated_at)
         VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
         ON CONFLICT (employee_id)
         DO UPDATE SET sick_leave=$2, earned_leave=$3, optional_holiday=$4, year=$5, updated_at=CURRENT_TIMESTAMP`,
        [emp.employee_id, sick_leave, earned_leave, optional_holiday, targetYear]
      );
      credited++;
    }
    await client.query("COMMIT");
    res.json({ success: true, message: `Leaves credited to ${credited} employees for ${targetYear}`, credited });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("creditLeavesToAll error:", error);
    res.status(500).json({ success: false, message: "Failed to credit leaves" });
  } finally {
    client.release();
  }
};

// ── Admin: credit leaves to one specific employee ──────────────────────────
export const creditLeavesToEmployee = async (req, res) => {
  const { employee_id, sick_leave, earned_leave, optional_holiday, year } = req.body;
  if (!employee_id) return res.status(400).json({ success: false, message: "employee_id is required" });
  if (Number(sick_leave) < 0 || Number(earned_leave) < 0 || Number(optional_holiday) < 0) {
    return res.status(400).json({ success: false, message: "Leave values cannot be negative" });
  }
  const targetYear = year || new Date().getFullYear();
  try {
    const result = await pool.query(
      `INSERT INTO leave_balance (employee_id, sick_leave, earned_leave, optional_holiday, year, updated_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       ON CONFLICT (employee_id)
       DO UPDATE SET sick_leave=$2, earned_leave=$3, optional_holiday=$4, year=$5, updated_at=CURRENT_TIMESTAMP
       RETURNING *`,
      [employee_id, sick_leave ?? 12, earned_leave ?? 15, optional_holiday ?? 2, targetYear]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("creditLeavesToEmployee error:", error);
    res.status(500).json({ success: false, message: "Failed to credit leaves" });
  }
};
