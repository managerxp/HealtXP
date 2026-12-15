import pool from "../config/database.js";

//create emergency triage record
export const createEmergencyTriage = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      first_name,
      last_name,
      gender,
      reason_for_visit,
      triage_level,
      nursing_notes,
      mode_of_arrival,
      decision_id
    } = req.body;

    // console.log('Received data:', {
    //   first_name,
    //   last_name,
    //   gender,
    //   reason_for_visit,
    //   triage_level,
    //   nursing_notes,
    //   mode_of_arrival,
    //   decision_id
    // });

    // Basic validation
    if (!first_name || !gender || !reason_for_visit || !triage_level ) {
      return res.status(400).json({
        success: false,
        message: "Required fields missing"
      });
    }

    await client.query('BEGIN');

    // Step 1: Create address
    const addressResult = await client.query(
      `INSERT INTO address DEFAULT VALUES RETURNING address_id`
    );
    const address_id = addressResult.rows[0].address_id;

    // Step 2: Create communication
    const communicationResult = await client.query(
      `INSERT INTO communication DEFAULT VALUES RETURNING contact_id`
    );
    const contact_id = communicationResult.rows[0].contact_id;

    // Step 3: Create patient
    const patientResult = await client.query(
      `INSERT INTO patients (
        first_name, last_name, gender, address_id, contact_id
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING patient_id`,
      [first_name.trim(), last_name.trim(), gender.trim(), address_id, contact_id]
    );
    const patient_id = patientResult.rows[0].patient_id;

    // Step 4: Prepare nursing notes
    const guaranteedNursingNotes = {
      vital_signs: {
        heart_rate: 0,
        temperature: 0,
        blood_pressure: "",
        respiratory_rate: 0,
        oxygen_saturation: 0
      },
      severity_level: triage_level || "ESI 1",
      additional_notes: "",
      attended_nurse_id: null,
      preferred_doctors: []
    };

    // Override with actual data if provided
    if (nursing_notes) {
      // Copy vital signs
      if (nursing_notes.vital_signs) {
        if (typeof nursing_notes.vital_signs.heart_rate === 'number') {
          guaranteedNursingNotes.vital_signs.heart_rate = nursing_notes.vital_signs.heart_rate;
        }
        if (typeof nursing_notes.vital_signs.temperature === 'number') {
          guaranteedNursingNotes.vital_signs.temperature = nursing_notes.vital_signs.temperature;
        }
        if (typeof nursing_notes.vital_signs.blood_pressure === 'string') {
          guaranteedNursingNotes.vital_signs.blood_pressure = nursing_notes.vital_signs.blood_pressure;
        }
        if (typeof nursing_notes.vital_signs.respiratory_rate === 'number') {
          guaranteedNursingNotes.vital_signs.respiratory_rate = nursing_notes.vital_signs.respiratory_rate;
        }
        if (typeof nursing_notes.vital_signs.oxygen_saturation === 'number') {
          guaranteedNursingNotes.vital_signs.oxygen_saturation = nursing_notes.vital_signs.oxygen_saturation;
        }
      }

      // Copy additional notes
      if (nursing_notes.additional_notes) {
        guaranteedNursingNotes.additional_notes = String(nursing_notes.additional_notes);
      }

      // Copy attended nurse info
      if (nursing_notes.attended_nurse_id) {
        guaranteedNursingNotes.attended_nurse_id = nursing_notes.attended_nurse_id;
      }
      if (nursing_notes.attended_nurse_name) {
        guaranteedNursingNotes.attended_nurse_name = nursing_notes.attended_nurse_name;
      }

      // Copy preferred doctors if they exist
      if (Array.isArray(nursing_notes.preferred_doctors)) {
        guaranteedNursingNotes.preferred_doctors = nursing_notes.preferred_doctors;
      }
    }

   // console.log('Processed nursing notes:', JSON.stringify(guaranteedNursingNotes));

    // Prepare preferred departments
    let preferredDepartmentsValue = null;
    if (nursing_notes?.preferred_department) {
      preferredDepartmentsValue = JSON.stringify([nursing_notes.preferred_department]);
      console.log('Preferred departments JSON:', preferredDepartmentsValue);
    }

    // Step 5: Create casesheet
    const casesheetResult = await client.query(
      `INSERT INTO casesheets (
        patient_id,
        chief_complaint,
        nursing_notes,
        is_emergency,
        preferred_departments
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING casesheet_id`,
      [
        patient_id,
        reason_for_visit.substring(0, 500),
        guaranteedNursingNotes,
        true,
        preferredDepartmentsValue
      ]
    );
    const case_sheet_id = casesheetResult.rows[0].casesheet_id;

    // Step 6: Update emergency_clinical_decisions if decision_id is provided
    // FIX: Remove patient_id column since it doesn't exist in your table
    if (decision_id) {
      console.log(`Updating decision_id: ${decision_id} with patient_id: ${patient_id}`);
      
      try {
        const updateResult = await client.query(
          `UPDATE emergency_clinical_decisions 
           SET 
             is_admitted = true,
             decision_type = 'Admitted',
             decision_date = CURRENT_TIMESTAMP
           WHERE decision_id = $1
           RETURNING *`,
          [decision_id]
        );

        if (updateResult.rowCount === 0) {
          console.log(`No decision found with ID: ${decision_id}`);
        } else {
          //console.log(`Successfully updated decision: ${decision_id}`);
        }
      } catch (decisionError) {
        console.error('Error updating decision table:', decisionError);
        // Just log the error but don't throw - continue with other operations
      }
    }

    // Step 7: Create emergency check-in
    await client.query(
      `INSERT INTO check_ins (
        patient_id, case_sheet_id, check_in_type
      ) VALUES ($1, $2, $3)`,
      [patient_id, case_sheet_id, 'INPATIENT']
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: "Emergency patient registered successfully",
      data: { 
        patient_id,
        case_sheet_id,
        decision_id_updated: decision_id || null
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error:", error);
    
    // Detailed error analysis
    if (error.code === '22P02') {
      console.log('=== JSON ERROR ANALYSIS ===');
      console.log('Error detail:', error.detail);
      console.log('Error where:', error.where);
      console.log('=== END ANALYSIS ===');
      
      return res.status(400).json({
        success: false,
        message: "Database JSON parsing error",
        error_detail: error.detail,
        error_where: error.where
      });
    }
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};


//get all emergency triage records with filters and pagination
export const getAllEmergencyTriage = async (req, res) => {
  try {
    const {
      patient_id,
      triage_level,
      date,
      page = 1,
      limit = 10
    } = req.query;

    let query = `
      SELECT 
        et.triage_id,
        et.patient_id,
        p.first_name,
        p.last_name,
        p.gender,
        p.age,
        p.blood_group,
        et.case_sheet_id,
        et.reason_for_visit,
        et.mode_of_arrival,
        et.triage_level,
        et.symptoms,
        et.assessment_notes,
        et.created_at,
        et.created_by,
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name
      FROM emergency_triage et
      LEFT JOIN patients p ON et.patient_id = p.patient_id
      LEFT JOIN employees e ON et.created_by = e.employee_id
      WHERE 1=1
    `;

    const values = [];
    let paramCount = 0;

    // Add filters
    if (patient_id) {
      paramCount++;
      query += ` AND et.patient_id = $${paramCount}`;
      values.push(patient_id);
    }

    if (triage_level) {
      paramCount++;
      query += ` AND et.triage_level = $${paramCount}`;
      values.push(triage_level.toLowerCase());
    }

    if (date) {
      paramCount++;
      query += ` AND DATE(et.created_at) = $${paramCount}`;
      values.push(date);
    }

    // Add ordering
    query += ` ORDER BY et.created_at DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    paramCount++;
    query += ` LIMIT $${paramCount}`;
    values.push(parseInt(limit));

    paramCount++;
    query += ` OFFSET $${paramCount}`;
    values.push(parseInt(offset));

    console.log('Final Query:', query);
    console.log('Query Values:', values);

    const result = await pool.query(query, values);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) 
      FROM emergency_triage et
      WHERE 1=1
    `;
    const countValues = [];
    let countParam = 0;

    if (patient_id) {
      countParam++;
      countQuery += ` AND et.patient_id = $${countParam}`;
      countValues.push(patient_id);
    }

    if (triage_level) {
      countParam++;
      countQuery += ` AND et.triage_level = $${countParam}`;
      countValues.push(triage_level.toLowerCase());
    }

    if (date) {
      countParam++;
      countQuery += ` AND DATE(et.created_at) = $${countParam}`;
      countValues.push(date);
    }

    const countResult = await pool.query(countQuery, countValues);
    const total = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalRecords: total,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error("Error fetching emergency triage records:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get emergency triage by id
export const getEmergencyTriageById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        et.*,
        p.first_name,
        p.last_name,
        p.gender,
        p.age,
        p.blood_group,
        c.phone_number,
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name,
        e.designation as created_by_designation
      FROM emergency_triage et
      LEFT JOIN patients p ON et.patient_id = p.patient_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      LEFT JOIN employees e ON et.created_by = e.employee_id
      WHERE et.triage_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Emergency triage record not found"
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error fetching emergency triage record:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get triage records by patient id with pagination
export const getTriageByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { page = 1, limit = 10 } = req.query;

    // Check if patient exists
    const patientCheck = await pool.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patientId]
    );

    if (patientCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    const offset = (page - 1) * limit;

    const query = `
      SELECT 
        et.*,
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name,
        e.designation as created_by_designation
      FROM emergency_triage et
      LEFT JOIN employees e ON et.created_by = e.employee_id
      WHERE et.patient_id = $1
      ORDER BY et.created_at DESC
      LIMIT $2 OFFSET $3
    `;

    const result = await pool.query(query, [patientId, limit, offset]);

    // Get total count
    const countResult = await pool.query(
      'SELECT COUNT(*) FROM emergency_triage WHERE patient_id = $1',
      [patientId]
    );

    const total = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(total / limit);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalRecords: total,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error("Error fetching patient triage records:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//update emergency triage record
export const updateEmergencyTriage = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;
    const {
      first_name,
      last_name,
      date_of_birth,
      age,
      gender,
      attender_name,
      attender_ph_no,
      chief_complaint,
      medications,
      nursing_notes,
      medical_notes,
      reason_for_visit,
      mode_of_arrival,
      triage_level,
      symptoms,
      assessment_notes
    } = req.body;

    // Check if record exists
    const existingRecord = await client.query(
      'SELECT * FROM emergency_triage WHERE triage_id = $1',
      [id]
    );

    if (existingRecord.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Emergency triage record not found"
      });
    }

    // Validate triage level if provided
    if (triage_level) {
      const validTriageLevels = ['critical', 'emergency', 'urgent', 'semi-urgent', 'non-urgent'];
      if (!validTriageLevels.includes(triage_level.toLowerCase())) {
        return res.status(400).json({
          success: false,
          message: "Invalid triage level. Must be: critical, emergency, urgent, semi-urgent, or non-urgent"
        });
      }
    }

    await client.query('BEGIN');

    // Build dynamic update query for emergency_triage table
    const updateFields = [];
    const values = [];
    let paramCount = 0;

    // Patient Information
    if (first_name !== undefined) {
      paramCount++;
      updateFields.push(`first_name = $${paramCount}`);
      values.push(first_name);
    }

    if (last_name !== undefined) {
      paramCount++;
      updateFields.push(`last_name = $${paramCount}`);
      values.push(last_name);
    }

    if (date_of_birth !== undefined) {
      paramCount++;
      updateFields.push(`date_of_birth = $${paramCount}`);
      values.push(date_of_birth);
    }

    if (age !== undefined) {
      paramCount++;
      updateFields.push(`age = $${paramCount}`);
      values.push(age);
    }

    if (gender !== undefined) {
      paramCount++;
      updateFields.push(`gender = $${paramCount}`);
      values.push(gender);
    }

    if (attender_name !== undefined) {
      paramCount++;
      updateFields.push(`attender_name = $${paramCount}`);
      values.push(attender_name);
    }

    if (attender_ph_no !== undefined) {
      paramCount++;
      updateFields.push(`attender_ph_no = $${paramCount}`);
      values.push(attender_ph_no);
    }

    // Casesheet Information
    if (chief_complaint !== undefined) {
      paramCount++;
      updateFields.push(`chief_complaint = $${paramCount}`);
      values.push(chief_complaint);
    }

    if (medications !== undefined) {
      paramCount++;
      updateFields.push(`medications = $${paramCount}`);
      values.push(medications);
    }

    if (medical_notes !== undefined) {
      paramCount++;
      updateFields.push(`medical_notes = $${paramCount}`);
      values.push(medical_notes);
    }

    // Triage Assessment
    if (reason_for_visit !== undefined) {
      paramCount++;
      updateFields.push(`reason_for_visit = $${paramCount}`);
      values.push(reason_for_visit);
    }

    if (mode_of_arrival !== undefined) {
      paramCount++;
      updateFields.push(`mode_of_arrival = $${paramCount}`);
      values.push(mode_of_arrival);
    }

    if (triage_level !== undefined) {
      paramCount++;
      updateFields.push(`triage_level = $${paramCount}`);
      values.push(triage_level.toLowerCase());
    }

    if (symptoms !== undefined) {
      paramCount++;
      updateFields.push(`symptoms = $${paramCount}`);
      values.push(symptoms);
    }

    if (assessment_notes !== undefined) {
      paramCount++;
      updateFields.push(`assessment_notes = $${paramCount}`);
      values.push(assessment_notes);
    }

    // Nursing Notes (JSON field)
    if (nursing_notes !== undefined) {
      paramCount++;
      updateFields.push(`nursing_notes = $${paramCount}`);
      values.push(JSON.stringify(nursing_notes));
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields to update"
      });
    }

    paramCount++;
    values.push(id);

    const query = `
      UPDATE emergency_triage 
      SET ${updateFields.join(', ')}, updated_at = CURRENT_TIMESTAMP
      WHERE triage_id = $${paramCount}
      RETURNING *
    `;

    const result = await client.query(query, values);
    
    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Emergency triage record updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error updating emergency triage:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });

  } finally {
    client.release();
  }
};

