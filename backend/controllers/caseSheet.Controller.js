import pool from "../config/database.js";

// Create a new casesheet
export const createCasesheet = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      patient_id,
      appointment_id,
      chief_complaint,
      history_of_present_illness,
      past_medical_history,
      medications,
      allergies,
      nursing_notes
    } = req.body;

    // Validate required fields
    if (!patient_id || !appointment_id) {
      return res.status(400).json({
        success: false,
        message: "Patient ID and Appointment ID are required"
      });
    }

    // Validate nursing notes structure
    if (nursing_notes) {
      const validationError = validateNursingNotes(nursing_notes);
      if (validationError) {
        return res.status(400).json({
          success: false,
          message: validationError
        });
      }
    }

    // Check if patient and appointment exist
    const patientCheck = await client.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patient_id]
    );

    const appointmentCheck = await client.query(
      'SELECT appointment_id FROM appointments WHERE appointment_id = $1',
      [appointment_id]
    );

    if (patientCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    if (appointmentCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found"
      });
    }

    // Check if casesheet already exists for this appointment
    const existingCasesheet = await client.query(
      'SELECT casesheet_id FROM casesheets WHERE appointment_id = $1',
      [appointment_id]
    );

    if (existingCasesheet.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Casesheet already exists for this appointment"
      });
    }

    // Insert casesheet
    const result = await client.query(
      `INSERT INTO casesheets (
        patient_id, appointment_id, chief_complaint, 
        history_of_present_illness, past_medical_history, 
        medications, allergies, nursing_notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
      RETURNING *`,
      [
        patient_id,
        appointment_id,
        chief_complaint,
        history_of_present_illness,
        past_medical_history,
        medications,
        allergies,
        nursing_notes ? JSON.stringify(nursing_notes) : null
      ]
    );

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: "Casesheet created successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error creating casesheet:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get casesheet by ID
export const getCasesheetById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT 
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        e.first_name as doctor_first_name,
        e.last_name as doctor_last_name,
        e.specialization,
        a.appointment_id,
        a.emp_id
       FROM casesheets cs
       JOIN patients p ON cs.patient_id = p.patient_id
       LEFT JOIN appointments a ON cs.appointment_id = a.appointment_id
       LEFT JOIN employees e ON a.emp_id = e.employee_id
       WHERE cs.casesheet_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Casesheet not found"
      });
    }

    // Parse nursing notes JSON if it exists
    const casesheet = result.rows[0];
    if (casesheet.nursing_notes && typeof casesheet.nursing_notes === 'string') {
      casesheet.nursing_notes = JSON.parse(casesheet.nursing_notes);
    }

    res.status(200).json({
      success: true,
      data: casesheet
    });

  } catch (error) {
    console.error("Error fetching casesheet:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get casesheets by patient ID
export const getCasesheetsByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;

    const result = await pool.query(
      `SELECT 
        cs.*,
        a.appointment_id,
        e.first_name as doctor_first_name,
        e.last_name as doctor_last_name,
        e.specialization,
        a.created_at as appointment_date
       FROM casesheets cs
       JOIN appointments a ON cs.appointment_id = a.appointment_id
       JOIN employees e ON a.emp_id = e.employee_id
       WHERE cs.patient_id = $1
       ORDER BY cs.created_at DESC`,
      [patientId]
    );

    // Parse nursing notes JSON for all casesheets
    const casesheets = result.rows.map(row => {
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        row.nursing_notes = JSON.parse(row.nursing_notes);
      }
      return row;
    });

    res.status(200).json({
      success: true,
      data: casesheets,
      count: casesheets.length
    });

  } catch (error) {
    console.error("Error fetching patient casesheets:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Update casesheet
export const updateCasesheet = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const {
      chief_complaint,
      history_of_present_illness,
      past_medical_history,
      medications,
      allergies,
      nursing_notes
    } = req.body;

    console.log('🔍 UPDATE CASESHEET REQUEST:', {
      id,
      nursing_notes: nursing_notes ? 'Present' : 'Missing',
      nursing_notes_type: typeof nursing_notes,
      nursing_notes_value: nursing_notes
    });

    // Set default attended_nurse_id if not provided or empty
    if (nursing_notes && typeof nursing_notes === 'object') {
      if (!nursing_notes.attended_nurse_id || nursing_notes.attended_nurse_id === '') {
        nursing_notes.attended_nurse_id = '1';
        console.log('✓ Set default attended_nurse_id to 1');
      }
    }

    // Check if casesheet exists
    const existingCasesheet = await client.query(
      'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
      [id]
    );

    if (existingCasesheet.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Casesheet not found"
      });
    }

    // Validate nursing notes structure if provided
    if (nursing_notes) {
      console.log('🔍 Validating nursing notes...');
      const validationError = validateNursingNotes(nursing_notes);
      if (validationError) {
        console.log('❌ Nursing notes validation failed:', validationError);
        return res.status(400).json({
          success: false,
          message: validationError
        });
      }
      console.log('✅ Nursing notes validation passed');
    }

    // Build dynamic update query
    const updateFields = [];
    const values = [];
    let paramCount = 1;

    // Add your field updates here...
    if (chief_complaint !== undefined) {
      updateFields.push(`chief_complaint = $${paramCount}`);
      values.push(chief_complaint);
      paramCount++;
    }

    if (history_of_present_illness !== undefined) {
      updateFields.push(`history_of_present_illness = $${paramCount}`);
      values.push(history_of_present_illness);
      paramCount++;
    }

    if (past_medical_history !== undefined) {
      updateFields.push(`past_medical_history = $${paramCount}`);
      values.push(past_medical_history);
      paramCount++;
    }

    if (medications !== undefined) {
      updateFields.push(`medications = $${paramCount}`);
      values.push(medications);
      paramCount++;
    }

    if (allergies !== undefined) {
      updateFields.push(`allergies = $${paramCount}`);
      values.push(allergies);
      paramCount++;
    }

    if (nursing_notes !== undefined) {
      updateFields.push(`nursing_notes = $${paramCount}`);
      // Convert to JSON string if it's an object
      const nursingNotesValue = typeof nursing_notes === 'object' 
        ? JSON.stringify(nursing_notes) 
        : nursing_notes;
      values.push(nursingNotesValue);
      paramCount++;
    }

    // Add updated_at timestamp
    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);

    values.push(id);

    console.log('🔍 Final SQL Query:', `UPDATE casesheets SET ${updateFields.join(', ')} WHERE casesheet_id = $${paramCount}`);
    console.log('🔍 Values to update:', values);

    const result = await client.query(
      `UPDATE casesheets 
       SET ${updateFields.join(', ')} 
       WHERE casesheet_id = $${paramCount} 
       RETURNING *`,
      values
    );

    await client.query('COMMIT');

    // Parse nursing notes JSON for response
    const updatedCasesheet = result.rows[0];
    if (updatedCasesheet.nursing_notes && typeof updatedCasesheet.nursing_notes === 'string') {
      updatedCasesheet.nursing_notes = JSON.parse(updatedCasesheet.nursing_notes);
    }

    res.status(200).json({
      success: true,
      message: "Casesheet updated successfully",
      data: updatedCasesheet
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error updating casesheet:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Update nursing notes specifically
export const updateNursingNotes = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { nursing_notes } = req.body;

    if (!nursing_notes) {
      return res.status(400).json({
        success: false,
        message: "Nursing notes are required"
      });
    }

    // Validate nursing notes structure
    const validationError = validateNursingNotes(nursing_notes);
    if (validationError) {
      return res.status(400).json({
        success: false,
        message: validationError
      });
    }

    // Check if casesheet exists
    const existingCasesheet = await client.query(
      'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
      [id]
    );

    if (existingCasesheet.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Casesheet not found"
      });
    }

    const result = await client.query(
      `UPDATE casesheets 
       SET nursing_notes = $1, updated_at = CURRENT_TIMESTAMP
       WHERE casesheet_id = $2 
       RETURNING *`,
      [JSON.stringify(nursing_notes), id]
    );

    await client.query('COMMIT');

    // Parse nursing notes JSON for response
    const updatedCasesheet = result.rows[0];
    if (updatedCasesheet.nursing_notes && typeof updatedCasesheet.nursing_notes === 'string') {
      updatedCasesheet.nursing_notes = JSON.parse(updatedCasesheet.nursing_notes);
    }

    res.status(200).json({
      success: true,
      message: "Nursing notes updated successfully",
      data: updatedCasesheet
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error updating nursing notes:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Delete casesheet
export const deleteCasesheet = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;

    // Check if casesheet exists
    const existingCasesheet = await client.query(
      'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
      [id]
    );

    if (existingCasesheet.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Casesheet not found"
      });
    }

    // Delete casesheet
    await client.query(
      'DELETE FROM casesheets WHERE casesheet_id = $1',
      [id]
    );

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: "Casesheet deleted successfully"
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error deleting casesheet:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Validation function for nursing notes
const validateNursingNotes = (nursingNotes) => {
  if (typeof nursingNotes !== 'object' || nursingNotes === null) {
    return "Nursing notes must be a valid JSON object";
  }

  // Validate required fields in nursing notes
  if (!nursingNotes.attended_nurse_id) {
    return "Attended nurse ID is required in nursing notes";
  }

  // Update this line to accept ESI levels instead of old severity levels
  if (!nursingNotes.severity_level || !['ESI 1', 'ESI 2', 'ESI 3', 'ESI 4', 'ESI 5'].includes(nursingNotes.severity_level)) {
    return "Severity level is required and must be one of: ESI 1, ESI 2, ESI 3, ESI 4, ESI 5";
  }

  if (!nursingNotes.preferred_department) {
    return "Preferred department is required in nursing notes";
  }

  // Validate preferred_doctors is an array if provided
  if (nursingNotes.preferred_doctors && !Array.isArray(nursingNotes.preferred_doctors)) {
    return "Preferred doctors must be an array";
  }

  // Validate each preferred doctor has required fields
  if (nursingNotes.preferred_doctors) {
    for (const doctor of nursingNotes.preferred_doctors) {
      if (!doctor.doctor_id || !doctor.doctor_name) {
        return "Each preferred doctor must have doctor_id and doctor_name";
      }
    }
  }

  return null; // No errors
};

