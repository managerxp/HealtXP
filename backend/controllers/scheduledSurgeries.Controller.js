import pool from "../config/database.js";

//creatae scheduled surgery
export const createScheduledSurgery = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      patient_id,
      casesheet_id,
      procedure_type,
      procedure_name,
      procedure_details,
      priority = 'normal',
      scheduled_date,
      scheduled_time,
      duration_minutes,
      surgeon_id,
      anesthetist_id,
      room_id,
      complications,
      notes,
      created_by
    } = req.body;

    // Validate required fields
    if (!patient_id || !procedure_name || !scheduled_date || !scheduled_time || !surgeon_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Patient ID, procedure name, scheduled date, scheduled time, and surgeon ID are required'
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
        success: false,
        message: 'Patient not found'
      });
    }

    // Check if surgeon exists
    const surgeonCheck = await client.query(
      'SELECT employee_id FROM employees WHERE employee_id = $1',
      [surgeon_id]
    );
    
    if (surgeonCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Surgeon not found'
      });
    }

    // Insert surgery record without post_op_notes, pre_op_notes, follow_up_instructions, and follow_up_date
    const query = `
      INSERT INTO scheduled_surgeries (
        patient_id, casesheet_id, procedure_type, procedure_name, 
        procedure_details, priority, scheduled_date, scheduled_time, 
        duration_minutes, surgeon_id, anesthetist_id, room_id, 
        complications, notes, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
      RETURNING *
    `;

    const values = [
      patient_id,
      casesheet_id || null,
      procedure_type || null,
      procedure_name,
      procedure_details || null,
      priority,
      scheduled_date,
      scheduled_time,
      duration_minutes || null,
      surgeon_id,
      anesthetist_id || null,
      room_id || null,
      complications || null,
      notes || null,
      created_by || null
    ];

    const result = await client.query(query, values);
    
    await client.query('COMMIT');
    
    res.status(201).json({
      success: true,
      message: 'Surgery scheduled successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating scheduled surgery:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get all scheduled surgeries with filters and pagination
export const getAllScheduledSurgeries = async (req, res) => {
  try {
    const {
      status,
      surgeon_id,
      patient_id,
      start_date,
      end_date,
      page = 1,
      limit = 10
    } = req.query;

    let baseQuery = `
      SELECT 
        ss.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        s.first_name as surgeon_first_name,
        s.last_name as surgeon_last_name,
        a.first_name as anesthetist_first_name,
        a.last_name as anesthetist_last_name,
        r.room_name,
        r.room_code
      FROM scheduled_surgeries ss
      LEFT JOIN patients p ON ss.patient_id = p.patient_id
      LEFT JOIN employees s ON ss.surgeon_id = s.employee_id
      LEFT JOIN employees a ON ss.anesthetist_id = a.employee_id
      LEFT JOIN rooms r ON ss.room_id = r.room_id
      WHERE 1=1
    `;

    const queryParams = [];
    let paramCount = 0;

    if (status) {
      paramCount++;
      baseQuery += ` AND ss.status = $${paramCount}`;
      queryParams.push(status);
    }

    if (surgeon_id) {
      paramCount++;
      baseQuery += ` AND ss.surgeon_id = $${paramCount}`;
      queryParams.push(surgeon_id);
    }

    if (patient_id) {
      paramCount++;
      baseQuery += ` AND ss.patient_id = $${paramCount}`;
      queryParams.push(patient_id);
    }

    if (start_date) {
      paramCount++;
      baseQuery += ` AND ss.scheduled_date >= $${paramCount}`;
      queryParams.push(start_date);
    }

    if (end_date) {
      paramCount++;
      baseQuery += ` AND ss.scheduled_date <= $${paramCount}`;
      queryParams.push(end_date);
    }

    // Count query for pagination
    const countQuery = `SELECT COUNT(*) FROM (${baseQuery}) as count_query`;
    const countResult = await pool.query(countQuery, queryParams);
    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);
    const offset = (page - 1) * limit;

    // Main query with pagination
    baseQuery += ` ORDER BY ss.scheduled_date DESC, ss.scheduled_time DESC`;
    baseQuery += ` LIMIT $${paramCount + 1} OFFSET $${paramCount + 2}`;
    
    const finalParams = [...queryParams, limit, offset];
    const result = await pool.query(baseQuery, finalParams);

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
    console.error('Error fetching scheduled surgeries:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

//get scheduled surgery by ID
export const getScheduledSurgeryById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        ss.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.date_of_birth as patient_dob,
        p.gender as patient_gender,
        s.first_name as surgeon_first_name,
        s.last_name as surgeon_last_name,
        s.designation as surgeon_designation,
        a.first_name as anesthetist_first_name,
        a.last_name as anesthetist_last_name,
        a.designation as anesthetist_designation,
        r.room_name,
        r.room_code,
        w.ward_name,
        f.floor_name,
        b.building_name
      FROM scheduled_surgeries ss
      LEFT JOIN patients p ON ss.patient_id = p.patient_id
      LEFT JOIN employees s ON ss.surgeon_id = s.employee_id
      LEFT JOIN employees a ON ss.anesthetist_id = a.employee_id
      LEFT JOIN rooms r ON ss.room_id = r.room_id
      LEFT JOIN wards w ON r.ward_code = w.ward_code
      LEFT JOIN floors f ON w.floor_id = f.floor_id
      LEFT JOIN buildings b ON f.building_id = b.building_id
      WHERE ss.surgery_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scheduled surgery not found'
      });
    }

    res.json({
      success: true,
      data: result.rows[0]
    });
    
  } catch (error) {
    console.error('Error fetching scheduled surgery:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

//update scheduled surgery
export const updateScheduledSurgery = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const {
      procedure_type,
      procedure_name,
      procedure_details,
      priority,
      scheduled_date,
      scheduled_time,
      duration_minutes,
      surgeon_id,
      anesthetist_id,
      room_id,
      pre_op_notes,
      status,
      notes,
      complications,
      follow_up_instructions,
      follow_up_date
    } = req.body;

    // Check if surgery exists
    const existingSurgery = await client.query(
      'SELECT * FROM scheduled_surgeries WHERE surgery_id = $1',
      [id]
    );

    if (existingSurgery.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Scheduled surgery not found'
      });
    }

    // Build dynamic update query
    const updateFields = [];
    const updateValues = [];
    let paramCount = 0;

    const fieldMappings = {
      procedure_type,
      procedure_name,
      procedure_details,
      priority,
      scheduled_date,
      scheduled_time,
      duration_minutes,
      surgeon_id,
      anesthetist_id,
      room_id,
      pre_op_notes,
      status,
      notes,
      complications,
      follow_up_instructions,
      follow_up_date
    };

    Object.keys(fieldMappings).forEach(field => {
      if (fieldMappings[field] !== undefined) {
        paramCount++;
        updateFields.push(`${field} = $${paramCount}`);
        updateValues.push(fieldMappings[field]);
      }
    });

    if (updateFields.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    // Add updated_at timestamp
    paramCount++;
    updateFields.push(`updated_at = $${paramCount}`);
    updateValues.push(new Date());

    // Add surgery_id as last parameter
    paramCount++;
    updateValues.push(id);

    const query = `
      UPDATE scheduled_surgeries 
      SET ${updateFields.join(', ')}
      WHERE surgery_id = $${paramCount}
      RETURNING *
    `;

    const result = await client.query(query, updateValues);
    
    await client.query('COMMIT');
    
    res.json({
      success: true,
      message: 'Surgery updated successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating scheduled surgery:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

//add post-op notes to scheduled surgery
export const addPostOpNotes = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const {
      post_op_notes,
      complications,
      follow_up_instructions,
      follow_up_date
    } = req.body;

    // Check if surgery exists
    const existingSurgery = await client.query(
      'SELECT * FROM scheduled_surgeries WHERE surgery_id = $1',
      [id]
    );

    if (existingSurgery.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Scheduled surgery not found'
      });
    }

    const query = `
      UPDATE scheduled_surgeries 
      SET 
        post_op_notes = $1,
        complications = $2,
        follow_up_instructions = $3,
        follow_up_date = $4,
        updated_at = $5
      WHERE surgery_id = $6
      RETURNING *
    `;

    const values = [
      post_op_notes || null,
      complications || null,
      follow_up_instructions || null,
      follow_up_date || null,
      new Date(),
      id
    ];

    const result = await client.query(query, values);
    
    await client.query('COMMIT');
    
    res.json({
      success: true,
      message: 'Post-operative notes added successfully',
      data: result.rows[0]
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding post-op notes:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

//delete scheduled surgery
export const deleteScheduledSurgery = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;

    // Check if surgery exists
    const existingSurgery = await client.query(
      'SELECT * FROM scheduled_surgeries WHERE surgery_id = $1',
      [id]
    );

    if (existingSurgery.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Scheduled surgery not found'
      });
    }

    // Delete the surgery
    await client.query(
      'DELETE FROM scheduled_surgeries WHERE surgery_id = $1',
      [id]
    );
    
    await client.query('COMMIT');
    
    res.json({
      success: true,
      message: 'Scheduled surgery deleted successfully'
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting scheduled surgery:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get scheduled surgeries by patient ID with optional status filter
export const getSurgeriesByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { status } = req.query;

    let query = `
      SELECT 
        ss.*,
        s.first_name as surgeon_first_name,
        s.last_name as surgeon_last_name,
        a.first_name as anesthetist_first_name,
        a.last_name as anesthetist_last_name,
        r.room_name
      FROM scheduled_surgeries ss
      LEFT JOIN employees s ON ss.surgeon_id = s.employee_id
      LEFT JOIN employees a ON ss.anesthetist_id = a.employee_id
      LEFT JOIN rooms r ON ss.room_id = r.room_id
      WHERE ss.patient_id = $1
    `;

    const queryParams = [patientId];

    if (status) {
      query += ` AND ss.status = $2`;
      queryParams.push(status);
    }

    query += ` ORDER BY ss.scheduled_date DESC, ss.scheduled_time DESC`;

    const result = await pool.query(query, queryParams);

    res.json({
      success: true,
      data: result.rows
    });
    
  } catch (error) {
    console.error('Error fetching patient surgeries:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};