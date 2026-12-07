import pool from "../config/database.js";

// Create new insurance record
export const createInsurance = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      patient_id,
      provider_name,
      policy_number,
      coverage_details,
      valid_from,
      valid_to
    } = req.body;

    // Validate required fields
    if (!patient_id || !provider_name || !policy_number) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Missing required fields: patient_id, provider_name, and policy_number are required'
      });
    }

    // Check if patient exists
    const patientCheck = await client.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patient_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Patient not found'
      });
    }

    // Check if insurance policy already exists for this patient with same policy number
    const existingInsurance = await client.query(
      'SELECT insurance_id FROM insurance WHERE patient_id = $1 AND policy_number = $2',
      [patient_id, policy_number]
    );

    if (existingInsurance.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        error: 'Insurance policy with this policy number already exists for this patient'
      });
    }

    // Create insurance record
    const insuranceQuery = `
      INSERT INTO insurance (
        patient_id,
        provider_name,
        policy_number,
        coverage_details,
        valid_from,
        valid_to
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const insuranceResult = await client.query(insuranceQuery, [
      patient_id,
      provider_name,
      policy_number,
      coverage_details || null,
      valid_from || null,
      valid_to || null
    ]);

    await client.query('COMMIT');
    
    res.status(201).json({
      message: 'Insurance record created successfully',
      insurance: insuranceResult.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating insurance record:', error);
    
    if (error.code === '23503') { // Foreign key violation
      return res.status(400).json({
        error: 'Invalid patient_id'
      });
    }
    
    if (error.code === '23505') { // Unique violation
      return res.status(400).json({
        error: 'Insurance policy with this policy number already exists'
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

// Get all insurance records with pagination and filtering
export const getAllInsurance = async (req, res) => {
  try {
    const {
      patient_id,
      provider_name,
      policy_number,
      status = 'active', // active, expired, all
      page = 1,
      limit = 10
    } = req.query;

    let baseQuery = `
      SELECT i.*, 
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             p.date_of_birth as patient_dob,
             p.gender as patient_gender
      FROM insurance i
      LEFT JOIN patients p ON i.patient_id = p.patient_id
      WHERE 1=1
    `;
    
    let countQuery = `
      SELECT COUNT(*) 
      FROM insurance i
      WHERE 1=1
    `;
    
    const queryParams = [];
    let paramCount = 0;

    // Add filters
    if (patient_id) {
      paramCount++;
      baseQuery += ` AND i.patient_id = $${paramCount}`;
      countQuery += ` AND i.patient_id = $${paramCount}`;
      queryParams.push(patient_id);
    }

    if (provider_name) {
      paramCount++;
      baseQuery += ` AND i.provider_name ILIKE $${paramCount}`;
      countQuery += ` AND i.provider_name ILIKE $${paramCount}`;
      queryParams.push(`%${provider_name}%`);
    }

    if (policy_number) {
      paramCount++;
      baseQuery += ` AND i.policy_number ILIKE $${paramCount}`;
      countQuery += ` AND i.policy_number ILIKE $${paramCount}`;
      queryParams.push(`%${policy_number}%`);
    }

    // Add status filter
    if (status === 'active') {
      baseQuery += ` AND (i.valid_to IS NULL OR i.valid_to >= CURRENT_DATE)`;
      countQuery += ` AND (i.valid_to IS NULL OR i.valid_to >= CURRENT_DATE)`;
    } else if (status === 'expired') {
      baseQuery += ` AND i.valid_to < CURRENT_DATE`;
      countQuery += ` AND i.valid_to < CURRENT_DATE`;
    }

    // Add sorting and pagination
    baseQuery += ` ORDER BY i.created_at DESC`;
    
    const offset = (page - 1) * limit;
    paramCount++;
    baseQuery += ` LIMIT $${paramCount}`;
    queryParams.push(limit);
    
    paramCount++;
    baseQuery += ` OFFSET $${paramCount}`;
    queryParams.push(offset);

    // Execute queries
    const [insuranceResult, countResult] = await Promise.all([
      pool.query(baseQuery, queryParams),
      pool.query(countQuery, queryParams.slice(0, -2)) // Remove LIMIT and OFFSET params for count
    ]);

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      insurance: insuranceResult.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_count: totalCount,
        has_previous: page > 1,
        has_next: page < totalPages
      }
    });

  } catch (error) {
    console.error('Error fetching insurance records:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

// Get insurance record by ID
export const getInsuranceById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT i.*, 
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             p.date_of_birth as patient_dob,
             p.gender as patient_gender,
             p.blood_group,
             p.insurance_id as patient_insurance_id
      FROM insurance i
      LEFT JOIN patients p ON i.patient_id = p.patient_id
      WHERE i.insurance_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'Insurance record not found'
      });
    }

    res.json({
      insurance: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching insurance record:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

// Get insurance records by patient ID
export const getInsuranceByPatientId = async (req, res) => {
  try {
    const { patient_id } = req.params;
    const { 
      status = 'all', // active, expired, all
      page = 1, 
      limit = 10 
    } = req.query;

    const offset = (page - 1) * limit;

    let baseQuery = `
      SELECT i.*
      FROM insurance i
      WHERE i.patient_id = $1
    `;
    
    let countQuery = `
      SELECT COUNT(*) 
      FROM insurance 
      WHERE patient_id = $1
    `;

    const queryParams = [patient_id];
    let paramCount = 1;

    // Add status filter
    if (status === 'active') {
      baseQuery += ` AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)`;
      countQuery += ` AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)`;
    } else if (status === 'expired') {
      baseQuery += ` AND valid_to < CURRENT_DATE`;
      countQuery += ` AND valid_to < CURRENT_DATE`;
    }

    // Add pagination
    baseQuery += ` ORDER BY created_at DESC LIMIT $${++paramCount} OFFSET $${++paramCount}`;
    queryParams.push(limit, offset);

    const [insuranceResult, countResult] = await Promise.all([
      pool.query(baseQuery, queryParams),
      pool.query(countQuery, [patient_id])
    ]);

    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.json({
      insurance: insuranceResult.rows,
      pagination: {
        current_page: parseInt(page),
        total_pages: totalPages,
        total_count: totalCount,
        has_previous: page > 1,
        has_next: page < totalPages
      }
    });

  } catch (error) {
    console.error('Error fetching patient insurance records:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

// Update insurance record
export const updateInsurance = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const {
      provider_name,
      policy_number,
      coverage_details,
      valid_from,
      valid_to
    } = req.body;

    // Check if insurance record exists
    const checkQuery = 'SELECT * FROM insurance WHERE insurance_id = $1';
    const checkResult = await client.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Insurance record not found'
      });
    }

    // Check if policy number already exists for another record
    if (policy_number) {
      const policyCheck = await client.query(
        'SELECT insurance_id FROM insurance WHERE policy_number = $1 AND insurance_id != $2',
        [policy_number, id]
      );

      if (policyCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          error: 'Insurance policy with this policy number already exists'
        });
      }
    }

    const updateQuery = `
      UPDATE insurance 
      SET provider_name = COALESCE($1, provider_name),
          policy_number = COALESCE($2, policy_number),
          coverage_details = COALESCE($3, coverage_details),
          valid_from = COALESCE($4, valid_from),
          valid_to = COALESCE($5, valid_to),
          updated_at = CURRENT_TIMESTAMP
      WHERE insurance_id = $6
      RETURNING *
    `;

    const result = await client.query(updateQuery, [
      provider_name,
      policy_number,
      coverage_details,
      valid_from,
      valid_to,
      id
    ]);
    
    await client.query('COMMIT');
    
    res.json({
      message: 'Insurance record updated successfully',
      insurance: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating insurance record:', error);
    
    if (error.code === '23505') { // Unique violation
      return res.status(400).json({
        error: 'Insurance policy with this policy number already exists'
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

// Delete insurance record
export const deleteInsurance = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;

    // Check if insurance record exists
    const checkQuery = 'SELECT * FROM insurance WHERE insurance_id = $1';
    const checkResult = await client.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        error: 'Insurance record not found'
      });
    }

    const deleteQuery = 'DELETE FROM insurance WHERE insurance_id = $1 RETURNING *';
    const result = await client.query(deleteQuery, [id]);
    
    await client.query('COMMIT');
    
    res.json({
      message: 'Insurance record deleted successfully',
      insurance: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting insurance record:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  } finally {
    client.release();
  }
};

// Get insurance statistics
export const getInsuranceStats = async (req, res) => {
  try {
    const statsQuery = `
      SELECT 
        COUNT(*) as total_policies,
        COUNT(CASE WHEN valid_to IS NULL OR valid_to >= CURRENT_DATE THEN 1 END) as active_policies,
        COUNT(CASE WHEN valid_to < CURRENT_DATE THEN 1 END) as expired_policies,
        COUNT(DISTINCT patient_id) as unique_patients,
        COUNT(DISTINCT provider_name) as unique_providers
      FROM insurance
    `;

    const providerStatsQuery = `
      SELECT 
        provider_name,
        COUNT(*) as policy_count
      FROM insurance
      GROUP BY provider_name
      ORDER BY policy_count DESC
      LIMIT 10
    `;

    const [statsResult, providerStatsResult] = await Promise.all([
      pool.query(statsQuery),
      pool.query(providerStatsQuery)
    ]);

    res.json({
      overall_stats: statsResult.rows[0],
      top_providers: providerStatsResult.rows
    });

  } catch (error) {
    console.error('Error fetching insurance statistics:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};

// Validate insurance coverage
export const validateInsurance = async (req, res) => {
  try {
    const { patient_id, policy_number } = req.query;

    if (!patient_id && !policy_number) {
      return res.status(400).json({
        error: 'Either patient_id or policy_number is required'
      });
    }

    let query = `
      SELECT i.*,
             p.first_name as patient_first_name,
             p.last_name as patient_last_name,
             CASE 
               WHEN i.valid_to IS NULL OR i.valid_to >= CURRENT_DATE THEN 'active'
               ELSE 'expired'
             END as coverage_status
      FROM insurance i
      LEFT JOIN patients p ON i.patient_id = p.patient_id
      WHERE 1=1
    `;

    const queryParams = [];
    let paramCount = 0;

    if (patient_id) {
      paramCount++;
      query += ` AND i.patient_id = $${paramCount}`;
      queryParams.push(patient_id);
    }

    if (policy_number) {
      paramCount++;
      query += ` AND i.policy_number = $${paramCount}`;
      queryParams.push(policy_number);
    }

    query += ` ORDER BY i.valid_to DESC NULLS FIRST LIMIT 1`;

    const result = await pool.query(query, queryParams);

    if (result.rows.length === 0) {
      return res.status(404).json({
        error: 'No insurance record found',
        valid: false
      });
    }

    const insurance = result.rows[0];
    const isValid = insurance.coverage_status === 'active';

    res.json({
      insurance: insurance,
      valid: isValid,
      coverage_status: insurance.coverage_status,
      message: isValid ? 'Insurance coverage is valid' : 'Insurance coverage has expired'
    });

  } catch (error) {
    console.error('Error validating insurance:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: error.message
    });
  }
};