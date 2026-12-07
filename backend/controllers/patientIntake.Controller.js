import pool from "../config/database.js";

// Create a new patient intake form
export const createPatientIntakeForm = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      patient_id,
      case_sheet_id,
      form_data,
      added_by
    } = req.body;

    // Validation
    if (!patient_id || !form_data) {
      return res.status(400).json({
        success: false,
        message: "Patient ID and form data are required"
      });
    }

    await client.query('BEGIN');

    // Check if patient exists
    const patientCheck = await client.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patient_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    // Check if case sheet exists (if provided)
    if (case_sheet_id) {
      const caseSheetCheck = await client.query(
        'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
        [case_sheet_id]
      );

      if (caseSheetCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Case sheet not found"
        });
      }
    }

    // Check if employee exists (if added_by provided)
    if (added_by) {
      const employeeCheck = await client.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1',
        [added_by]
      );

      if (employeeCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Employee not found"
        });
      }
    }

    // Insert new intake form
    const result = await client.query(
      `INSERT INTO patient_intake_forms 
       (patient_id, case_sheet_id, form_data, added_by) 
       VALUES ($1, $2, $3, $4) 
       RETURNING *`,
      [patient_id, case_sheet_id || null, form_data, added_by || null]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: "Patient intake form created successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error creating patient intake form:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get all intake forms for a patient
export const getPatientIntakeForms = async (req, res) => {
  try {
    const { patient_id } = req.params;

    const result = await pool.query(
      `SELECT 
        pif.*,
        p.first_name,
        p.last_name,
        e.first_name as added_by_first_name,
        e.last_name as added_by_last_name
       FROM patient_intake_forms pif
       LEFT JOIN patients p ON pif.patient_id = p.patient_id
       LEFT JOIN employees e ON pif.added_by = e.employee_id
       WHERE pif.patient_id = $1
       ORDER BY pif.submitted_at DESC`,
      [patient_id]
    );

    res.json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Error fetching patient intake forms:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get single intake form by ID
export const getIntakeFormById = async (req, res) => {
  try {
    const { intake_id } = req.params;

    const result = await pool.query(
      `SELECT 
        pif.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        e.first_name as added_by_first_name,
        e.last_name as added_by_last_name
       FROM patient_intake_forms pif
       LEFT JOIN patients p ON pif.patient_id = p.patient_id
       LEFT JOIN employees e ON pif.added_by = e.employee_id
       WHERE pif.intake_id = $1`,
      [intake_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Intake form not found"
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error fetching intake form:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Update patient intake form
export const updatePatientIntakeForm = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { intake_id } = req.params;
    const {
      case_sheet_id,
      form_data,
      added_by
    } = req.body;

    await client.query('BEGIN');

    // Check if intake form exists
    const existingForm = await client.query(
      'SELECT * FROM patient_intake_forms WHERE intake_id = $1',
      [intake_id]
    );

    if (existingForm.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Intake form not found"
      });
    }

    // Check if case sheet exists (if provided)
    if (case_sheet_id) {
      const caseSheetCheck = await client.query(
        'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
        [case_sheet_id]
      );

      if (caseSheetCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Case sheet not found"
        });
      }
    }

    // Check if employee exists (if added_by provided)
    if (added_by) {
      const employeeCheck = await client.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1',
        [added_by]
      );

      if (employeeCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Employee not found"
        });
      }
    }

    // Update intake form
    const result = await client.query(
      `UPDATE patient_intake_forms 
       SET case_sheet_id = COALESCE($1, case_sheet_id),
           form_data = COALESCE($2, form_data),
           added_by = COALESCE($3, added_by),
           submitted_at = CASE WHEN $2 IS NOT NULL THEN CURRENT_TIMESTAMP ELSE submitted_at END
       WHERE intake_id = $4
       RETURNING *`,
      [case_sheet_id, form_data, added_by, intake_id]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Patient intake form updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error updating patient intake form:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Delete patient intake form
export const deletePatientIntakeForm = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { intake_id } = req.params;

    await client.query('BEGIN');

    // Check if intake form exists
    const existingForm = await client.query(
      'SELECT * FROM patient_intake_forms WHERE intake_id = $1',
      [intake_id]
    );

    if (existingForm.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Intake form not found"
      });
    }

    // Delete the intake form
    await client.query(
      'DELETE FROM patient_intake_forms WHERE intake_id = $1',
      [intake_id]
    );

    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Patient intake form deleted successfully"
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error deleting patient intake form:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get intake forms with filtering and pagination
export const getIntakeFormsWithFilters = async (req, res) => {
  try {
    const {
      patient_id,
      case_sheet_id,
      added_by,
      start_date,
      end_date,
      page = 1,
      limit = 10
    } = req.query;

    let query = `
      SELECT 
        pif.*,
        p.first_name,
        p.last_name,
        e.first_name as added_by_first_name,
        e.last_name as added_by_last_name
      FROM patient_intake_forms pif
      LEFT JOIN patients p ON pif.patient_id = p.patient_id
      LEFT JOIN employees e ON pif.added_by = e.employee_id
      WHERE 1=1
    `;
    
    const queryParams = [];
    let paramCount = 0;

    if (patient_id) {
      paramCount++;
      query += ` AND pif.patient_id = $${paramCount}`;
      queryParams.push(patient_id);
    }

    if (case_sheet_id) {
      paramCount++;
      query += ` AND pif.case_sheet_id = $${paramCount}`;
      queryParams.push(case_sheet_id);
    }

    if (added_by) {
      paramCount++;
      query += ` AND pif.added_by = $${paramCount}`;
      queryParams.push(added_by);
    }

    if (start_date) {
      paramCount++;
      query += ` AND DATE(pif.submitted_at) >= $${paramCount}`;
      queryParams.push(start_date);
    }

    if (end_date) {
      paramCount++;
      query += ` AND DATE(pif.submitted_at) <= $${paramCount}`;
      queryParams.push(end_date);
    }

    // Count total records for pagination
    const countQuery = `SELECT COUNT(*) FROM (${query}) as count_query`;
    const countResult = await pool.query(countQuery, queryParams);
    const totalCount = parseInt(countResult.rows[0].count);

    // Add pagination and ordering
    query += ` ORDER BY pif.submitted_at DESC LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    
    const offset = (page - 1) * limit;
    queryParams.push(parseInt(limit), offset);

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: Math.ceil(totalCount / limit),
        total_records: totalCount,
        has_next: page < Math.ceil(totalCount / limit),
        has_prev: page > 1
      }
    });

  } catch (error) {
    console.error("Error fetching intake forms with filters:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};