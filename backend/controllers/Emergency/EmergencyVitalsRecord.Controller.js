import pool from '../../config/database.js';

// Create a new vital sign record
export const createVitalSign = async (req, res) => {
  const client = await pool.connect(); // Get a client for transaction
  
  try {
    await client.query('BEGIN'); // Start transaction

    const {
      emergency_id,
      vital_sign,
      remarks,
      recorded_by
    } = req.body;

    // Basic validation
    if (!emergency_id || !vital_sign) {
      return res.status(400).json({
        success: false,
        message: 'Emergency ID and vital sign data are required'
      });
    }

    // Validate vital_sign is a valid object
    let parsedVitalSign;
    try {
      parsedVitalSign = typeof vital_sign === 'string' ? JSON.parse(vital_sign) : vital_sign;
      
      // Ensure it's an object
      if (typeof parsedVitalSign !== 'object' || parsedVitalSign === null) {
        throw new Error('Vital sign must be a valid JSON object');
      }
    } catch (error) {
      return res.status(400).json({
        success: false,
        message: 'Invalid vital sign format. Must be valid JSON object'
      });
    }

    // 1. First, insert the vital sign record
    const insertVitalSignQuery = `
      INSERT INTO emergency_vital_signs 
      (emergency_id, vital_sign, remarks, recorded_by)
      VALUES ($1, $2, $3, $4)
      RETURNING *
    `;

    const vitalSignValues = [
      emergency_id,
      parsedVitalSign,
      remarks || null,
      recorded_by || req.user?.id
    ];

    const vitalSignResult = await client.query(insertVitalSignQuery, vitalSignValues);
    
    // 2. Update the emergency registration to set vitals_status to true
    const updateEmergencyQuery = `
      UPDATE emergency_registrations 
      SET vitals_status = TRUE
      WHERE emergency_id = $1
      RETURNING emergency_id, vitals_status
    `;

    const updateResult = await client.query(updateEmergencyQuery, [emergency_id]);
    
    // Check if emergency registration was found and updated
    if (updateResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Emergency registration not found'
      });
    }

    await client.query('COMMIT'); // Commit transaction
    
    return res.status(201).json({
      success: true,
      message: 'Vital sign recorded successfully and emergency status updated',
      data: {
        vital_sign: vitalSignResult.rows[0],
        emergency_update: updateResult.rows[0]
      }
    });
  } catch (error) {
    await client.query('ROLLBACK'); // Rollback transaction on error
    console.error('Error creating vital sign:', error);
    
    // Handle foreign key violation
    if (error.code === '23503') {
      return res.status(404).json({
        success: false,
        message: 'Emergency registration or employee not found'
      });
    }
    
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release(); // Release the client back to the pool
  }
};

