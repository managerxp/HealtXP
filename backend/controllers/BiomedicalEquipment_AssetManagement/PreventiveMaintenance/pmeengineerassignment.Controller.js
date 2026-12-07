import pool from "../../../config/database.js";
import { PM_ASSIGNMENT_WINDOW_DAYS } from "../../../config/constants.js";


export const getAllAssignments = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    const result = await pool.query(`
      SELECT
        a.assignment_id,
        a.schedule_id,
        a.engineer_id,

        NULLIF(CONCAT(e.first_name, ' ', e.last_name), ' ') AS engineer_name,

        a.vendor_id,
        v.vendor_name AS vendor_name,

        to_char(a.planned_visit_date, 'YYYY-MM-DD') AS planned_visit_date,
        to_char(a.assignment_date, 'YYYY-MM-DD') AS assignment_date,

        a.assignment_status,
        a.is_active,
        a.remarks,
        a.created_by,
        a.created_at,
        a.updated_by,
        a.updated_at,

        am.asset_name,
        mf.frequency_name,
        to_char(ms.next_pm_date, 'YYYY-MM-DD') AS next_pm_date

      FROM maintenance_engineer_assignment a
      LEFT JOIN maintenance_schedule ms ON ms.schedule_id = a.schedule_id
      LEFT JOIN asset_master am ON am.asset_id = ms.asset_id
      LEFT JOIN maintenance_frequency_master mf ON mf.frequency_id = ms.frequency_id
      LEFT JOIN employees e ON e.employee_id = a.engineer_id
      LEFT JOIN vendor_master v ON v.vendor_id = a.vendor_id
      WHERE a.hospital_id = $1
      ORDER BY a.assignment_id DESC
    `, [hospital_id]);

    res.status(200).json(result.rows);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Failed to fetch assignments" });
  }
};

export const assignEngineer = async (req, res) => {
  const client = await pool.connect();

  try {
    const hospital_id = req.user?.hospital_id;

    const {
      schedule_id,
      engineer_id,
      vendor_id,
      planned_visit_date,
      remarks
    } = req.body;

    const created_by = req.user?.id;

    if (!schedule_id || !planned_visit_date)
      return res.status(400).json({ error: "Required fields missing" });

    if (!engineer_id && !vendor_id)
      return res.status(400).json({ error: "Engineer or Vendor required" });

    if (engineer_id && vendor_id)
      return res.status(400).json({
        error: "Select either Engineer or Vendor, not both"
      });

    await client.query("BEGIN");

    const scheduleRes = await client.query(`
      SELECT next_pm_date
      FROM maintenance_schedule
      WHERE schedule_id = $1
        AND hospital_id = $2
        AND is_active = TRUE
    `, [schedule_id, hospital_id]);

    if (scheduleRes.rowCount === 0) {
      throw new Error("Invalid or inactive PM schedule");
    }

    const nextPMDate = new Date(scheduleRes.rows[0].next_pm_date);
    nextPMDate.setHours(0, 0, 0, 0);

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const windowStart = new Date(nextPMDate);
    windowStart.setDate(windowStart.getDate() - PM_ASSIGNMENT_WINDOW_DAYS);

    if (today < windowStart) {
      throw new Error(
        `Engineer can be assigned only within ${PM_ASSIGNMENT_WINDOW_DAYS} days before PM due date`
      );
    }

    if (today > nextPMDate) {
      throw new Error("PM is overdue. Cannot assign engineer.");
    }

    const inProgress = await client.query(`
      SELECT 1
      FROM maintenance_log
      WHERE schedule_id = $1
      LIMIT 1
    `, [schedule_id]);

    if (inProgress.rowCount > 0) {
      throw new Error("PM already in progress. Assignment not allowed.");
    }

    await client.query(`
      UPDATE maintenance_engineer_assignment
      SET
        is_active = FALSE,
        assignment_status = 'Reassigned',
        updated_by = $1,
        updated_at = NOW()
      WHERE schedule_id = $2
        AND hospital_id = $3
        AND is_active = TRUE
    `, [created_by, schedule_id, hospital_id]);

    await client.query(`
      INSERT INTO maintenance_engineer_assignment
      (
        hospital_id,
        schedule_id,
        engineer_id,
        vendor_id,
        planned_visit_date,
        remarks,
        assignment_status,
        is_active,
        created_by
      )
      VALUES ($1,$2,$3,$4,$5,$6,'Assigned',TRUE,$7)
    `, [
      hospital_id,
      schedule_id,
      engineer_id || null,
      vendor_id || null,
      planned_visit_date,
      remarks || null,
      created_by
    ]);

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Engineer assigned successfully"
    });

  } catch (err) {
    await client.query("ROLLBACK");
    if (err.code) {
      console.error("assignEngineer DB error:", err);
      return res.status(500).json({ error: "Internal server error" });
    }
    return res.status(400).json({ error: err.message || "Assignment failed" });
  } finally {
    client.release();
  }
};

export const updateAssignment = async (req, res) => {
  const { id } = req.params;
  const { planned_visit_date, remarks } = req.body;
  const updated_by = req.user?.id;
  const hospital_id = req.user?.hospital_id;

  try {
    const result = await pool.query(`
      UPDATE maintenance_engineer_assignment
      SET
        planned_visit_date = COALESCE($1, planned_visit_date),
        remarks = COALESCE($2, remarks),
        updated_by = $3,
        updated_at = NOW()
      WHERE assignment_id = $4
        AND hospital_id = $5
        AND is_active = TRUE
    `, [
      planned_visit_date || null,
      remarks || null,
      updated_by || null,
      id,
      hospital_id
    ]);

    if (!result.rowCount)
      return res.status(404).json({ error: "Assignment not found or inactive" });

    res.json({ message: "Assignment updated" });
  } catch (err) {
    console.error("updateAssignment error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const toggleAssignmentStatus = async (req, res) => {
  const { id } = req.params;
  const { is_active } = req.body;
  const updated_by = req.user?.id;
  const hospital_id = req.user?.hospital_id;

  if (typeof is_active !== "boolean") {
    return res.status(400).json({ error: "is_active must be a boolean" });
  }

  try {
    const result = await pool.query(`
      UPDATE maintenance_engineer_assignment
      SET
        is_active = $1,
        updated_by = $2,
        updated_at = NOW()
      WHERE assignment_id = $3
        AND hospital_id = $4
      RETURNING assignment_status
    `, [is_active, updated_by || null, id, hospital_id]);

    if (!result.rowCount)
      return res.status(404).json({ error: "Assignment not found" });

    res.status(200).json({
      message: `Assignment ${is_active ? "activated" : "deactivated"}`
    });
  } catch {
    res.status(500).json({ error: "Status update failed" });
  }
};

export const deleteAssignment = async (req, res) => {
  const { id } = req.params;
  const updated_by = req.user?.id;
  const hospital_id = req.user?.hospital_id;

  try {
    const result = await pool.query(`
      UPDATE maintenance_engineer_assignment
      SET is_active = FALSE,
          assignment_status = 'Cancelled',
          updated_by = $1,
          updated_at = NOW()
      WHERE assignment_id = $2
        AND hospital_id = $3
    `, [updated_by || null, id, hospital_id]);

    if (!result.rowCount)
      return res.status(404).json({ error: "Assignment not found" });

    res.status(200).json({ message: "Assignment removed" });
  } catch {
    res.status(500).json({ error: "Delete failed" });
  }
};
