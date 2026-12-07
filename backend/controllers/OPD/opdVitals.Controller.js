import pool from '../../config/database.js';

// Create a new vital record
export const createVital = async (req, res) => {
  try {
    const {
      hospital_id,
      patient_id,
      visit_id,
      casesheet_id,
      admission_id,
      source = 'OPD',
      blood_pressure_systolic,
      blood_pressure_diastolic,
      heart_rate,
      pulse_rate,
      respiratory_rate,
      spO2,
      spo2,
      temperature,
      weight,
      weight_kg,
      height,
      height_cm,
      blood_glucose,
      blood_sugar,
      pain_score,
      pain_level,
      notes,
      created_by
    } = req.body;

    // Validate required fields
    if (!hospital_id || !patient_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id and patient_id are required fields'
      });
    }

    const resolvedHeartRate = heart_rate !== undefined && heart_rate !== '' ? heart_rate : (pulse_rate !== undefined && pulse_rate !== '' ? pulse_rate : null);
    const resolvedSpo2 = spo2 !== undefined && spo2 !== '' ? spo2 : (spO2 !== undefined && spO2 !== '' ? spO2 : null);
    const resolvedWeight = weight !== undefined && weight !== '' ? weight : (weight_kg !== undefined && weight_kg !== '' ? weight_kg : null);
    const resolvedHeight = height !== undefined && height !== '' ? height : (height_cm !== undefined && height_cm !== '' ? height_cm : null);
    const resolvedBloodGlucose = blood_glucose !== undefined && blood_glucose !== '' ? blood_glucose : (blood_sugar !== undefined && blood_sugar !== '' ? blood_sugar : null);
    const resolvedPainScore = pain_score !== undefined && pain_score !== '' ? pain_score : (pain_level !== undefined && pain_level !== '' ? pain_level : null);

    const query = `
      INSERT INTO opd_vitals (
        hospital_id,
        patient_id,
        visit_id,
        casesheet_id,
        admission_id,
        source,
        blood_pressure_systolic,
        blood_pressure_diastolic,
        heart_rate,
        respiratory_rate,
        spo2,
        temperature,
        weight,
        height,
        blood_glucose,
        pain_score,
        notes,
        created_by,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *;
    `;

    const values = [
      hospital_id,
      patient_id,
      visit_id || null,
      casesheet_id || null,
      admission_id || null,
      source || 'OPD',
      blood_pressure_systolic ? parseInt(blood_pressure_systolic, 10) : null,
      blood_pressure_diastolic ? parseInt(blood_pressure_diastolic, 10) : null,
      resolvedHeartRate ? parseInt(resolvedHeartRate, 10) : null,
      respiratory_rate ? parseInt(respiratory_rate, 10) : null,
      resolvedSpo2 ? parseFloat(resolvedSpo2) : null,
      temperature ? parseFloat(temperature) : null,
      resolvedWeight ? parseFloat(resolvedWeight) : null,
      resolvedHeight ? parseFloat(resolvedHeight) : null,
      resolvedBloodGlucose ? parseFloat(resolvedBloodGlucose) : null,
      resolvedPainScore !== null ? parseInt(resolvedPainScore, 10) : null,
      notes || null,
      created_by || null
    ];

    const result = await pool.query(query, values);

    res.status(201).json({
      success: true,
      message: 'Vital record created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating vital record:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Display/Get vitals with optional filters
export const getVitals = async (req, res) => {
  try {
    const { 
      patient_id, 
      visit_id,
      admission_id,
      hospital_id,
      limit = 50,
      offset = 0,
      from_date,
      to_date
    } = req.query;

    let query = `
      SELECT 
        v.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name
      FROM opd_vitals v
      LEFT JOIN patients p ON v.patient_id = p.patient_id
      LEFT JOIN employees e ON v.created_by = e.employee_id
      WHERE 1=1
    `;

    const values = [];
    let paramCount = 1;

    if (patient_id) {
      query += ` AND v.patient_id = $${paramCount}`;
      values.push(patient_id);
      paramCount++;
    }

    if (visit_id) {
      query += ` AND v.visit_id = $${paramCount}`;
      values.push(visit_id);
      paramCount++;
    }

    if (admission_id) {
      query += ` AND v.admission_id = $${paramCount}`;
      values.push(admission_id);
      paramCount++;
    }

    if (hospital_id) {
      query += ` AND v.hospital_id = $${paramCount}`;
      values.push(hospital_id);
      paramCount++;
    }

    if (from_date) {
      query += ` AND v.created_at >= $${paramCount}`;
      values.push(from_date);
      paramCount++;
    }

    if (to_date) {
      query += ` AND v.created_at <= $${paramCount}`;
      values.push(to_date);
      paramCount++;
    }

    // Order by most recent first
    query += ` ORDER BY v.created_at DESC LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(parseInt(limit), parseInt(offset));

    const result = await pool.query(query, values);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM opd_vitals v
      WHERE 1=1
    `;

    const countValues = [];
    let countParam = 1;

    if (patient_id) {
      countQuery += ` AND v.patient_id = $${countParam}`;
      countValues.push(patient_id);
      countParam++;
    }

    if (visit_id) {
      countQuery += ` AND v.visit_id = $${countParam}`;
      countValues.push(visit_id);
      countParam++;
    }

    if (admission_id) {
      countQuery += ` AND v.admission_id = $${countParam}`;
      countValues.push(admission_id);
      countParam++;
    }

    if (hospital_id) {
      countQuery += ` AND v.hospital_id = $${countParam}`;
      countValues.push(hospital_id);
      countParam++;
    }

    if (from_date) {
      countQuery += ` AND v.created_at >= $${countParam}`;
      countValues.push(from_date);
      countParam++;
    }

    if (to_date) {
      countQuery += ` AND v.created_at <= $${countParam}`;
      countValues.push(to_date);
      countParam++;
    }

    const countResult = await pool.query(countQuery, countValues);

    res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        total: parseInt(countResult.rows[0].total),
        limit: parseInt(limit),
        offset: parseInt(offset)
      }
    });
  } catch (error) {
    console.error('Error fetching vitals:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get a single vital record by ID
export const getVitalById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        v.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name
      FROM opd_vitals v
      LEFT JOIN patients p ON v.patient_id = p.patient_id
      LEFT JOIN employees e ON v.created_by = e.employee_id
      WHERE v.vital_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Vital record not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching vital record:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get vitals based on casesheet_id
export const getVitalsByCasesheetId = async (req, res) => {
  try {
    const { patient_id, hospital_id } = req.query;

    // Validate required fields
    if (!patient_id) {
      return res.status(400).json({
        success: false,
        message: 'patient_id is required'
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const query = `
      SELECT 
        v.vital_id,
        v.hospital_id,
        v.patient_id,
        v.casesheet_id,
        v.visit_id,
        v.admission_id,
        COALESCE(v.source, 'OPD') as source,
        v.blood_pressure_systolic,
        v.blood_pressure_diastolic,
        v.heart_rate,
        v.respiratory_rate,
        v.spo2,
        v.temperature,
        v.weight,
        v.height,
        v.blood_glucose,
        v.pain_score,
        v.notes,
        v.created_by,
        v.created_at,
        v.updated_at,
        CONCAT(e.first_name, ' ', e.last_name) as created_by_name
      FROM opd_vitals v
      LEFT JOIN employees e ON v.created_by = e.employee_id
      WHERE v.patient_id = $1 
        AND v.hospital_id = $2
      ORDER BY v.created_at DESC
    `;

    const result = await pool.query(query, [patient_id, hospital_id]);

    return res.status(200).json({
      success: true,
      message: 'Vitals retrieved successfully',
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error('Error fetching vitals by casesheet_id:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get vitals based on patient_id
export const getVitalsByPatientId = async (req, res) => {
  try {
    const { patient_id, hospital_id } = req.query;

    // Validate required fields
    if (!patient_id) {
      return res.status(400).json({
        success: false,
        message: 'patient_id is required'
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const query = `
      SELECT 
        v.vital_id,
        v.hospital_id,
        v.patient_id,
        v.casesheet_id,
        v.visit_id,
        v.admission_id,
        COALESCE(v.source, 'OPD') as source,
        v.blood_pressure_systolic,
        v.blood_pressure_diastolic,
        v.heart_rate,
        v.respiratory_rate,
        v.spo2,
        v.temperature,
        v.weight,
        v.height,
        v.blood_glucose,
        v.pain_score,
        v.notes,
        v.created_by,
        v.created_at,
        v.updated_at,
        CONCAT(e.first_name, ' ', e.last_name) as created_by_name
      FROM opd_vitals v
      LEFT JOIN employees e ON v.created_by = e.employee_id
      WHERE v.patient_id = $1 
        AND v.hospital_id = $2
      ORDER BY v.created_at DESC
    `;

    const result = await pool.query(query, [patient_id, hospital_id]);

    return res.status(200).json({
      success: true,
      message: 'Vitals retrieved successfully',
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error('Error fetching vitals by patient_id:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};