// View all vital sign records
export const getAllVitalSigns = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 20,
      search,
      emergency_id,
      recorded_by,
      from_date,
      to_date,
      hospital_id  // Added hospital_id from query params
    } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    let query = `
      SELECT 
        vs.vital_id,
        vs.emergency_id,
        vs.vital_sign,
        vs.remarks,
        vs.recorded_at,
        vs.recorded_by,
        er.temp_patent_name as patient_name,
        er.age,
        er.gender,
        er.arrival_mode,
        er.arrival_datetime
      FROM emergency_vital_signs vs
      LEFT JOIN emergency_registrations er ON vs.emergency_id = er.emergency_id
      LEFT JOIN employees emp ON vs.recorded_by = emp.employee_id
      WHERE er.hospital_id = $1  -- Added hospital_id filter
    `;
    
    let values = [hospital_id];
    let paramCount = 2;

    // Add search filter
    if (search) {
      query += ` AND (
        er.temp_patent_name ILIKE $${paramCount} OR 
        vs.remarks ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    // Add emergency_id filter
    if (emergency_id) {
      query += ` AND vs.emergency_id = $${paramCount}`;
      values.push(emergency_id);
      paramCount++;
    }

    // Add recorded_by filter
    if (recorded_by) {
      query += ` AND vs.recorded_by = $${paramCount}`;
      values.push(recorded_by);
      paramCount++;
    }

    // Add date range filter
    if (from_date) {
      query += ` AND DATE(vs.recorded_at) >= $${paramCount}`;
      values.push(from_date);
      paramCount++;
    }
    
    if (to_date) {
      query += ` AND DATE(vs.recorded_at) <= $${paramCount}`;
      values.push(to_date);
      paramCount++;
    }

    // Add ordering
    query += ` ORDER BY vs.recorded_at DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(limit, offset);

    const { rows } = await pool.query(query, values);

    // Get total count for pagination - added hospital_id filter
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM emergency_vital_signs vs
      LEFT JOIN emergency_registrations er ON vs.emergency_id = er.emergency_id
      WHERE er.hospital_id = $1
    `;
    
    let countParams = [hospital_id];
    let countParamCount = 2;

    // Apply same filters to count query
    if (search) {
      countQuery += ` AND (
        er.temp_patent_name ILIKE $${countParamCount} OR 
        vs.remarks ILIKE $${countParamCount}
      )`;
      countParams.push(`%${search}%`);
      countParamCount++;
    }

    if (emergency_id) {
      countQuery += ` AND vs.emergency_id = $${countParamCount}`;
      countParams.push(emergency_id);
      countParamCount++;
    }

    if (recorded_by) {
      countQuery += ` AND vs.recorded_by = $${countParamCount}`;
      countParams.push(recorded_by);
      countParamCount++;
    }

    if (from_date) {
      countQuery += ` AND DATE(vs.recorded_at) >= $${countParamCount}`;
      countParams.push(from_date);
      countParamCount++;
    }
    
    if (to_date) {
      countQuery += ` AND DATE(vs.recorded_at) <= $${countParamCount}`;
      countParams.push(to_date);
    }

    const countResult = await pool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    return res.status(200).json({
      success: true,
      message: 'Vital signs retrieved successfully',
      data: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching vital signs:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// View single vital sign record by ID
export const getVitalSignById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Vital sign ID is required'
      });
    }

    const query = `
      SELECT 
        vs.vital_id,
        vs.emergency_id,
        vs.vital_sign,
        vs.remarks,
        vs.recorded_at,
        vs.recorded_by,
        er.temp_patent_name as patient_name,
        er.age,
        er.gender,
        er.arrival_mode,
        er.emergency_type,
        CONCAT_WS(' ', emp.first_name, emp.last_name) as recorded_by_name,
        emp.role as recorded_by_role
      FROM emergency_vital_signs vs
      LEFT JOIN emergency_registrations er ON vs.emergency_id = er.emergency_id
      LEFT JOIN employees emp ON vs.recorded_by = emp.employee_id
      WHERE vs.vital_id = $1
    `;

    const { rows } = await pool.query(query, [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Vital sign record not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Vital sign retrieved successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching vital sign:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// View vital signs by emergency ID (convenience function)
export const getVitalSignsByEmergencyId = async (req, res) => {
  try {
    const { emergency_id } = req.params;
    const { page = 1, limit = 50 } = req.query;

    if (!emergency_id) {
      return res.status(400).json({
        success: false,
        message: 'Emergency ID is required'
      });
    }

    // First verify emergency exists
    const emergencyCheck = await pool.query(
      'SELECT emergency_id, temp_patent_name FROM emergency_registrations WHERE emergency_id = $1',
      [emergency_id]
    );

    if (emergencyCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Emergency registration not found'
      });
    }

    const query = `
      SELECT 
        vs.vital_id,
        vs.vital_sign,
        vs.remarks,
        vs.recorded_at,
        vs.recorded_by,
        CONCAT_WS(' ', emp.first_name, emp.last_name) as recorded_by_name,
        emp.role as recorded_by_role
      FROM emergency_vital_signs vs
      LEFT JOIN employees emp ON vs.recorded_by = emp.employee_id
      WHERE vs.emergency_id = $1
      ORDER BY vs.recorded_at DESC
      LIMIT $2 OFFSET $3
    `;

    const offset = (page - 1) * limit;
    const { rows } = await pool.query(query, [emergency_id, limit, offset]);

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM emergency_vital_signs 
      WHERE emergency_id = $1
    `;
    
    const countResult = await pool.query(countQuery, [emergency_id]);
    const total = parseInt(countResult.rows[0].total);

    // Get latest vital sign
    const latestQuery = `
      SELECT vital_sign, recorded_at, recorded_by
      FROM emergency_vital_signs
      WHERE emergency_id = $1
      ORDER BY recorded_at DESC
      LIMIT 1
    `;
    
    const latestResult = await pool.query(latestQuery, [emergency_id]);

    return res.status(200).json({
      success: true,
      message: 'Vital signs retrieved successfully',
      emergency_info: emergencyCheck.rows[0],
      data: rows,
      latest_vital_sign: latestResult.rows[0] || null,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching vital signs by emergency:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get pending vital signs with patient info
export const getPendingVitalSignsWithPatientInfo = async (req, res) => {
  try {
    const { page = 1, limit = 20, hospital_id } = req.query;  // Added hospital_id

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const query = `
      SELECT
        vs.vital_id,
        vs.emergency_id,
        vs.vital_sign,
        vs.remarks,
        vs.recorded_at,
        vs.recorded_by,
        er.temp_patent_name as patient_name,
        er.age,
        er.gender,
        er.arrival_mode,
        er.arrival_datetime
      FROM emergency_vital_signs vs
      LEFT JOIN emergency_registrations er ON vs.emergency_id = er.emergency_id
      WHERE er.hospital_id = $1  -- Added hospital_id filter
        AND vs.decision_status = 'Pending'
      ORDER BY vs.recorded_at DESC
      LIMIT $2 OFFSET $3
    `;

    const offset = (page - 1) * limit;
    const { rows } = await pool.query(query, [hospital_id, limit, offset]);
    
    // Get total count for pagination - added hospital_id filter
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM emergency_vital_signs vs
      LEFT JOIN emergency_registrations er ON vs.emergency_id = er.emergency_id
      WHERE er.hospital_id = $1
        AND vs.decision_status = 'Pending'
    `;
    const countResult = await pool.query(countQuery, [hospital_id]);
    const total = parseInt(countResult.rows[0].total);
    
    return res.status(200).json({
      success: true,
      message: 'Vital signs with patient info retrieved successfully',
      data: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching vital signs with patient info:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
