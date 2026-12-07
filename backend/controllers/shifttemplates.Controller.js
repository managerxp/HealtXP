import pool from "../config/database.js";
export const getShiftTemplates = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const result = await pool.query(
      "SELECT * FROM shift_templates WHERE hospital_id = $1",
      [hospital_id],
    );
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const addShiftTemplate = async (req, res) => {
  const { role, name, start_time, end_time, duration_hours } = req.body;
  const { hospital_id } = req.query;
  try {
    // Check if a shift with same role + name already exists
    const check = await pool.query(
      `SELECT * FROM shift_templates WHERE role = $1 AND name = $2 AND hospital_id = $3`,
      [role, name, hospital_id],
    );

    if (check.rows.length > 0) {
      return res.status(400).json({
        error: `Shift "${name}" is already assigned for role "${role}".`,
      });
    }

    // Insert new shift template
    const result = await pool.query(
      `INSERT INTO shift_templates (role, name, start_time, end_time, duration_hours, hospital_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [role, name, start_time, end_time, duration_hours, hospital_id],
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
};

export const updateShiftTemplate = async (req, res) => {
  const { id } = req.params;
  const { hospital_id } = req.query;
  const { role, name, start_time, end_time, duration_hours } = req.body;

  try {
    // Check if another shift with same role + name exists
    const check = await pool.query(
      `SELECT * FROM shift_templates 
       WHERE role = $1 AND name = $2 AND hospital_id = $3 AND template_id <> $4`,
      [role, name, hospital_id, id],
    );

    if (check.rows.length > 0) {
      return res.status(400).json({
        error: `Shift "${name}" is already assigned for role "${role}".`,
      });
    }

    // Update shift template
    const result = await pool.query(
      `UPDATE shift_templates 
       SET role = $1, name = $2, start_time = $3, end_time = $4, duration_hours = $5 
       WHERE template_id = $6 
       RETURNING *`,
      [role, name, start_time, end_time, duration_hours, id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "Shift template not found" });
    }

    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const deleteShiftTemplate = async (req, res) => {
  const { id } = req.params;
  const { hospital_id } = req.query;
  try {
    // Verify the template belongs to the hospital
    const template = await pool.query(
      `SELECT template_id
       FROM shift_templates
       WHERE template_id = $1
       AND hospital_id = $2`,
      [id, hospital_id],
    );

    if (template.rowCount === 0) {
      return res.status(404).json({
        success: false,
        message: "Shift template not found.",
      });
    }

    // Check schedules
    const scheduleUsage = await pool.query(
      `SELECT 1
       FROM schedules
       WHERE template_id = $1
         AND hospital_id = $2
       LIMIT 1`,
      [id, hospital_id],
    );

    if (scheduleUsage.rowCount > 0) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot delete. This shift template is assigned to one or more schedules.",
      });
    }

    // Check schedule details
    const detailUsage = await pool.query(
      `SELECT 1
       FROM schedule_details sd
       JOIN schedules s
         ON s.schedule_id = sd.schedule_id
       WHERE sd.shift_type_id = $1
         AND s.hospital_id = $2
       LIMIT 1`,
      [id, hospital_id],
    );

    if (detailUsage.rowCount > 0) {
      return res.status(400).json({
        success: false,
        message:
          "Cannot delete. This shift template is already used in generated schedules.",
      });
    }

    // Safe to delete
    const result = await pool.query(
      `DELETE FROM shift_templates
       WHERE template_id = $1
       AND hospital_id = $2
       RETURNING *`,
      [id, hospital_id],
    );

    return res.json({
      success: true,
      message: "Shift template deleted successfully.",
      data: result.rows[0],
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

export const getShiftTemplatesByRole = async (req, res) => {
  try {
    const { role } = req.params;
    const {hospital_id} = req.query;

    const query = `
      SELECT template_id, role, name, start_time, end_time, duration_hours 
      FROM shift_templates 
      WHERE role = $1
        AND hospital_id = $2
    `;

    const result = await pool.query(query, [role, hospital_id]);

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ message: "No shift templates found for this role" });
    }

    // Format time in "8AM - 4PM"
    const formatTime = (time) => {
      const date = new Date(`1970-01-01T${time}Z`); // convert to date
      let hours = date.getUTCHours();
      const minutes = date.getUTCMinutes();
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12; // 0 → 12
      return `${hours}${minutes ? `:${minutes}` : ""}${ampm}`;
    };

    const formattedData = result.rows.map((row) => ({
      id: row.template_id,
      role: row.role,
      display: `${row.name} (${formatTime(row.start_time)} - ${formatTime(row.end_time)})`,
      duration_hours: row.duration_hours,
    }));

    res.status(200).json({
      message: "Shift templates fetched successfully",
      templates: formattedData,
    });
  } catch (error) {
    console.error("Error fetching shift templates:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};

export const getShiftTemplatesByID = async (req, res) => {
  try {
    const { id } = req.params;
    const query = `
      SELECT template_id, role, name, start_time, end_time, duration_hours 
      FROM shift_templates 
      WHERE template_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ message: "No shift templates found for this role" });
    }

    // Format time in "8AM - 4PM"
    const formatTime = (time) => {
      const date = new Date(`1970-01-01T${time}Z`); // convert to date
      let hours = date.getUTCHours();
      const minutes = date.getUTCMinutes();
      const ampm = hours >= 12 ? "PM" : "AM";
      hours = hours % 12 || 12; // 0 → 12
      return `${hours}${minutes ? `:${minutes}` : ""}${ampm}`;
    };

    const formattedData = result.rows.map((row) => ({
      id: row.template_id,
      role: row.role,
      display: `${row.name} (${formatTime(row.start_time)} - ${formatTime(row.end_time)})`,
      duration_hours: row.duration_hours,
    }));

    res.status(200).json({
      message: "Shift templates fetched successfully",
      templates: formattedData,
    });
  } catch (error) {
    console.error("Error fetching shift templates:", error);
    res.status(500).json({ message: "Internal server error" });
  }
};
