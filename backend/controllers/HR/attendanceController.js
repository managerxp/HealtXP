import pool from "../../config/database.js";

// ── Admin: mark or upsert attendance for one employee ──────────────────────
export const markAttendance = async (req, res) => {
  const { employee_id, date, status, check_in, check_out, notes, source = "manual", device_id } = req.body;
  const marked_by = req.user?.id ?? null;

  if (!employee_id || !date || !status) {
    return res.status(400).json({ success: false, message: "employee_id, date and status are required" });
  }

  const today = new Date().toISOString().split("T")[0];
  if (date > today) {
    return res.status(400).json({ success: false, message: "Cannot mark attendance for a future date" });
  }

  try {
    const result = await pool.query(
      `INSERT INTO attendance (employee_id, date, status, check_in, check_out, notes, source, device_id, marked_by, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_TIMESTAMP)
       ON CONFLICT (employee_id, date)
       DO UPDATE SET status=$3, check_in=$4, check_out=$5, notes=$6, source=$7, device_id=$8, marked_by=$9, updated_at=CURRENT_TIMESTAMP
       RETURNING *`,
      [employee_id, date, status, check_in || null, check_out || null, notes || null, source, device_id || null, marked_by]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("markAttendance error:", error);
    res.status(500).json({ success: false, message: "Failed to mark attendance" });
  }
};

// ── Admin: bulk mark attendance for a date ─────────────────────────────────
export const bulkMarkAttendance = async (req, res) => {
  const { date, records } = req.body;
  // records: [{ employee_id, status, check_in, check_out, notes }]
  const marked_by = req.user?.id ?? null;

  if (!date || !Array.isArray(records) || records.length === 0) {
    return res.status(400).json({ success: false, message: "date and records[] are required" });
  }

  const today = new Date().toISOString().split("T")[0];
  if (date > today) {
    return res.status(400).json({ success: false, message: "Cannot mark attendance for a future date" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const inserted = [];
    for (const r of records) {
      const row = await client.query(
        `INSERT INTO attendance (employee_id, date, status, check_in, check_out, notes, source, marked_by, updated_at)
         VALUES ($1,$2,$3,$4,$5,$6,'manual',$7,CURRENT_TIMESTAMP)
         ON CONFLICT (employee_id, date)
         DO UPDATE SET status=$3, check_in=$4, check_out=$5, notes=$6, source='manual', marked_by=$7, updated_at=CURRENT_TIMESTAMP
         RETURNING *`,
        [r.employee_id, date, r.status || "Absent", r.check_in || null, r.check_out || null, r.notes || null, marked_by]
      );
      inserted.push(row.rows[0]);
    }
    await client.query("COMMIT");
    res.json({ success: true, data: inserted, count: inserted.length });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("bulkMarkAttendance error:", error);
    res.status(500).json({ success: false, message: "Bulk mark failed" });
  } finally {
    client.release();
  }
};

// ── Employee self check-in (manual or future biometric push) ───────────────
// Biometric devices call this same endpoint with source='biometric' and device_id
export const checkIn = async (req, res) => {
  const employee_id = req.user?.id;
  const { source = "manual", device_id } = req.body;
  const today = new Date().toISOString().split("T")[0];
  const now = new Date().toTimeString().split(" ")[0]; // HH:MM:SS

  try {
    const existing = await pool.query(
      `SELECT * FROM attendance WHERE employee_id=$1 AND date=$2`,
      [employee_id, today]
    );

    if (existing.rows.length > 0 && existing.rows[0].check_in) {
      return res.status(400).json({ success: false, message: "Already checked in today" });
    }

    const status = "Present";
    const result = await pool.query(
      `INSERT INTO attendance (employee_id, date, status, check_in, source, device_id, marked_by, updated_at)
       VALUES ($1,$2,$3,$4,$5,$6,$1,CURRENT_TIMESTAMP)
       ON CONFLICT (employee_id, date)
       DO UPDATE SET check_in=$4, status=$3, source=$5, device_id=$6, updated_at=CURRENT_TIMESTAMP
       RETURNING *`,
      [employee_id, today, status, now, source, device_id || null]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("checkIn error:", error);
    res.status(500).json({ success: false, message: "Check-in failed" });
  }
};

// ── Employee self check-out ────────────────────────────────────────────────
export const checkOut = async (req, res) => {
  const employee_id = req.user?.id;
  const { source = "manual", device_id } = req.body;
  const today = new Date().toISOString().split("T")[0];
  const now = new Date().toTimeString().split(" ")[0];

  try {
    const existing = await pool.query(
      `SELECT * FROM attendance WHERE employee_id=$1 AND date=$2`,
      [employee_id, today]
    );

    if (existing.rows.length === 0 || !existing.rows[0].check_in) {
      return res.status(400).json({ success: false, message: "Not checked in yet" });
    }
    if (existing.rows[0].check_out) {
      return res.status(400).json({ success: false, message: "Already checked out" });
    }

    const result = await pool.query(
      `UPDATE attendance SET check_out=$1, source=$2, device_id=$3, updated_at=CURRENT_TIMESTAMP
       WHERE employee_id=$4 AND date=$5
       RETURNING *`,
      [now, source, device_id || null, employee_id, today]
    );
    res.json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("checkOut error:", error);
    res.status(500).json({ success: false, message: "Check-out failed" });
  }
};

// ── Admin: get attendance for a specific date ──────────────────────────────
export const getAttendanceByDate = async (req, res) => {
  const { date } = req.params;
  try {
    const result = await pool.query(
      `SELECT a.*, e.first_name, e.last_name, e.department, e.designation
       FROM attendance a
       JOIN employees e ON e.employee_id = a.employee_id
       WHERE a.date = $1
       ORDER BY e.first_name`,
      [date]
    );
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getAttendanceByDate error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch attendance" });
  }
};

// ── Admin: get attendance for a specific employee (range) ─────────────────
export const getAttendanceByEmployee = async (req, res) => {
  const { employee_id } = req.params;
  const { from, to } = req.query;
  try {
    let query = `SELECT * FROM attendance WHERE employee_id=$1`;
    const params = [employee_id];
    if (from) { query += ` AND date >= $${params.length + 1}`; params.push(from); }
    if (to)   { query += ` AND date <= $${params.length + 1}`; params.push(to); }
    query += ` ORDER BY date DESC`;
    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getAttendanceByEmployee error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch attendance" });
  }
};

// ── Employee: get own attendance ───────────────────────────────────────────
export const getMyAttendance = async (req, res) => {
  const employee_id = req.user?.id;
  const { from, to, month, year } = req.query;
  try {
    let query = `SELECT * FROM attendance WHERE employee_id=$1`;
    const params = [employee_id];
    if (month && year) {
      query += ` AND EXTRACT(MONTH FROM date)=$${params.length + 1} AND EXTRACT(YEAR FROM date)=$${params.length + 2}`;
      params.push(month, year);
    } else {
      if (from) { query += ` AND date >= $${params.length + 1}`; params.push(from); }
      if (to)   { query += ` AND date <= $${params.length + 1}`; params.push(to); }
    }
    query += ` ORDER BY date DESC`;
    const result = await pool.query(query, params);
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getMyAttendance error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch attendance" });
  }
};

// ── Admin: get monthly summary for all employees ───────────────────────────
export const getMonthlyAttendanceSummary = async (req, res) => {
  const { month, year } = req.query;
  if (!month || !year) {
    return res.status(400).json({ success: false, message: "month and year are required" });
  }
  try {
    const result = await pool.query(
      `SELECT e.employee_id, e.first_name, e.last_name, e.department, e.designation,
              COUNT(a.attendance_id) AS total_days,
              SUM(CASE WHEN a.status='Present'  THEN 1 ELSE 0 END) AS present,
              SUM(CASE WHEN a.status='Absent'   THEN 1 ELSE 0 END) AS absent,
              SUM(CASE WHEN a.status='Late'     THEN 1 ELSE 0 END) AS late,
              SUM(CASE WHEN a.status='Half-day' THEN 0.5 ELSE 0 END) AS half_days,
              SUM(CASE WHEN a.status='On-Leave' THEN 1 ELSE 0 END) AS on_leave
       FROM employees e
       LEFT JOIN attendance a
         ON a.employee_id = e.employee_id
         AND EXTRACT(MONTH FROM a.date) = $1
         AND EXTRACT(YEAR  FROM a.date) = $2
       GROUP BY e.employee_id, e.first_name, e.last_name, e.department, e.designation
       ORDER BY e.first_name`,
      [month, year]
    );
    res.json({ success: true, data: result.rows, count: result.rows.length });
  } catch (error) {
    console.error("getMonthlyAttendanceSummary error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch summary" });
  }
};

// ── Admin: list all employees with today's attendance status ───────────────
export const getTodayAttendance = async (req, res) => {
  const today = new Date().toISOString().split("T")[0];
  try {
    const result = await pool.query(
      `SELECT e.employee_id, e.first_name, e.last_name, e.department, e.designation,
              a.attendance_id, a.status, a.check_in, a.check_out, a.source, a.notes
       FROM employees e
       LEFT JOIN attendance a ON a.employee_id = e.employee_id AND a.date = $1
       ORDER BY e.first_name`,
      [today]
    );
    res.json({ success: true, data: result.rows, count: result.rows.length, date: today });
  } catch (error) {
    console.error("getTodayAttendance error:", error);
    res.status(500).json({ success: false, message: "Failed to fetch today's attendance" });
  }
};
