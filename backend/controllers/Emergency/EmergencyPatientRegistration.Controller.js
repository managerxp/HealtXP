import pool from '../../config/database.js';

// Create a new emergency registration
export const createEmergencyRegistration = async (req, res) => {
  try {
    const {
      temp_patent_name,
      gender,
      age,
      arrival_datetime,
      arrival_mode,
      emergency_type,
      brought_by,
      created_by,
      hospital_id  // Added hospital_id to destructuring
    } = req.body;

    // Basic validation - added hospital_id validation
    if (!temp_patent_name || !gender || !age || !hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Patient name, gender, age, and hospital_id are required'
      });
    }

    const query = `
      INSERT INTO emergency_registrations 
      (temp_patent_name, gender, age, arrival_datetime, arrival_mode, 
       emergency_type, brought_by, created_by, hospital_id)  -- Added hospital_id column
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)  -- Updated to 9 parameters
      RETURNING *
    `;

    const values = [
      temp_patent_name,
      gender,
      age,
      arrival_datetime || new Date(),
      arrival_mode || null,
      emergency_type || null,
      brought_by || null,
      created_by || req.user?.id,
      hospital_id  // Added hospital_id value
    ];

    const { rows } = await pool.query(query, values);
    
    return res.status(201).json({
      success: true,
      message: 'Emergency registration created successfully',
      data: {
        ...rows[0],
        hospital_id: hospital_id  // Added hospital_id to response
      }
    });
  } catch (error) {
    console.error('Error creating emergency registration:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// View all emergency registrations
export const getAllEmergencyRegistrations = async (req, res) => {
  try {
    const { 
      status = 'Active',
      page = 1, 
      limit = 20,
      search,
      emergency_type,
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
        emergency_id,
        temp_patent_name,
        gender,
        age,
        arrival_datetime,
        arrival_mode,
        emergency_type,
        brought_by,
        status,
        created_at,
        created_by
      FROM emergency_registrations 
      WHERE hospital_id = $1  -- Added hospital_id filter
        AND status = $2
    `;
    
    let values = [hospital_id, status];
    let paramCount = 3;

    // Add search filter
    if (search) {
      query += ` AND (
        temp_patent_name ILIKE $${paramCount} OR 
        emergency_type ILIKE $${paramCount} OR
        brought_by ILIKE $${paramCount}
      )`;
      values.push(`%${search}%`);
      paramCount++;
    }

    // Add emergency type filter
    if (emergency_type) {
      query += ` AND emergency_type = $${paramCount}`;
      values.push(emergency_type);
      paramCount++;
    }

    // Add date range filter
    if (from_date) {
      query += ` AND DATE(created_at) >= $${paramCount}`;
      values.push(from_date);
      paramCount++;
    }
    
    if (to_date) {
      query += ` AND DATE(created_at) <= $${paramCount}`;
      values.push(to_date);
      paramCount++;
    }

    // Add ordering
    query += ` ORDER BY arrival_datetime DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    query += ` LIMIT $${paramCount} OFFSET $${paramCount + 1}`;
    values.push(limit, offset);

    const { rows } = await pool.query(query, values);

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM emergency_registrations 
      WHERE hospital_id = $1
        AND status = $2
    `;
    const countParams = [hospital_id, status];
    const countResult = await pool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    return res.status(200).json({
      success: true,
      message: 'Emergency registrations retrieved successfully',
      data: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching emergency registrations:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// View single emergency registration by ID
export const getEmergencyRegistrationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Registration ID is required'
      });
    }

    const query = `
      SELECT 
        emergency_id,
        temp_patent_name,
        gender,
        age,
        arrival_datetime,
        arrival_mode,
        emergency_type,
        brought_by,
        status,
        created_at,
        created_by
      FROM emergency_registrations 
      WHERE emergency_id = $1
    `;

    const { rows } = await pool.query(query, [id]);

    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Emergency registration not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Emergency registration retrieved successfully',
      data: rows[0]
    });
  } catch (error) {
    console.error('Error fetching emergency registration:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// View active emergency registrations (convenience function)
export const getActiveEmergencyRegistrations = async (req, res) => {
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
        emergency_id,
        temp_patent_name,
        gender,
        age,
        arrival_datetime,
        arrival_mode,
        emergency_type,
        brought_by,
        status,
        created_at
      FROM emergency_registrations 
      WHERE hospital_id = $1  -- Added hospital_id filter
        AND status = 'Active'
        AND vitals_status = 'FALSE'
      ORDER BY arrival_datetime DESC
      LIMIT $2 OFFSET $3
    `;

    const offset = (page - 1) * limit;
    const { rows } = await pool.query(query, [hospital_id, limit, offset]);

    // Get total count - added hospital_id filter
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM emergency_registrations 
      WHERE hospital_id = $1
        AND status = 'Active'
    `;
    const countResult = await pool.query(countQuery, [hospital_id]);
    const total = parseInt(countResult.rows[0].total);

    return res.status(200).json({
      success: true,
      message: 'Active emergency registrations retrieved successfully',
      data: rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    console.error('Error fetching active emergency registrations:', error);
    return res.status(500).json({
      success: false,
      message: 'Server error',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};