//delete emergency triage record
export const deleteEmergencyTriage = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { id } = req.params;

    await client.query('BEGIN');

    // Check if record exists
    const existingRecord = await client.query(
      'SELECT * FROM emergency_triage WHERE triage_id = $1',
      [id]
    );

    if (existingRecord.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Emergency triage record not found"
      });
    }

    // Delete the record
    await client.query('DELETE FROM emergency_triage WHERE triage_id = $1', [id]);
    
    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Emergency triage record deleted successfully"
    });
    

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error deleting emergency triage:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get triage statistics
export const getTriageStatistics = async (req, res) => {
  try {
    const { period = 'today' } = req.query; // today, week, month

    let dateFilter = '';
    switch (period) {
      case 'today':
        dateFilter = "DATE(created_at) = CURRENT_DATE";
        break;
      case 'week':
        dateFilter = "created_at >= DATE_TRUNC('week', CURRENT_DATE)";
        break;
      case 'month':
        dateFilter = "created_at >= DATE_TRUNC('month', CURRENT_DATE)";
        break;
      default:
        dateFilter = "DATE(created_at) = CURRENT_DATE";
    }

    const query = `
      SELECT 
        COUNT(*) as total_triages,
        COUNT(CASE WHEN triage_level = 'critical' THEN 1 END) as critical_count,
        COUNT(CASE WHEN triage_level = 'emergency' THEN 1 END) as emergency_count,
        COUNT(CASE WHEN triage_level = 'urgent' THEN 1 END) as urgent_count,
        COUNT(CASE WHEN triage_level = 'semi-urgent' THEN 1 END) as semi_urgent_count,
        COUNT(CASE WHEN triage_level = 'non-urgent' THEN 1 END) as non_urgent_count,
        COUNT(DISTINCT patient_id) as unique_patients
      FROM emergency_triage
      WHERE ${dateFilter}
    `;

    const result = await pool.query(query);

    res.json({
      success: true,
      data: result.rows[0],
      period
    });

  } catch (error) {
    console.error("Error fetching triage statistics:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};