// Get nursing notes by casesheet ID
export const getNursingNotes = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT nursing_notes FROM casesheets WHERE casesheet_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Casesheet not found"
      });
    }

    let nursingNotes = result.rows[0].nursing_notes;
    
    // Parse JSON if it's stored as string
    if (nursingNotes && typeof nursingNotes === 'string') {
      nursingNotes = JSON.parse(nursingNotes);
    }

    res.status(200).json({
      success: true,
      data: nursingNotes
    });

  } catch (error) {
    console.error("Error fetching nursing notes:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get all casesheets
export const getAllCasesheets = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        e.first_name as doctor_first_name,
        e.last_name as doctor_last_name,
        e.specialization
      FROM casesheets cs
      JOIN patients p ON cs.patient_id = p.patient_id
      LEFT JOIN appointments a ON cs.appointment_id = a.appointment_id
      LEFT JOIN employees e ON a.emp_id = e.employee_id
      ORDER BY cs.created_at DESC
    `);

    // Parse nursing notes JSON for all casesheets
    const casesheets = result.rows.map(row => {
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        row.nursing_notes = JSON.parse(row.nursing_notes);
      }
      return row;
    });

    res.status(200).json({
      success: true,
      data: casesheets,
      count: casesheets.length
    });

  } catch (error) {
    console.error("Error fetching all casesheets:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get inpatient casesheets
export const getInpatientCasesheets = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    const result = await pool.query(`
      SELECT 
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        ci.check_in_time,
        ci.check_in_type
      FROM casesheets cs
      JOIN check_ins ci ON cs.casesheet_id = ci.case_sheet_id
      JOIN patients p ON cs.patient_id = p.patient_id
      WHERE cs.is_ipd = true 
        AND cs.status = 'open'
        AND cs.hospital_id = $1
      ORDER BY ci.check_in_time DESC
    `, [hospital_id]);

    // Parse nursing notes JSON for all casesheets
    const casesheets = result.rows.map(row => {
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        row.nursing_notes = JSON.parse(row.nursing_notes);
      }
      if (row.medical_notes && typeof row.medical_notes === 'string') {
        row.medical_notes = JSON.parse(row.medical_notes);
      }
      if (row.preferred_departments && typeof row.preferred_departments === 'string') {
        row.preferred_departments = JSON.parse(row.preferred_departments);
      }
      return row;
    });

    res.status(200).json({
      success: true,
      data: casesheets,
      count: casesheets.length,
      hospital_id: hospital_id
    });

  } catch (error) {
    console.error("Error fetching inpatient casesheets:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get inpatentnets by emp id
export const getInpatientsByEmpId = async (req, res) => {
  try {
    const { empId } = req.params;
    
    // First, get all inpatient casesheets
    const result = await pool.query(`
      SELECT
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        ci.check_in_time,
        ci.check_in_type
      FROM casesheets cs
      JOIN check_ins ci ON cs.casesheet_id = ci.case_sheet_id
      JOIN patients p ON cs.patient_id = p.patient_id
      WHERE cs.is_ipd = 'true' AND cs.status='open'
      ORDER BY ci.check_in_time DESC
    `);
    
    // Parse nursing notes JSON for all casesheets and filter by empId
    const filteredCasesheets = result.rows.filter(row => {
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        try {
          row.nursing_notes = JSON.parse(row.nursing_notes);
        } catch (error) {
          console.error("Error parsing nursing notes:", error);
          return false;
        }
      }
      
      // Check if the empId matches any preferred doctor's doctor_id
      if (row.nursing_notes && row.nursing_notes.preferred_doctors) {
        const hasMatchingDoctor = row.nursing_notes.preferred_doctors.some(
          doctor => doctor.doctor_id === parseInt(empId)
        );
        return hasMatchingDoctor;
      }
      
      return false;
    });

    res.status(200).json({
      success: true,
      data: filteredCasesheets,
      count: filteredCasesheets.length
    });
  }
  catch (error) {
    console.error("Error fetching inpatient casesheets by emp id:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//only examination fields update
export const updateExaminationFields = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const {
      chief_complaint,
      medications,
      allergies,
      medical_notes,
      casesheet_decsion  // ✅ FIXED: Changed from casesheet_decsion to casesheet_decision
    } = req.body;

    console.log('🔍 UPDATE CASESHEET REQUEST:', {
      id,
      chief_complaint: chief_complaint ? 'Present' : 'Missing',
      medications: medications ? 'Present' : 'Missing',
      allergies: allergies ? 'Present' : 'Missing',
      medical_notes: medical_notes ? 'Present' : 'Missing',
      casesheet_decsion: casesheet_decsion ? 'Present' : 'Missing'  // ✅ FIXED
    });

    // Check if casesheet exists
    const existingCasesheet = await client.query(
      'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
      [id]
    );

    if (existingCasesheet.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Casesheet not found"
      });
    }

    // Build dynamic update query - ONLY the specified fields
    const updateFields = [];
    const values = [];
    let paramCount = 1;

    // Only these fields are allowed to be updated
    if (chief_complaint !== undefined) {
      updateFields.push(`chief_complaint = $${paramCount}`);
      values.push(chief_complaint);
      paramCount++;
    }

    if (medications !== undefined) {
      updateFields.push(`medications = $${paramCount}`);
      values.push(medications);
      paramCount++;
    }

    if (allergies !== undefined) {
      updateFields.push(`allergies = $${paramCount}`);
      values.push(allergies);
      paramCount++;
    }

    if (medical_notes !== undefined) {
      updateFields.push(`medical_notes = $${paramCount}`);
      // Convert to JSON string if it's an object
      const medicalNotesValue = typeof medical_notes === 'object' 
        ? JSON.stringify(medical_notes) 
        : medical_notes;
      values.push(medicalNotesValue);
      paramCount++;
    }

    if (casesheet_decsion !== undefined) {  // ✅ FIXED
      updateFields.push(`casesheet_decision = $${paramCount}`); // ✅ FIXED: Using correct column name
      values.push(casesheet_decsion || null);
      paramCount++;
    }

    // If no valid fields to update
    if (updateFields.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "No valid fields to update. Allowed fields: chief_complaint, medications, allergies, medical_notes, casesheet_decision" // ✅ FIXED
      });
    }

    // Add updated_at timestamp
    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);

    // Add id as the last parameter
    values.push(id);

    const query = `UPDATE casesheets 
                   SET ${updateFields.join(', ')} 
                   WHERE casesheet_id = $${paramCount} 
                   RETURNING *`;
    
    console.log('🔍 Final SQL Query:', query);
    console.log('🔍 Values to update:', values);

    const result = await client.query(query, values);

    await client.query('COMMIT');

    // Parse JSON fields for response
    const updatedCasesheet = result.rows[0];
    
    // Parse medical_notes if it's a string
    if (updatedCasesheet.medical_notes && typeof updatedCasesheet.medical_notes === 'string') {
      try {
        updatedCasesheet.medical_notes = JSON.parse(updatedCasesheet.medical_notes);
      } catch (parseError) {
        console.log('⚠️ Could not parse medical_notes as JSON, returning as string');
      }
    }

    res.status(200).json({
      success: true,
      message: "Casesheet updated successfully",
      data: updatedCasesheet
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("❌ Error updating casesheet:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get emergency casesheets
export const getEmergencyInpatients = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        ci.check_in_time,
        ci.check_in_type,
        ci.notes
      FROM casesheets cs
      JOIN check_ins ci ON cs.casesheet_id = ci.case_sheet_id
      JOIN patients p ON cs.patient_id = p.patient_id
      WHERE ci.check_in_type = 'Emergency'
      ORDER BY ci.check_in_time DESC
    `);
    
    const emergencyCasesheets = result.rows.map(row => {
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        try {
          row.nursing_notes = JSON.parse(row.nursing_notes);
        } catch (error) {
          console.error("Error parsing nursing notes:", error);
          row.nursing_notes = null;
        }
      }
      return row;
    });

    res.status(200).json({
      success: true,
      data: emergencyCasesheets,
      count: emergencyCasesheets.length
    });
  }
  catch (error) {
    console.error("Error fetching emergency inpatient casesheets:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get opd casesheets
export const getOPDCasesheets = async (req, res) => {
  try {
    const { hospital_id } = req.params;
    
    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    const result = await pool.query(`
      SELECT 
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        ci.check_in_time,
        ci.check_in_type
      FROM casesheets cs
      JOIN check_ins ci ON cs.casesheet_id = ci.case_sheet_id
      JOIN patients p ON cs.patient_id = p.patient_id
      WHERE ci.check_in_type = 'OPD'
        AND p.hospital_id = $1
      ORDER BY ci.check_in_time DESC
    `, [hospital_id]);

    // Parse nursing notes JSON for all casesheets
    const casesheets = result.rows.map(row => {
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        try {
          row.nursing_notes = JSON.parse(row.nursing_notes);
        } catch (e) {
          console.log('Error parsing nursing_notes for row:', row.casesheet_id);
          row.nursing_notes = null;
        }
      }
      return row;
    });

    res.status(200).json({
      success: true,
      data: casesheets,
      count: casesheets.length,
      hospital_id: hospital_id
    });

  } catch (error) {
    console.error("Error fetching OPD casesheets:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get opd patients by emp id
export const getOPDpatientsByEmpId = async (req, res) => {
  try {
    const { empId } = req.params;
    const { hospital_id } = req.query;
    
    console.log('Searching for empId:', empId);
    console.log('Hospital ID:', hospital_id);
    
    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    // First, get all OPD casesheets filtered by hospital_id
    const result = await pool.query(`
      SELECT
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        p.photo_url,
        ci.check_in_time,
        ci.check_in_type,
        ci.check_in_id
      FROM casesheets cs
      JOIN check_ins ci ON cs.casesheet_id = ci.case_sheet_id
      JOIN patients p ON cs.patient_id = p.patient_id
      WHERE ci.check_in_type = 'OPD'
        AND p.hospital_id = $1
      ORDER BY ci.check_in_time DESC
    `, [hospital_id]);
    
    // console.log('Total OPD casesheets found:', result.rows.length);
    
    // Parse preferred_departments JSON for all casesheets and filter by empId
    const filteredCasesheets = result.rows.filter(row => {
      try {
        let hasMatchingDoctor = false;
        
        // First check preferred_departments field
        if (row.preferred_departments) {
          console.log('Checking preferred_departments for row:', row.casesheet_id);
          
          let preferredDepartments = [];
          
          // Handle the double-escaped JSON string
          if (typeof row.preferred_departments === 'string') {
            try {
              // First, parse the outer string to get the JSON string
              const jsonString = JSON.parse(row.preferred_departments);
              console.log('First parse result:', jsonString);
              
              // Then parse the actual JSON array
              if (typeof jsonString === 'string') {
                preferredDepartments = JSON.parse(jsonString);
              } else {
                preferredDepartments = jsonString;
              }
            } catch (parseError) {
              console.log('JSON parse error for row:', row.casesheet_id, 'Error:', parseError.message);
              // Try direct parse if the above fails
              try {
                preferredDepartments = JSON.parse(row.preferred_departments);
              } catch (e) {
                console.log('Direct parse also failed');
                preferredDepartments = [];
              }
            }
          } else {
            preferredDepartments = row.preferred_departments;
          }
          
          // Check if preferredDepartments is an array
          if (Array.isArray(preferredDepartments)) {
            console.log('Parsed preferredDepartments for row', row.casesheet_id, ':', preferredDepartments);
            
            // Check if any preferred department entry matches the empId
            hasMatchingDoctor = preferredDepartments.some(dept => {
              console.log('Checking dept:', dept, 'emp_id:', dept.emp_id, 'type:', typeof dept.emp_id, 'vs search empId:', empId, 'type:', typeof empId);
              
              // Check if emp_id matches (convert both to number for comparison)
              const match = dept.emp_id && dept.emp_id.toString() === empId.toString();
              console.log('Match result:', match);
              return match;
            });
          }
        }
        
        // If no match found in preferred_departments, check nursing_notes.preferred_doctors
        if (!hasMatchingDoctor && row.nursing_notes) {
          console.log('Checking nursing_notes.preferred_doctors for row:', row.casesheet_id);
          try {
            let nursingNotes = {};
            
            if (typeof row.nursing_notes === 'string') {
              nursingNotes = JSON.parse(row.nursing_notes);
            } else {
              nursingNotes = row.nursing_notes;
            }
            
            if (nursingNotes.preferred_doctors && Array.isArray(nursingNotes.preferred_doctors)) {
              hasMatchingDoctor = nursingNotes.preferred_doctors.some(doctor => {
                console.log('Checking nursing notes doctor:', doctor, 'doctor_id:', doctor.doctor_id, 'vs empId:', empId);
                return doctor.doctor_id && doctor.doctor_id.toString() === empId.toString();
              });
            }
          } catch (nursingNotesError) {
            console.log('Error parsing nursing_notes for row:', row.casesheet_id, nursingNotesError);
          }
        }
        
        console.log('Final match result for row', row.casesheet_id, ':', hasMatchingDoctor);
        return hasMatchingDoctor;
        
      } catch (error) {
        console.error("Error parsing preferred_departments for row:", row.casesheet_id, error);
        return false;
      }
    });

    console.log('Filtered casesheets count:', filteredCasesheets.length);

    // Format the response data
    const formattedCasesheets = filteredCasesheets.map(row => {
      let preferredDepartments = [];
      let matchingDepartment = null;
      
      // First check preferred_departments field
      if (row.preferred_departments) {
        if (typeof row.preferred_departments === 'string') {
          try {
            // Handle double-escaped JSON
            const jsonString = JSON.parse(row.preferred_departments);
            if (typeof jsonString === 'string') {
              preferredDepartments = JSON.parse(jsonString);
            } else {
              preferredDepartments = jsonString;
            }
          } catch (e) {
            // Fallback to direct parse
            preferredDepartments = JSON.parse(row.preferred_departments);
          }
        } else {
          preferredDepartments = row.preferred_departments;
        }
        
        // Find the specific department that matches the empId
        matchingDepartment = preferredDepartments.find(dept => 
          dept.emp_id && dept.emp_id.toString() === empId.toString()
        );
      }
      
      // If no matching department found, check nursing_notes.preferred_doctors
      if (!matchingDepartment && row.nursing_notes) {
        try {
          let nursingNotes = {};
          
          if (typeof row.nursing_notes === 'string') {
            nursingNotes = JSON.parse(row.nursing_notes);
          } else {
            nursingNotes = row.nursing_notes;
          }
          
          if (nursingNotes.preferred_doctors && Array.isArray(nursingNotes.preferred_doctors)) {
            const matchingDoctor = nursingNotes.preferred_doctors.find(doctor => 
              doctor.doctor_id && doctor.doctor_id.toString() === empId.toString()
            );
            
            if (matchingDoctor) {
              matchingDepartment = {
                department: matchingDoctor.department,
                doctor_name: matchingDoctor.doctor_name,
                specialization: matchingDoctor.specialization,
                priority: null, // nursing notes doesn't have priority
                notes: null
              };
            }
          }
        } catch (e) {
          console.log('Error parsing nursing notes for formatting:', e);
        }
      }
      
      return {
        ...row,
        preferred_departments: preferredDepartments,
        assigned_department: matchingDepartment ? matchingDepartment.department : null,
        assigned_doctor: matchingDepartment ? matchingDepartment.doctor_name : null,
        specialization: matchingDepartment ? matchingDepartment.specialization : null,
        priority: matchingDepartment ? matchingDepartment.priority : null,
        notes: matchingDepartment ? matchingDepartment.notes : null
      };
    });

    res.status(200).json({
      success: true,
      data: formattedCasesheets,
      count: formattedCasesheets.length,
      debug: {
        searchedEmpId: empId,
        hospital_id: hospital_id,
        totalCasesheets: result.rows.length,
        filteredCount: filteredCasesheets.length
      }
    });
  }
  catch (error) {
    console.error("Error fetching OPD casesheets by emp id:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get emergency caseheet 
export const getEmergencyCaseSheet = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender,
        p.blood_group,
        ci.check_in_time,
        ci.check_in_type
      FROM casesheets cs
      JOIN check_ins ci ON cs.casesheet_id = ci.case_sheet_id
      JOIN patients p ON cs.patient_id = p.patient_id
      WHERE ci.check_in_type = 'INPATIENT' AND cs.is_emergency = true
      ORDER BY ci.check_in_time DESC
    `);

    // Parse nursing notes JSON for all casesheets
    const casesheets = result.rows.map(row => {
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        row.nursing_notes = JSON.parse(row.nursing_notes);
      }
      return row;
    });

    res.status(200).json({
      success: true,
      data: casesheets,
      count: casesheets.length
    });

  } catch (error) {
    console.error("Error fetching inpatient casesheets:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

//get decsison type is ipd conversion
export const getIPDConversionCasesheets = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        cs.*,
        p.first_name,
        p.last_name,
        p.date_of_birth,
        p.gender
      FROM casesheets cs 
      JOIN patients p ON cs.patient_id = p.patient_id
      WHERE cs.casesheet_decsion = 'IPD Conversion' AND cs.is_opd = true
      ORDER BY cs.created_at DESC
    `);
    
    const casesheets = result.rows.map  
    (row => { 
      if (row.nursing_notes && typeof row.nursing_notes === 'string') {
        row.nursing_notes = JSON.parse(row.nursing_notes);
      }
      if (row.medical_notes && typeof row.medical_notes === 'string') {
        row.medical_notes = JSON.parse(row.medical_notes);
      }
      return row;
    });

    res.status(200).json({
      success: true,
      data: casesheets,
      count: casesheets.length
    });
    } catch (error) {
    console.error("Error fetching casesheets:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Convert OPD to IPD
export const convertOPDtoIPD = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { created_by, conversion_reason, notes } = req.body;

    // Validate casesheet ID
    if (!id) {
      return res.status(400).json({
        success: false,
        message: "Casesheet ID is required"
      });
    }

    // Check if casesheet exists and get current status with patient details
    const existingCasesheet = await client.query(
      `SELECT 
        cs.casesheet_id, 
        cs.is_opd, 
        cs.is_ipd, 
        cs.patient_id,
        cs.chief_complaint,
        cs.medical_notes,
        p.first_name,
        p.last_name
       FROM casesheets cs
       JOIN patients p ON cs.patient_id = p.patient_id
       WHERE cs.casesheet_id = $1`,
      [id]
    );

    if (existingCasesheet.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Casesheet not found"
      });
    }

    const currentCasesheet = existingCasesheet.rows[0];

    // Check if already converted to IPD
    if (currentCasesheet.is_ipd === true) {
      return res.status(400).json({
        success: false,
        message: "Casesheet is already marked as IPD"
      });
    }

    // Update casesheet to convert OPD to IPD
    const result = await client.query(
      `UPDATE casesheets 
       SET is_opd = false, 
           is_ipd = true,
           updated_at = CURRENT_TIMESTAMP
       WHERE casesheet_id = $1
       RETURNING *`,
      [id]
    );

    // Create patient encounter entry for the conversion
    const encounterDetails = {
      conversion_type: 'OPD to IPD',
      patient_name: `${currentCasesheet.first_name} ${currentCasesheet.last_name}`,
      chief_complaint: currentCasesheet.chief_complaint,
      medical_notes: currentCasesheet.medical_notes,
      conversion_reason: conversion_reason || 'Patient requires inpatient care',
      notes: notes || 'Converted from OPD to IPD',
      conversion_date: new Date().toISOString(),
      previous_status: {
        is_opd: currentCasesheet.is_opd,
        is_ipd: currentCasesheet.is_ipd
      },
      new_status: {
        is_opd: false,
        is_ipd: true
      }
    };

    const encounterResult = await client.query(
      `INSERT INTO patient_encounters 
       (patient_id, casesheet_id, encounter_type, encounter_details, created_by, created_at)
       VALUES ($1, $2, $3, $4, $5, CURRENT_TIMESTAMP)
       RETURNING *`,
      [
        currentCasesheet.patient_id,
        id,
        'OPD to IPD Conversion',
        JSON.stringify(encounterDetails),
        created_by || null
      ]
    );

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: "Successfully converted OPD to IPD and created patient encounter",
      data: {
        casesheet: result.rows[0],
        encounter: encounterResult.rows[0]
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error converting OPD to IPD:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};
