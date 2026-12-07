import pool from '../config/database.js';

// Helper to safely format JSONB fields
const formatJSON = (val) => {
  if (val === null || val === undefined) return null;
  if (typeof val === 'object') return JSON.stringify(val);
  return val;
};

// 1. Create a new prescription
export const createPrescription = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      visit_id,
      prescribed_by,
      umr_no,
      examinations,
      investigations,
      medicine,
      preferred_diet,
      preferred_excersise,
      instructions
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!visit_id) {
      return res.status(400).json({
        success: false,
        message: 'Visit ID is required'
      });
    }

    if (!prescribed_by) {
      return res.status(400).json({
        success: false,
        message: 'Prescribed by (employee ID) is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate hospital exists and get hospital code
    const hospitalCheck = await client.query(
      'SELECT hospital_id, hospital_code, hospital_name FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );

    if (hospitalCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Hospital not found'
      });
    }

    const hospitalCode = hospitalCheck.rows[0].hospital_code || 'GG';

    // Validate visit exists and resolve UMR if not provided
    const visitCheck = await client.query(
      'SELECT visit_id, umr_no, patient_id FROM opd_visits WHERE visit_id = $1 AND hospital_id = $2',
      [visit_id, hospital_id]
    );

    if (visitCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    const resolvedUmrNo = umr_no || visitCheck.rows[0].umr_no || null;

    // Validate employee exists
    const employeeCheck = await client.query(
      'SELECT employee_id FROM employees WHERE employee_id = $1 AND hospital_id = $2',
      [prescribed_by, hospital_id]
    );

    if (employeeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Employee not found'
      });
    }

    // Generate prescription ID: GG-YYYYMMDD-XXXX
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const dateStr = `${year}${month}${day}`;

    // Get today's prescription count for this hospital
    const countResult = await client.query(
      `SELECT COUNT(*) as count 
       FROM prescriptions 
       WHERE hospital_id = $1 
       AND DATE(created_at) = CURRENT_DATE`,
      [hospital_id]
    );

    const todayCount = parseInt(countResult.rows[0]?.count || 0) + 1;
    const sequence = String(todayCount).padStart(4, '0');
    const prescription_id = `${hospitalCode}-${dateStr}-${sequence}`;

    // Insert prescription
    const query = `
      INSERT INTO prescriptions (
        prescription_id,
        hospital_id,
        visit_id,
        prescribed_by,
        umr_no,
        examinations,
        investigations,
        medicine,
        preferred_diet,
        preferred_excersise,
        instructions,
        prescription_date,
        created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7::jsonb, $8::jsonb, $9::jsonb, $10::jsonb, $11, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      prescription_id,
      hospital_id,
      visit_id,
      prescribed_by,
      resolvedUmrNo,
      examinations || null,
      formatJSON(investigations),
      formatJSON(medicine),
      formatJSON(preferred_diet),
      formatJSON(preferred_excersise),
      instructions || null
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Prescription created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating prescription:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating prescription',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all prescriptions with filters & pagination
export const getPrescriptions = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 20,
      visit_id,
      patient_id,
      umr_no,
      prescribed_by,
      start_date,
      end_date,
      search,
      sortBy = "created_at",
      sortOrder = "DESC"
    } = req.query;

    // Build WHERE conditions
    let whereConditions = [];
    let queryParams = [];
    let paramCounter = 1;

    if (hospital_id && hospital_id != '1') {
      whereConditions.push(`(p.hospital_id = $${paramCounter} OR p.hospital_id IS NULL)`);
      queryParams.push(hospital_id);
      paramCounter++;
    }

    if (visit_id) {
      whereConditions.push(`p.visit_id = $${paramCounter}`);
      queryParams.push(visit_id);
      paramCounter++;
    }

    if (patient_id || umr_no) {
      const inputId = patient_id || umr_no;
      let targetUmr = umr_no || null;
      let targetPid = patient_id || null;

      try {
        const pLookup = await pool.query(
          'SELECT patient_id, umr_no FROM patients WHERE patient_id::TEXT = $1 OR umr_no = $1 LIMIT 1',
          [inputId]
        );
        if (pLookup.rows.length > 0) {
          targetPid = pLookup.rows[0].patient_id;
          targetUmr = pLookup.rows[0].umr_no;
        }
      } catch (err) {
        console.warn('Patient lookup warning:', err);
      }

      whereConditions.push(`(
        p.umr_no = $${paramCounter} 
        OR p.umr_no = $${paramCounter + 1}
        OR p.umr_no = $${paramCounter + 2}
        OR pat.umr_no = $${paramCounter} 
        OR pat.umr_no = $${paramCounter + 1}
        OR pat.umr_no = $${paramCounter + 2}
        OR pat.patient_id::TEXT = $${paramCounter} 
        OR pat.patient_id::TEXT = $${paramCounter + 2}
        OR v.patient_id::TEXT = $${paramCounter} 
        OR v.patient_id::TEXT = $${paramCounter + 2}
        OR v.umr_no = $${paramCounter} 
        OR v.umr_no = $${paramCounter + 1}
        OR p.visit_id IN (SELECT visit_id FROM opd_visits WHERE patient_id::TEXT = $${paramCounter} OR patient_id::TEXT = $${paramCounter + 2} OR umr_no = $${paramCounter} OR umr_no = $${paramCounter + 1})
      )`);
      queryParams.push(inputId, targetUmr || inputId, targetPid ? String(targetPid) : inputId);
      paramCounter += 3;
    }

    if (prescribed_by) {
      whereConditions.push(`p.prescribed_by = $${paramCounter}`);
      queryParams.push(prescribed_by);
      paramCounter++;
    }

    if (start_date) {
      whereConditions.push(`DATE(p.created_at) >= $${paramCounter}`);
      queryParams.push(start_date);
      paramCounter++;
    }

    if (end_date) {
      whereConditions.push(`DATE(p.created_at) <= $${paramCounter}`);
      queryParams.push(end_date);
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(p.prescription_id ILIKE $${paramCounter} OR 
         p.umr_no ILIKE $${paramCounter} OR 
         p.examinations ILIKE $${paramCounter} OR 
         p.instructions ILIKE $${paramCounter} OR
         CONCAT(pat.first_name, ' ', pat.last_name) ILIKE $${paramCounter} OR
         CONCAT(e.first_name, ' ', e.last_name) ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM prescriptions p
      LEFT JOIN employees e ON p.prescribed_by = e.employee_id
      LEFT JOIN opd_visits v ON p.visit_id = v.visit_id
      LEFT JOIN patients pat ON (p.umr_no = pat.umr_no OR (v.patient_id IS NOT NULL AND v.patient_id = pat.patient_id))
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'prescription_date', 'prescription_id'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        p.prescription_id,
        p.hospital_id,
        p.visit_id,
        p.prescribed_by,
        p.umr_no,
        p.examinations,
        p.investigations,
        p.medicine,
        p.preferred_diet,
        p.preferred_excersise,
        p.instructions,
        p.prescription_date,
        p.created_at,
        pat.consult_doctor_id,
        COALESCE(
          NULLIF(TRIM(CONCAT(e.first_name, ' ', e.last_name)), ''),
          NULLIF(TRIM(CONCAT(doc.first_name, ' ', doc.last_name)), ''),
          'Attending Physician'
        ) AS prescribed_by_name,
        COALESCE(e.first_name, doc.first_name) AS doctor_first_name,
        COALESCE(e.last_name, doc.last_name) AS doctor_last_name,
        COALESCE(e.designation, doc.designation, 'Consultant') AS doctor_designation,
        COALESCE(e.specialization, doc.specialization, 'General Medicine') AS doctor_specialization,
        CONCAT(pat.first_name, ' ', pat.last_name) AS patient_name,
        pat.first_name AS patient_first_name,
        pat.last_name AS patient_last_name,
        pat.patient_id,
        EXTRACT(YEAR FROM AGE(CURRENT_DATE, pat.date_of_birth))::INTEGER AS age,
        pat.gender,
        c.phone_number,
        pat.blood_group,
        c.email_id AS email,
        pat.date_of_birth,
        v.visit_date,
        v.visit_type,
        v.cheif_complaint,
        v.pre_diagnosis,
        v.diagnosis,
        v.nurse_notes,
        v.doctor_notes,
        v.valid_date
      FROM prescriptions p
      LEFT JOIN opd_visits v ON p.visit_id = v.visit_id
      LEFT JOIN patients pat ON (p.umr_no = pat.umr_no OR (v.patient_id IS NOT NULL AND v.patient_id = pat.patient_id))
      LEFT JOIN employees e ON p.prescribed_by::TEXT = e.employee_id::TEXT
      LEFT JOIN employees doc ON pat.consult_doctor_id::TEXT = doc.employee_id::TEXT
      LEFT JOIN communication c ON pat.contact_id = c.contact_id
      ${whereClause}
      ORDER BY p.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Prescriptions retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching prescriptions:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching prescriptions',
      error: error.message
    });
  }
};

// 3. Get prescriptions by Patient ID or UMR with full visit details
export const getPrescriptionsByPatientId = async (req, res) => {
  try {
    const identifier = req.params.patientId || req.params.patient_id || req.query.patient_id || req.query.umr_no;
    const { hospital_id, umr_no } = req.query;

    if (!identifier && !umr_no) {
      return res.status(400).json({
        success: false,
        message: 'Patient ID or UMR number is required'
      });
    }

    const input = identifier || umr_no;
    let targetUmr = umr_no || null;
    let targetPid = null;

    // Look up the patient record to resolve both patient_id and umr_no
    try {
      const patientCheck = await pool.query(
        `SELECT patient_id, umr_no FROM patients 
         WHERE patient_id::TEXT = $1 OR umr_no = $1 OR umr_no ILIKE $1 
         LIMIT 1`,
        [input]
      );

      if (patientCheck.rows.length > 0) {
        targetPid = patientCheck.rows[0].patient_id;
        targetUmr = patientCheck.rows[0].umr_no;
      }
    } catch (lookupErr) {
      console.warn('Patient lookup warning in getPrescriptionsByPatientId:', lookupErr);
    }

    let query = `
      SELECT 
        p.prescription_id,
        p.hospital_id,
        p.visit_id,
        p.prescribed_by,
        p.umr_no,
        p.examinations,
        p.investigations,
        p.medicine,
        p.preferred_diet,
        p.preferred_excersise,
        p.instructions,
        p.prescription_date,
        p.created_at,
        pat.consult_doctor_id,
        COALESCE(
          NULLIF(TRIM(CONCAT(e.first_name, ' ', e.last_name)), ''),
          NULLIF(TRIM(CONCAT(doc.first_name, ' ', doc.last_name)), ''),
          'Attending Physician'
        ) AS prescribed_by_name,
        COALESCE(e.first_name, doc.first_name) AS doctor_first_name,
        COALESCE(e.last_name, doc.last_name) AS doctor_last_name,
        COALESCE(e.designation, doc.designation, 'Consultant') AS doctor_designation,
        COALESCE(e.specialization, doc.specialization, 'General Medicine') AS doctor_specialization,
        CONCAT(pat.first_name, ' ', pat.last_name) AS patient_name,
        pat.first_name AS patient_first_name,
        pat.last_name AS patient_last_name,
        pat.patient_id,
        EXTRACT(YEAR FROM AGE(CURRENT_DATE, pat.date_of_birth))::INTEGER AS age,
        pat.gender,
        c.phone_number,
        pat.blood_group,
        c.email_id AS email,
        pat.date_of_birth,
        v.visit_date,
        v.visit_type,
        v.cheif_complaint,
        v.pre_diagnosis,
        v.diagnosis,
        v.nurse_notes,
        v.doctor_notes,
        v.valid_date
      FROM prescriptions p
      LEFT JOIN opd_visits v ON p.visit_id = v.visit_id
      LEFT JOIN patients pat ON (p.umr_no = pat.umr_no OR (v.patient_id IS NOT NULL AND v.patient_id = pat.patient_id))
      LEFT JOIN employees e ON p.prescribed_by::TEXT = e.employee_id::TEXT
      LEFT JOIN employees doc ON pat.consult_doctor_id::TEXT = doc.employee_id::TEXT
      LEFT JOIN communication c ON pat.contact_id = c.contact_id
      WHERE (
        p.umr_no = $1 
        OR p.umr_no = $2
        OR p.umr_no = $3
        OR pat.umr_no = $1 
        OR pat.umr_no = $2
        OR pat.umr_no = $3
        OR pat.patient_id::TEXT = $1 
        OR pat.patient_id::TEXT = $3
        OR v.patient_id::TEXT = $1 
        OR v.patient_id::TEXT = $3
        OR v.umr_no = $1 
        OR v.umr_no = $2
        OR v.umr_no = $3
        OR p.visit_id IN (SELECT visit_id FROM opd_visits WHERE patient_id::TEXT = $1 OR patient_id::TEXT = $3 OR umr_no = $1 OR umr_no = $2 OR umr_no = $3)
      )
    `;

    const queryParams = [input, targetUmr || input, targetPid ? String(targetPid) : input];
    let paramCounter = 4;

    if (hospital_id && hospital_id != '1') {
      query += ` AND (p.hospital_id = $${paramCounter} OR p.hospital_id IS NULL)`;
      queryParams.push(hospital_id);
      paramCounter++;
    }

    query += ` ORDER BY p.created_at DESC`;

    const result = await pool.query(query, queryParams);

    res.status(200).json({
      success: true,
      message: 'Patient prescriptions retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching prescriptions by patient ID / UMR:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching prescriptions by patient ID / UMR',
      error: error.message
    });
  }
};

// 4. Get a single prescription by Prescription ID
export const getPrescriptionById = async (req, res) => {
  try {
    const { id } = req.params;
    const { hospital_id } = req.query;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Prescription ID is required'
      });
    }

    let query = `
      SELECT 
        p.prescription_id,
        p.hospital_id,
        p.visit_id,
        p.prescribed_by,
        p.umr_no,
        p.examinations,
        p.investigations,
        p.medicine,
        p.preferred_diet,
        p.preferred_excersise,
        p.instructions,
        p.prescription_date,
        p.created_at,
        pat.consult_doctor_id,
        COALESCE(
          NULLIF(TRIM(CONCAT(e.first_name, ' ', e.last_name)), ''),
          NULLIF(TRIM(CONCAT(doc.first_name, ' ', doc.last_name)), ''),
          'Attending Physician'
        ) AS prescribed_by_name,
        COALESCE(e.first_name, doc.first_name) AS doctor_first_name,
        COALESCE(e.last_name, doc.last_name) AS doctor_last_name,
        COALESCE(e.designation, doc.designation, 'Consultant') AS doctor_designation,
        COALESCE(e.specialization, doc.specialization, 'General Medicine') AS doctor_specialization,
        CONCAT(pat.first_name, ' ', pat.last_name) AS patient_name,
        pat.first_name AS patient_first_name,
        pat.last_name AS patient_last_name,
        pat.patient_id,
        EXTRACT(YEAR FROM AGE(CURRENT_DATE, pat.date_of_birth))::INTEGER AS age,
        pat.gender,
        c.phone_number,
        pat.blood_group,
        c.email_id AS email,
        pat.date_of_birth,
        v.visit_date,
        v.visit_type,
        v.cheif_complaint,
        v.pre_diagnosis,
        v.diagnosis,
        v.nurse_notes,
        v.doctor_notes,
        v.valid_date
      FROM prescriptions p
      LEFT JOIN opd_visits v ON p.visit_id = v.visit_id
      LEFT JOIN patients pat ON (p.umr_no = pat.umr_no OR v.patient_id = pat.patient_id)
      LEFT JOIN employees e ON p.prescribed_by::TEXT = e.employee_id::TEXT
      LEFT JOIN employees doc ON pat.consult_doctor_id::TEXT = doc.employee_id::TEXT
      LEFT JOIN communication c ON pat.contact_id = c.contact_id
      WHERE p.prescription_id = $1
    `;

    const queryParams = [id];
    if (hospital_id) {
      query += ` AND p.hospital_id = $2`;
      queryParams.push(hospital_id);
    }

    const result = await pool.query(query, queryParams);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Prescription not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching prescription by ID:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching prescription by ID',
      error: error.message
    });
  }
};