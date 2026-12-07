import pool from "../config/database.js";

// Create new referral
export const createReferral = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    const {
      patient_id,
      appointment_id = null,
      is_same_hospital = false,
      referring_hospital_name,
      referring_physician_name,
      physician_phone_number,
      physician_email,
      reason_for_referral,
      preferred_department, // Department name as string
      emp_id, // Employee ID for the referred doctor
      additional_notes,
      priority = 'routine',
      referral_date = new Date()
    } = req.body;

    // Validate required fields
    if (!patient_id || !reason_for_referral) {
      return res.status(400).json({
        success: false,
        message: "Patient ID and reason for referral are required"
      });
    }

    // Prepare referral details JSON
    const referralDetails = {
      referring_hospital_name,
      referring_physician_name,
      physician_phone_number,
      physician_email,
      preferred_department,
      referred_doctor_id: emp_id,
      additional_notes,
      priority
    };

    // Insert referral
    const query = `
      INSERT INTO referrals (
        patient_id, appointment_id, is_same_hospital, referral_details,
        referring_hospital_name, referring_physician_name, physician_phone_number,
        physician_email, reason_for_referral, preferred_department, additional_notes,
        priority, referral_date
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
      RETURNING *
    `;

    const values = [
      patient_id,
      appointment_id,
      is_same_hospital,
      referralDetails,
      referring_hospital_name,
      referring_physician_name,
      physician_phone_number,
      physician_email,
      reason_for_referral,
      preferred_department,
      additional_notes,
      priority,
      referral_date
    ];

    const result = await client.query(query, values);
    
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: "Referral created successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error creating referral:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get all referrals with patient and department details
export const getAllReferrals = async (req, res) => {
  try {
    const { page = 1, limit = 10, status, department, priority } = req.query;
    const offset = (page - 1) * limit;

    let whereConditions = [];
    let queryParams = [];
    let paramCount = 0;

    // Build WHERE clause dynamically
    if (status) {
      paramCount++;
      whereConditions.push(`r.status = $${paramCount}`);
      queryParams.push(status);
    }

    if (department) {
      paramCount++;
      whereConditions.push(`r.preferred_department ILIKE $${paramCount}`);
      queryParams.push(`%${department}%`);
    }

    if (priority) {
      paramCount++;
      whereConditions.push(`r.priority = $${paramCount}`);
      queryParams.push(priority);
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}` 
      : '';

    // Main query with joins
    const query = `
      SELECT 
        r.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        e.first_name AS doctor_first_name,
        e.last_name AS doctor_last_name,
        e.designation AS doctor_designation,
        d.department AS department_name
      FROM referrals r
      LEFT JOIN patients p ON r.patient_id = p.patient_id
      LEFT JOIN employees e ON (r.referral_details->>'referred_doctor_id')::INT = e.employee_id
      LEFT JOIN departments d ON r.preferred_department = d.department
      ${whereClause}
      ORDER BY r.referral_date DESC, r.created_at DESC
      LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}
    `;

    queryParams.push(limit, offset);

    const result = await pool.query(query, queryParams);

    // Count query for pagination
    const countQuery = `
      SELECT COUNT(*) 
      FROM referrals r
      ${whereClause}
    `;

    const countResult = await pool.query(
      countQuery, 
      whereConditions.length > 0 ? queryParams.slice(0, -2) : []
    );

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalCount,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error("Error fetching referrals:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get referral by ID
export const getReferralById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        r.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        p.gender AS patient_gender,
        p.date_of_birth AS patient_dob,
        p.blood_group,
        e.first_name AS doctor_first_name,
        e.last_name AS doctor_last_name,
        e.designation AS doctor_designation,
        e.specialization,
        d.department AS department_name,
        a.appointment_id,
        a.status AS appointment_status
      FROM referrals r
      LEFT JOIN patients p ON r.patient_id = p.patient_id
      LEFT JOIN employees e ON (r.referral_details->>'referred_doctor_id')::INT = e.employee_id
      LEFT JOIN departments d ON r.preferred_department = d.department
      LEFT JOIN appointments a ON r.appointment_id = a.appointment_id
      WHERE r.referral_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Referral not found"
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error fetching referral:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Update referral
export const updateReferral = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');

    const { id } = req.params;
    const {
      referring_hospital_name,
      referring_physician_name,
      physician_phone_number,
      physician_email,
      reason_for_referral,
      preferred_department,
      emp_id,
      additional_notes,
      priority,
      status
    } = req.body;

    // First check if referral exists
    const checkQuery = 'SELECT * FROM referrals WHERE referral_id = $1';
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Referral not found"
      });
    }

    const existingReferral = checkResult.rows[0];
    
    // Update referral details JSON
    const updatedReferralDetails = {
      ...existingReferral.referral_details,
      referring_hospital_name,
      referring_physician_name,
      physician_phone_number,
      physician_email,
      preferred_department,
      referred_doctor_id: emp_id,
      additional_notes,
      priority,
      updated_at: new Date()
    };

    const updateQuery = `
      UPDATE referrals 
      SET 
        referring_hospital_name = $1,
        referring_physician_name = $2,
        physician_phone_number = $3,
        physician_email = $4,
        reason_for_referral = $5,
        preferred_department = $6,
        additional_notes = $7,
        priority = $8,
        status = COALESCE($9, status),
        referral_details = $10,
        updated_at = CURRENT_TIMESTAMP
      WHERE referral_id = $11
      RETURNING *
    `;

    const values = [
      referring_hospital_name,
      referring_physician_name,
      physician_phone_number,
      physician_email,
      reason_for_referral,
      preferred_department,
      additional_notes,
      priority,
      status,
      updatedReferralDetails,
      id
    ];

    const result = await client.query(updateQuery, values);
    
    await client.query('COMMIT');

    res.json({
      success: true,
      message: "Referral updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error("Error updating referral:", error);
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Delete referral
export const deleteReferral = async (req, res) => {
  try {
    const { id } = req.params;

    const query = 'DELETE FROM referrals WHERE referral_id = $1 RETURNING *';
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Referral not found"
      });
    }

    res.json({
      success: true,
      message: "Referral deleted successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error deleting referral:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get referrals by patient ID
export const getReferralsByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;

    const query = `
      SELECT 
        r.*,
        e.first_name AS doctor_first_name,
        e.last_name AS doctor_last_name,
        d.department AS department_name
      FROM referrals r
      LEFT JOIN employees e ON (r.referral_details->>'referred_doctor_id')::INT = e.employee_id
      LEFT JOIN departments d ON r.preferred_department = d.department
      WHERE r.patient_id = $1
      ORDER BY r.referral_date DESC, r.created_at DESC
    `;

    const result = await pool.query(query, [patientId]);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error("Error fetching patient referrals:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get referrals by department
export const getReferralsByDepartment = async (req, res) => {
  try {
    const { department } = req.params;
    const { page = 1, limit = 10 } = req.query;
    const offset = (page - 1) * limit;

    const query = `
      SELECT 
        r.*,
        p.first_name AS patient_first_name,
        p.last_name AS patient_last_name,
        e.first_name AS doctor_first_name,
        e.last_name AS doctor_last_name
      FROM referrals r
      LEFT JOIN patients p ON r.patient_id = p.patient_id
      LEFT JOIN employees e ON (r.referral_details->>'referred_doctor_id')::INT = e.employee_id
      WHERE r.preferred_department ILIKE $1
      ORDER BY r.priority DESC, r.referral_date DESC
      LIMIT $2 OFFSET $3
    `;

    const countQuery = `
      SELECT COUNT(*) FROM referrals WHERE preferred_department ILIKE $1
    `;

    const [result, countResult] = await Promise.all([
      pool.query(query, [`%${department}%`, limit, offset]),
      pool.query(countQuery, [`%${department}%`])
    ]);

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalCount,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error("Error fetching department referrals:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get referral statistics
export const getReferralStats = async (req, res) => {
  try {
    const statsQuery = `
      SELECT 
        COUNT(*) as total_referrals,
        COUNT(CASE WHEN status = 'pending' THEN 1 END) as pending_referrals,
        COUNT(CASE WHEN status = 'accepted' THEN 1 END) as accepted_referrals,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_referrals,
        COUNT(CASE WHEN priority = 'urgent' THEN 1 END) as urgent_referrals,
        COUNT(CASE WHEN priority = 'emergency' THEN 1 END) as emergency_referrals,
        COUNT(CASE WHEN is_same_hospital = true THEN 1 END) as internal_referrals
      FROM referrals
    `;

    const departmentStatsQuery = `
      SELECT 
        preferred_department as department,
        COUNT(*) as count,
        COUNT(CASE WHEN priority = 'urgent' THEN 1 END) as urgent_count,
        COUNT(CASE WHEN priority = 'emergency' THEN 1 END) as emergency_count
      FROM referrals
      WHERE preferred_department IS NOT NULL
      GROUP BY preferred_department
      ORDER BY count DESC
    `;

    const [statsResult, departmentResult] = await Promise.all([
      pool.query(statsQuery),
      pool.query(departmentStatsQuery)
    ]);

    res.json({
      success: true,
      data: {
        overview: statsResult.rows[0],
        byDepartment: departmentResult.rows
      }
    });

  } catch (error) {
    console.error("Error fetching referral stats:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};