import pool from '../../config/database.js';

// Create a new clinical decision
export const createClinicalDecision = async (req, res) => {
  let client;
  try {
    const {
      emergency_id,
      presenting_complaint,
      clinical_findings,
      investigations,
      decision_type,
      decision_reason,
      remarks,
      decided_by,
      vital_id,
      hospital_id  // Added hospital_id
    } = req.body;

    // Validation - added hospital_id validation
    if (!emergency_id) {
      return res.status(400).json({ error: 'Emergency ID is required' });
    }

    if (!hospital_id) {
      return res.status(400).json({ error: 'Hospital ID is required' });
    }

    if (!decision_type || !['Admitted', 'Discharged', 'Referred'].includes(decision_type)) {
      return res.status(400).json({ 
        error: 'Decision type is required and must be one of: Admitted, Discharged, Referred' 
      });
    }

    // Start a transaction
    client = await pool.connect();
    await client.query('BEGIN');

    // 1. Create the clinical decision - added hospital_id
    const decisionQuery = `
      INSERT INTO emergency_clinical_decisions (
        emergency_id, presenting_complaint, clinical_findings, 
        investigations, decision_type, decision_reason, 
        remarks, decided_by, hospital_id
      ) 
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) 
      RETURNING *;
    `;

    const decisionValues = [
      emergency_id,
      presenting_complaint || null,
      clinical_findings || null,
      investigations ? JSON.stringify(investigations) : null,
      decision_type,
      decision_reason || null,
      remarks || null,
      decided_by || null,
      hospital_id  // Added hospital_id value
    ];

    const decisionResult = await client.query(decisionQuery, decisionValues);

    // 2. Update the vital sign record's decision_status to 'Completed'
    if (vital_id) {
      const updateVitalQuery = `
        UPDATE emergency_vital_signs 
        SET decision_status = 'Completed'
        WHERE vital_id = $1 AND emergency_id = $2
        RETURNING vital_id, decision_status;
      `;
      
      await client.query(updateVitalQuery, [vital_id, emergency_id]);
    } else {
      // Optional: Update all pending vital signs for this emergency
      const updateAllVitalQuery = `
        UPDATE emergency_vital_signs 
        SET decision_status = 'Completed'
        WHERE emergency_id = $1 AND decision_status = 'Pending'
        RETURNING vital_id, decision_status;
      `;
      
      await client.query(updateAllVitalQuery, [emergency_id]);
    }

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      message: 'Clinical decision created successfully',
      data: {
        ...decisionResult.rows[0],
        hospital_id: hospital_id  // Added hospital_id to response
      },
      vital_status_updated: true
    });

  } catch (error) {
    // Rollback transaction on error
    if (client) {
      await client.query('ROLLBACK');
    }
    
    console.error('Error creating clinical decision:', error);
    
    // Handle foreign key constraint violation
    if (error.code === '23503') {
      return res.status(400).json({ 
        error: 'Invalid emergency_id, hospital_id, or decided_by employee_id' 
      });
    }
    
    // Handle invalid JSON for investigations
    if (error.code === '22P02') {
      return res.status(400).json({ 
        error: 'Invalid JSON format for investigations field' 
      });
    }
    
    res.status(500).json({ 
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    // Release client back to pool
    if (client) {
      client.release();
    }
  }
};


// Get all clinical decisions with optional filtering
export const getAllClinicalDecisions = async (req, res) => {
  try {
    const {
      emergency_id,
      decision_type,
      start_date,
      end_date,
      decided_by,
      page = 1,
      limit = 10,
      hospital_id  // Added hospital_id from query params
    } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    let baseQuery = `
      SELECT 
        d.*,
        e.temp_patent_name,
        e.age,
        e.arrival_mode
      FROM emergency_clinical_decisions d
      LEFT JOIN emergency_registrations e ON d.emergency_id = e.emergency_id
      WHERE d.hospital_id = $1  -- Added hospital_id filter
    `;
    
    const queryParams = [hospital_id];
    let paramCounter = 2;

    // Add filters
    if (emergency_id) {
      baseQuery += ` AND d.emergency_id = $${paramCounter}`;
      queryParams.push(emergency_id);
      paramCounter++;
    }

    if (decision_type) {
      baseQuery += ` AND d.decision_type = $${paramCounter}`;
      queryParams.push(decision_type);
      paramCounter++;
    }

    if (decided_by) {
      baseQuery += ` AND d.decided_by = $${paramCounter}`;
      queryParams.push(decided_by);
      paramCounter++;
    }

    if (start_date) {
      baseQuery += ` AND d.decision_date >= $${paramCounter}`;
      queryParams.push(start_date);
      paramCounter++;
    }

    if (end_date) {
      baseQuery += ` AND d.decision_date <= $${paramCounter}`;
      queryParams.push(end_date);
      paramCounter++;
    }

    // Add sorting by decision_date (newest first)
    baseQuery += ` ORDER BY d.decision_date DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    baseQuery += ` LIMIT $${paramCounter} OFFSET $${paramCounter + 1}`;
    queryParams.push(parseInt(limit), offset);

    // Execute main query
    const result = await pool.query(baseQuery, queryParams);

    // Get total count for pagination info (without LIMIT/OFFSET) - added hospital_id filter
    let countQuery = `
      SELECT COUNT(*) as total_count 
      FROM emergency_clinical_decisions d 
      WHERE d.hospital_id = $1
    `;
    
    const countParams = [hospital_id];
    paramCounter = 2;
    
    // Apply the same filters to count query
    if (emergency_id) {
      countQuery += ` AND d.emergency_id = $${paramCounter}`;
      countParams.push(emergency_id);
      paramCounter++;
    }

    if (decision_type) {
      countQuery += ` AND d.decision_type = $${paramCounter}`;
      countParams.push(decision_type);
      paramCounter++;
    }

    if (decided_by) {
      countQuery += ` AND d.decided_by = $${paramCounter}`;
      countParams.push(decided_by);
      paramCounter++;
    }

    if (start_date) {
      countQuery += ` AND d.decision_date >= $${paramCounter}`;
      countParams.push(start_date);
      paramCounter++;
    }

    if (end_date) {
      countQuery += ` AND d.decision_date <= $${paramCounter}`;
      countParams.push(end_date);
      paramCounter++;
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].total_count);
    const totalPages = Math.ceil(totalCount / limit);

    res.status(200).json({
      message: 'Clinical decisions retrieved successfully',
      data: result.rows,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        totalItems: totalCount,
        totalPages,
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });
  } catch (error) {
    console.error('Error fetching clinical decisions:', error);
    res.status(500).json({ 
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get clinical decision by ID
export const getClinicalDecisionById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        d.*,
        e.patient_name,
        e.age,
        e.gender,
        e.triage_level,
        e.arrival_mode,
        e.chief_complaint,
        emp.first_name AS decided_by_first_name,
        emp.last_name AS decided_by_last_name,
        emp.department AS decided_by_department
      FROM emergency_clinical_decisions d
      LEFT JOIN emergency_registrations e ON d.emergency_id = e.emergency_id
      LEFT JOIN employees emp ON d.decided_by = emp.employee_id
      WHERE d.decision_id = $1;
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({ 
        error: 'Clinical decision not found' 
      });
    }

    res.status(200).json({
      message: 'Clinical decision retrieved successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching clinical decision by ID:', error);
    
    // Handle invalid ID format
    if (error.code === '22P02') {
      return res.status(400).json({ 
        error: 'Invalid decision ID format' 
      });
    }
    
    res.status(500).json({ 
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get clinical decisions by emergency ID
export const getDecisionsByEmergencyId = async (req, res) => {
  try {
    const { emergencyId } = req.params;

    const query = `
      SELECT 
        d.*,
        emp.first_name AS decided_by_first_name,
        emp.last_name AS decided_by_last_name
      FROM emergency_clinical_decisions d
      LEFT JOIN employees emp ON d.decided_by = emp.employee_id
      WHERE d.emergency_id = $1
      ORDER BY d.decision_date DESC;
    `;

    const result = await pool.query(query, [emergencyId]);

    res.status(200).json({
      message: 'Clinical decisions retrieved successfully',
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching decisions by emergency ID:', error);
    
    if (error.code === '22P02') {
      return res.status(400).json({ 
        error: 'Invalid emergency ID format' 
      });
    }
    
    res.status(500).json({ 
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

//get clinical decision  today entred
export const getTodayClinicalDecisionsDetails = async (req, res) => {
  try {
    const { hospital_id } = req.query;  // Added hospital_id from query params

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const query = `
      SELECT
        d.*,
        e.temp_patent_name,
        e.gender,
        e.age,
        e.arrival_mode
      FROM emergency_clinical_decisions d
      LEFT JOIN emergency_registrations e ON d.emergency_id = e.emergency_id
      WHERE d.hospital_id = $1  -- Added hospital_id filter
        AND DATE(d.decision_date) = CURRENT_DATE
      ORDER BY d.decision_date DESC;
    `;
    
    const result = await pool.query(query, [hospital_id]);
    
    res.status(200).json({
      message: 'Today\'s clinical decisions retrieved successfully',
      data: result.rows,
      count: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching today clinical decisions:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};;

//get admiited decsions detils
export const getAdmittedDecisionsDetails = async (req, res) => {
  try {
    const { hospital_id } = req.query;  // Added hospital_id from query params

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const query = `
      SELECT
        d.*,
        e.temp_patent_name,
        e.gender,
        e.age,
        e.arrival_mode,
        e.arrival_datetime
      FROM emergency_clinical_decisions d
      LEFT JOIN emergency_registrations e ON d.emergency_id = e.emergency_id
      WHERE d.hospital_id = $1  -- Added hospital_id filter
        AND d.decision_type = 'Admitted' 
        AND d.is_admitted = FALSE
      ORDER BY d.decision_date DESC;
    `;

    const result = await pool.query(query, [hospital_id]);
    
    res.status(200).json({
      message: 'Admitted clinical decisions retrieved successfully',
      data: result.rows,
      count: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching admitted clinical decisions:', error);
    res.status(500).json({
      error: 'Internal server error',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};
