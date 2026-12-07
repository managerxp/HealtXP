import pool from "../config/database.js"; 

// Create check-in and automatically generate casesheet
export const createCheckIn = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      patient_id,
      notes,
      check_in_type = 'OPD',
      preferred_departments,
      created_by,
      hospital_id: bodyHospitalId 
    } = req.body;

    // Get hospital_id from body first, then from user (if not in body)
    const hospital_id = bodyHospitalId || req.user?.hospital_id;

    // Validate required fields
    if (!patient_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Missing required field: patient_id is required'
      });
    }

    if (!hospital_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Hospital ID is required'
      });
    }

    console.log('Hospital ID received:', hospital_id);

    // Check if patient exists and belongs to this hospital
    const patientCheck = await client.query(
      'SELECT first_name, last_name FROM patients WHERE patient_id = $1 AND hospital_id = $2',
      [patient_id, hospital_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Patient not found or does not belong to this hospital'
      });
    }

    const patientName = `${patientCheck.rows[0].first_name} ${patientCheck.rows[0].last_name}`;

    // Check if patient already has an active OPD check-in (optional)
    if (check_in_type === 'OPD') {
      const existingOPDCheckIn = await client.query(
        `SELECT check_in_id FROM check_ins 
         WHERE patient_id = $1 AND check_in_type = 'OPD' 
         AND DATE(check_in_time) = CURRENT_DATE`,
        [patient_id]
      );

      if (existingOPDCheckIn.rows.length > 0) {
        return res.status(200).json({
          message: 'Patient already has an OPD check-in today',
          check_in_id: existingOPDCheckIn.rows[0].check_in_id,
          duplicate: true
        });
      }
    }

    // Ensure OPD visits table exists
    await client.query(`
      CREATE TABLE IF NOT EXISTS opd_visits(
        visit_id SERIAL PRIMARY KEY,
        patient_id INTEGER NOT NULL REFERENCES patients(patient_id) ON DELETE CASCADE,
        case_sheet_id INTEGER REFERENCES casesheets(casesheet_id) ON DELETE SET NULL,
        visit_date TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
        visit_type VARCHAR(50) DEFAULT 'new',
        cheif_complaint TEXT,
        visit_status VARCHAR(20) DEFAULT 'open'
      )
    `);

    // Add preferred_departments column if not exists
    try {
      await client.query(`
        ALTER TABLE casesheets 
        ADD COLUMN IF NOT EXISTS preferred_departments JSONB
      `);
    } catch (alterError) {
      // Column already exists, ignore error
    }

    // Step 1: Create casesheet with hospital_id
    const casesheetQuery = `
      INSERT INTO casesheets (
        patient_id, 
        hospital_id,
        appointment_id,
        chief_complaint,
        history_of_present_illness,
        past_medical_history,
        medications,
        allergies,
        preferred_departments,
        is_opd,
        status
      ) VALUES ($1, $2, NULL, NULL, NULL, NULL, NULL, NULL, $3, true, 'open')
      RETURNING casesheet_id
    `;

    const preferredDepartmentsJSON = preferred_departments ? 
      (Array.isArray(preferred_departments) ? 
        JSON.stringify(preferred_departments) : 
        preferred_departments) : 
      null;

    const casesheetResult = await client.query(casesheetQuery, [
      patient_id, 
      hospital_id,
      preferredDepartmentsJSON
    ]);
    const caseSheetId = casesheetResult.rows[0].casesheet_id;

    // Step 1a: Create encounter record for casesheet creation
    const caseSheetEncounterQuery = `
      INSERT INTO patient_encounters(
        hospital_id,
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING encounter_id
    `;
    
    const caseSheetEncounterDetails = {
      message: `Case sheet created for ${check_in_type} visit`,
      case_sheet_id: caseSheetId,
      patient_name: patientName,
      check_in_type: check_in_type,
      timestamp: new Date().toISOString()
    };
    
    await client.query(caseSheetEncounterQuery, [
      hospital_id,
      patient_id,
      caseSheetId,
      'CaseSheet Created',
      caseSheetEncounterDetails,
      created_by || null
    ]);

    // Step 2: Create check-in
    const checkInQuery = `
      INSERT INTO check_ins (
        patient_id,
        appointment_id,
        case_sheet_id,
        notes,
        check_in_type,
        check_in_time
      ) VALUES ($1, NULL, $2, $3, $4, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const checkInResult = await client.query(checkInQuery, [
      patient_id,
      caseSheetId,
      notes || null,
      check_in_type
    ]);

    const checkInData = checkInResult.rows[0];

    // Step 2a: Create encounter record for check-in
    const checkInEncounterQuery = `
      INSERT INTO patient_encounters(
        hospital_id,
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING encounter_id
    `;
    
    const checkInEncounterDetails = {
      message: `${check_in_type} check-in completed`,
      check_in_id: checkInData.check_in_id,
      patient_name: patientName,
      check_in_type: check_in_type,
      notes: notes || null,
      timestamp: checkInData.check_in_time
    };
    
    await client.query(checkInEncounterQuery, [
      hospital_id,
      patient_id,
      caseSheetId,
      `${check_in_type} Check-in`,
      checkInEncounterDetails,
      created_by || null
    ]);

    // Step 3: Create OPD visit only for OPD check-ins
    let visitId = null;
    if (check_in_type === 'OPD') {
      const opdVisitQuery = `
        INSERT INTO opd_visits (
          patient_id,
          case_sheet_id,
          cheif_complaint,
          visit_type,
          visit_status
        ) VALUES ($1, $2, NULL, 'new', 'open')
        RETURNING visit_id
      `;

      const opdVisitResult = await client.query(opdVisitQuery, [
        patient_id,
        caseSheetId
      ]);

      visitId = opdVisitResult.rows[0].visit_id;

      // Step 3a: Create encounter record for OPD visit creation
      const visitEncounterQuery = `
        INSERT INTO patient_encounters(
          hospital_id,
          patient_id,
          casesheet_id,
          encounter_type,
          encounter_details,
          created_by
        )
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING encounter_id
      `;
      
      const visitEncounterDetails = {
        message: `OPD visit created`,
        visit_id: visitId,
        patient_name: patientName,
        visit_type: 'new',
        visit_status: 'open',
        timestamp: new Date().toISOString()
      };
      
      await client.query(visitEncounterQuery, [
        hospital_id,
        patient_id,
        caseSheetId,
        'OPD Visit Created',
        visitEncounterDetails,
        created_by || null
      ]);
    }

    await client.query('COMMIT');
    
    const response = {
      message: `${check_in_type} check-in created successfully`,
      check_in: checkInData,
      casesheet_id: caseSheetId,
      encounter_count: check_in_type === 'OPD' ? 3 : 2
    };

    if (check_in_type === 'OPD') {
      response.opd_visit_id = visitId;
    }

    if (preferred_departments) {
      response.preferred_departments = preferred_departments;
    }

    res.status(201).json(response);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating check-in:', error);
    
    if (error.code === '23503') { // Foreign key violation
      return res.status(400).json({
        error: 'Invalid patient_id or hospital_id'
      });
    }
    
    if (error.code === '23505') { // Unique constraint violation
      return res.status(400).json({
        error: 'Duplicate check-in detected'
      });
    }
    
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  } finally {
    client.release();
  }
};

// Get all check-ins with pagination and filtering
export const getCheckIns = async (req, res) => {
  try {
    const {
      patient_id,
      appointment_id,
      start_date,
      end_date,
      page = 1,
      limit = 10
    } = req.query;

    let baseQuery = `
      SELECT ci.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             a.appointment_id,
             a.booking_number,
             cs.casesheet_id
      FROM check_ins ci
      LEFT JOIN patients p ON ci.patient_id = p.patient_id
      LEFT JOIN appointments a ON ci.appointment_id = a.appointment_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      WHERE 1=1
    `;
    
    let countQuery = `
      SELECT COUNT(*) 
      FROM check_ins ci
      WHERE 1=1
    `;
    
    const queryParams = [];
    let paramCount = 0;

    // Add filters
    if (patient_id) {
      paramCount++;
      baseQuery += ` AND ci.patient_id = $${paramCount}`;
      countQuery += ` AND ci.patient_id = $${paramCount}`;
      queryParams.push(patient_id);
    }

    if (appointment_id) {
      paramCount++;
      baseQuery += ` AND ci.appointment_id = $${paramCount}`;
      countQuery += ` AND ci.appointment_id = $${paramCount}`;
      queryParams.push(appointment_id);
    }

    if (start_date) {
      paramCount++;
      baseQuery += ` AND DATE(ci.check_in_time) >= $${paramCount}`;
      countQuery += ` AND DATE(ci.check_in_time) >= $${paramCount}`;
      queryParams.push(start_date);
    }

    if (end_date) {
      paramCount++;
      baseQuery += ` AND DATE(ci.check_in_time) <= $${paramCount}`;
      countQuery += ` AND DATE(ci.check_in_time) <= $${paramCount}`;
      queryParams.push(end_date);
    }

    // Add sorting and pagination
    baseQuery += ` ORDER BY ci.check_in_time DESC`;
    
    const offset = (page - 1) * limit;
    paramCount++;
    baseQuery += ` LIMIT $${paramCount}`;
    queryParams.push(limit);
    
    paramCount++;
    baseQuery += ` OFFSET $${paramCount}`;
    queryParams.push(offset);

    // Execute queries
    const [checkInsResult, countResult] = await Promise.all([
      pool.query(baseQuery, queryParams),
      pool.query(countQuery, queryParams.slice(0, -2)) // Remove LIMIT and OFFSET params for count
    ]);

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      check_ins: checkInsResult.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_count: totalCount,
        has_previous: page > 1,
        has_next: page < totalPages
      }
    });

  } catch (error) {
    console.error('Error fetching check-ins:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

// Get single check-in by ID
export const getCheckInById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT ci.*, 
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             p.date_of_birth as patient_dob,
             p.gender as patient_gender,
             a.appointment_id,
             a.booking_number,
             cs.casesheet_id,
             cs.chief_complaint,
             cs.history_of_present_illness,
             cs.past_medical_history,
             cs.medications,
             cs.allergies
      FROM check_ins ci
      LEFT JOIN patients p ON ci.patient_id = p.patient_id
      LEFT JOIN appointments a ON ci.appointment_id = a.appointment_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      WHERE ci.check_in_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Check-in not found'
      });
    }

    res.json({
      check_in: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching check-in:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

// Get check-in by appointment ID
export const getCheckInByAppointmentId = async (req, res) => {
  try {
    const { appointment_id } = req.params;

    const query = `
      SELECT ci.*, 
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             cs.casesheet_id
      FROM check_ins ci
      LEFT JOIN patients p ON ci.patient_id = p.patient_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      WHERE ci.appointment_id = $1
    `;

    const result = await pool.query(query, [appointment_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Check-in not found for this appointment'
      });
    }

    res.json({
      check_in: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching check-in by appointment:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

// Update check-in notes
export const updateCheckIn = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const { notes } = req.body;

    // Check if check-in exists
    const checkQuery = 'SELECT * FROM check_ins WHERE check_in_id = $1';
    const checkResult = await client.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Check-in not found'
      });
    }

    const updateQuery = `
      UPDATE check_ins 
      SET notes = $1, updated_at = CURRENT_TIMESTAMP
      WHERE check_in_id = $2
      RETURNING *
    `;

    const result = await client.query(updateQuery, [notes || null, id]);
    
    await client.query('COMMIT');
    
    res.json({
      message: 'Check-in updated successfully',
      check_in: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating check-in:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  } finally {
    client.release();
  }
};

// Delete check-in (this will not delete the associated casesheet due to ON DELETE SET NULL)
export const deleteCheckIn = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;

    // Check if check-in exists
    const checkQuery = 'SELECT * FROM check_ins WHERE check_in_id = $1';
    const checkResult = await client.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Check-in not found'
      });
    }

    const deleteQuery = 'DELETE FROM check_ins WHERE check_in_id = $1 RETURNING *';
    const result = await client.query(deleteQuery, [id]);
    
    await client.query('COMMIT');
    
    res.json({
      message: 'Check-in deleted successfully',
      check_in: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting check-in:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  } finally {
    client.release();
  }
};

// Get check-ins by patient ID
export const getCheckInsByPatientId = async (req, res) => {
  try {
    const { patient_id } = req.params;
    const { page = 1, limit = 10 } = req.query;

    const offset = (page - 1) * limit;

    const query = `
      SELECT ci.*,
             a.appointment_id,
             a.booking_number,
             cs.casesheet_id
      FROM check_ins ci
      LEFT JOIN appointments a ON ci.appointment_id = a.appointment_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      WHERE ci.patient_id = $1
      ORDER BY ci.check_in_time DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) 
      FROM check_ins 
      WHERE patient_id = $1
    `;

    const [checkInsResult, countResult] = await Promise.all([
      pool.query(query, [patient_id, limit, offset]),
      pool.query(countQuery, [patient_id])
    ]);

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      check_ins: checkInsResult.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_count: totalCount,
        has_previous: page > 1,
        has_next: page < totalPages
      }
    });

  } catch (error) {
    console.error('Error fetching patient check-ins:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

//get check-in opd 
export const getCheckInOPD = async (req, res) => {
  try {
    const { page = 1, limit = 10, hospital_id } = req.query;
    const offset = (page - 1) * limit;
    
    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        error: 'Hospital ID is required'
      });
    }
    
    const query = `
      SELECT ci.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             a.appointment_id,
             a.booking_number,
             cs.casesheet_id
      FROM check_ins ci
      LEFT JOIN patients p ON ci.patient_id = p.patient_id
      LEFT JOIN appointments a ON ci.appointment_id = a.appointment_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      WHERE ci.check_in_type = 'OPD' 
        AND cs.status = 'open'
        AND p.hospital_id = $1
      ORDER BY ci.check_in_time DESC
      LIMIT $2 OFFSET $3
    `;
    
    const countQuery = `
      SELECT COUNT(*) 
      FROM check_ins ci
      LEFT JOIN patients p ON ci.patient_id = p.patient_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      WHERE ci.check_in_type = 'OPD' 
        AND cs.status = 'open'
        AND p.hospital_id = $1
    `;
    
    const [checkInsResult, countResult] = await Promise.all([
      pool.query(query, [hospital_id, parseInt(limit), parseInt(offset)]),
      pool.query(countQuery, [hospital_id])
    ]);
    
    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);
    
    res.json({
      check_ins: checkInsResult.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_count: totalCount,
        has_previous: page > 1,
        has_next: page < totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching OPD check-ins:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};


// Create inpatient check-in without appointment
export const createInpatientCheckIn = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      patient_id,
      hospital_id,
      notes,
      check_in_type = 'INPATIENT',
      created_by // Assuming this comes from auth middleware
    } = req.body;

    // Validate required fields
    if (!patient_id || !hospital_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Missing required fields: patient_id and hospital_id are required'
      });
    }

    // Check if patient exists
    const patientCheck = await client.query(
      'SELECT * FROM patients WHERE patient_id = $1 AND hospital_id = $2',
      [patient_id, hospital_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Patient not found in this hospital'
      });
    }

    // Step 1: Create casesheet with hospital_id and patient_id (no appointment_id)
    const casesheetQuery = `
      INSERT INTO casesheets (
        hospital_id,
        patient_id, 
        appointment_id,
        chief_complaint,
        history_of_present_illness,
        past_medical_history,
        medications,
        allergies,
        is_ipd
      ) VALUES ($1, $2, NULL, NULL, NULL, NULL, NULL, NULL, true)
      RETURNING casesheet_id
    `;

    const casesheetResult = await client.query(casesheetQuery, [hospital_id, patient_id]);
    const caseSheetId = casesheetResult.rows[0].casesheet_id;

    // Step 1a: Create encounter record for casesheet creation
    const caseSheetEncounterQuery = `
      INSERT INTO patient_encounters(
        hospital_id,
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING encounter_id
    `;
    
    // Simple text for case sheet creation
    const caseSheetEncounterDetails = {
      message: `Case sheet created for inpatient admission. Case Sheet ID: ${caseSheetId}`
    };
    
    await client.query(caseSheetEncounterQuery, [
      hospital_id,
      patient_id,
      caseSheetId,
      'CaseSheet Created',
      caseSheetEncounterDetails,
      created_by || null
    ]);

    // Step 2: Create check-in without appointment_id
    const checkInQuery = `
      INSERT INTO check_ins (
        patient_id,
        appointment_id,
        case_sheet_id,
        notes,
        check_in_type,
        check_in_time
      ) VALUES ($1, NULL, $2, $3, $4, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const checkInResult = await client.query(checkInQuery, [
      patient_id,
      caseSheetId,
      notes || null,
      check_in_type
    ]);

    const checkInData = checkInResult.rows[0];

    // Step 2a: Create encounter record for inpatient check-in
    const checkInEncounterQuery = `
      INSERT INTO patient_encounters(
        hospital_id,
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING encounter_id
    `;
    
    // Simple text for inpatient check-in
    const checkInEncounterDetails = {
      message: `Patient admitted as inpatient. Check-in ID: ${checkInData.check_in_id}`
    };
    
    await client.query(checkInEncounterQuery, [
      hospital_id,
      patient_id,
      caseSheetId,
      'Inpatient Check-In',
      checkInEncounterDetails,
      created_by || null
    ]);

    await client.query('COMMIT');
    
    res.status(201).json({
      message: 'Inpatient admission created successfully',
      check_in: checkInData,
      casesheet_id: caseSheetId,
      hospital_id: hospital_id,
      encounter_notes: 'Two encounter records created: CaseSheet Created and Inpatient Admission'
    });
    

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating inpatient admission:', error);
    
    if (error.code === '23503') { // Foreign key violation
      return res.status(400).json({
        error: 'Invalid patient_id or hospital_id'
      });
    }
    
    if (error.code === '23505') { // Unique violation
      return res.status(400).json({
        error: 'Inpatient admission already exists for this patient'
      });
    }
    
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  } finally {
    client.release();
  }
};

// Get inpatient check-ins
export const getCheckInInpatient = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;
    
    const query = `
      SELECT ci.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             a.appointment_id,
             a.booking_number,
             cs.casesheet_id
      FROM check_ins ci
      LEFT JOIN patients p ON ci.patient_id = p.patient_id
      LEFT JOIN appointments a ON ci.appointment_id = a.appointment_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      WHERE ci.check_in_type = 'INPATIENT' AND cs.status='open'
      ORDER BY ci.check_in_time DESC
      LIMIT $1 OFFSET $2     
    `;
    
    const countQuery = `
      SELECT COUNT(*) 
      FROM check_ins
      WHERE check_in_type = 'INPATIENT'
    `;
    
    const [checkInsResult, countResult] = await Promise.all([
      pool.query(query, [parseInt(limit), parseInt(offset)]),
      pool.query(countQuery)
    ]);
    
    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);
    
    res.json({
      check_ins: checkInsResult.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_count: totalCount,
        has_previous: page > 1,
        has_next: page < totalPages
      }
    });
  } catch (error) {
    console.error('Error fetching inpatient check-ins:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};
