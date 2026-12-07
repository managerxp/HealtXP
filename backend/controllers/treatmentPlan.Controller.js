import pool from "../config/database.js";

//create treatment plan
export const createTreatmentPlan = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      casesheet_id,
      category,
      details,
      start_date,
      end_date,
      assigned_to,
      diagnosis,
      priority = 'normal',
      procedures,
      medications_notes,
      status = 'active',
      created_by
    } = req.body;

    if (!casesheet_id || !created_by) {
      return res.status(400).json({
        success: false,
        message: "Casesheet ID and created by are required"
      });
    }

    await client.query('BEGIN');

    // FIX: Convert to proper JSON strings for JSONB columns
    const query = `
      INSERT INTO treatment_plans (
        casesheet_id, category, details, start_date, end_date, 
        assigned_to, diagnosis, priority, procedures, medications_notes, 
        status, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *
    `;

    const values = [
      casesheet_id,
      category,
      details,
      start_date,
      end_date,
      assigned_to,
      diagnosis,
      priority,
      JSON.stringify(procedures || []), // Convert array to JSON string
      JSON.stringify(medications_notes || {}), // Convert object to JSON string
      status,
      created_by
    ];

    console.log('VALUES WITH JSON.stringify:', values);

    const result = await client.query(query, values);
    
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: "Treatment plan created successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error creating treatment plan:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get all  treatment plans with pagination and filtering
export const getAllTreatmentPlans = async (req, res) => {
  try {
    const query = `
      SELECT 
        tp.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as assigned_first_name, 
        e.last_name as assigned_last_name
      FROM treatment_plans tp
      LEFT JOIN casesheets cs ON tp.casesheet_id = cs.casesheet_id
      LEFT JOIN patients p ON cs.patient_id = p.patient_id
      LEFT JOIN employees e ON tp.assigned_to = e.employee_id
      ORDER BY tp.created_at DESC
    `;

    const result = await pool.query(query);
    
    res.json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: 1,
        totalPages: 1,
        totalCount: result.rows.length,
        hasNext: false,
        hasPrev: false
      }
    });

  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({
      success: false,
      message: "Server error"
    });
  }
};

//get treatment plan by id
export const getTreatmentPlanById = async (req, res) => {
  try {
    const { id } = req.params;

    // First, check if treatment plan exists with simple query
    const checkQuery = `SELECT * FROM treatment_plans WHERE plan_id = $1`;
    const checkResult = await pool.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Treatment plan not found"
      });
    }

    // If it exists, try to get full data with LEFT JOINs
    const query = `
      SELECT 
        tp.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as assigned_first_name,
        e.last_name as assigned_last_name
      FROM treatment_plans tp
      LEFT JOIN casesheets cs ON tp.casesheet_id = cs.casesheet_id
      LEFT JOIN patients p ON cs.patient_id = p.patient_id
      LEFT JOIN employees e ON tp.assigned_to = e.employee_id
      WHERE tp.plan_id = $1
    `;

    const result = await pool.query(query, [id]);

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error fetching treatment plan:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//update treatment plan
export const updateTreatmentPlan = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const {
      category,
      details,
      start_date,
      end_date,
      assigned_to,
      diagnosis,
      priority,
      procedures,
      medications_notes,
      status
    } = req.body;

    // Check if treatment plan exists
    const checkQuery = 'SELECT * FROM treatment_plans WHERE plan_id = $1';
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Treatment plan not found"
      });
    }

    await client.query('BEGIN');

    // Build dynamic update query
    const updateFields = [];
    const values = [];
    let paramCount = 0;

    const fieldMappings = {
      category,
      details,
      start_date,
      end_date,
      assigned_to,
      diagnosis,
      priority,
      procedures,
      medications_notes,
      status
    };

    Object.keys(fieldMappings).forEach(field => {
      if (fieldMappings[field] !== undefined) {
        paramCount++;
        
        // FIX: Handle JSONB fields with JSON.stringify()
        if (field === 'procedures' || field === 'medications_notes') {
          updateFields.push(`${field} = $${paramCount}::jsonb`);
          // Convert to JSON string for JSONB columns
          if (field === 'procedures') {
            values.push(JSON.stringify(fieldMappings[field] || []));
          } else {
            values.push(JSON.stringify(fieldMappings[field] || {}));
          }
        } else {
          updateFields.push(`${field} = $${paramCount}`);
          values.push(fieldMappings[field]);
        }
      }
    });

    // Always update updated_at timestamp
    paramCount++;
    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    
    // Add the WHERE clause parameter
    values.push(id);

    const updateQuery = `
      UPDATE treatment_plans 
      SET ${updateFields.join(', ')}
      WHERE plan_id = $${paramCount}
      RETURNING *
    `;

    console.log("Update Query:", updateQuery);
    console.log("Values:", values);

    const result = await client.query(updateQuery, values);
    
    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Treatment plan updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error updating treatment plan:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

//delete treatment plan
export const deleteTreatmentPlan = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    // Check if treatment plan exists
    const checkQuery = 'SELECT * FROM treatment_plans WHERE plan_id = $1';
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Treatment plan not found"
      });
    }

    // Delete treatment plan
    const deleteQuery = 'DELETE FROM treatment_plans WHERE plan_id = $1 RETURNING *';
    const result = await client.query(deleteQuery, [id]);
    
    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Treatment plan deleted successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error deleting treatment plan:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get treatment plans by patient ID
export const getTreatmentPlansByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { status } = req.query;

    let query = `
      SELECT 
        tp.*,
        cs.casesheet_id,
        a.appointment_id,
        e.first_name as assigned_first_name,
        e.last_name as assigned_last_name
      FROM treatment_plans tp
      INNER JOIN casesheets cs ON tp.casesheet_id = cs.casesheet_id
      INNER JOIN appointments a ON cs.appointment_id = a.appointment_id
      LEFT JOIN employees e ON tp.assigned_to = e.employee_id
      WHERE cs.patient_id = $1
    `;

    const queryParams = [patientId];

    if (status) {
      query += ` AND tp.status = $2`;
      queryParams.push(status);
    }

    query += ` ORDER BY tp.created_at DESC`;

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching patient treatment plans:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get treatment plans by casesheet ID
export const getTreatmentPlansByCasesheetId = async (req, res) => {
  try {
    const { casesheetId } = req.params;

    const query = `
      SELECT 
        tp.*,
        e.first_name as assigned_first_name,
        e.last_name as assigned_last_name,
        creator.first_name as creator_first_name,
        creator.last_name as creator_last_name
      FROM treatment_plans tp
      LEFT JOIN employees e ON tp.assigned_to = e.employee_id
      LEFT JOIN employees creator ON tp.created_by = creator.employee_id
      WHERE tp.casesheet_id = $1
      ORDER BY tp.created_at DESC
    `;

    const result = await pool.query(query, [casesheetId]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching casesheet treatment plans:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};