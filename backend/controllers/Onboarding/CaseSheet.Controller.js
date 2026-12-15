import pool from '../../config/database.js'; 

/**
 * Get OPD casesheets with open status for a specific hospital
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getOpdCasesheets = async (req, res) => {
  try {
    // Get hospital_id from query parameters
    const { hospital_id } = req.query;
    
    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    // Validate hospital_id is a number
    if (isNaN(parseInt(hospital_id))) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id must be a valid number'
      });
    }

    // Query to get OPD casesheets with status 'open'
    const query = `
      SELECT 
        cs.casesheet_id,
        cs.hospital_id,
        cs.patient_id,
        cs.appointment_id,
        cs.chief_complaint,
        cs.pre_daignosis,
        cs.daiagnosis,
        cs.observation,
        cs.nurse_notes,
        cs.esi_level,
        cs.status,
        cs.is_opd,
        cs.created_at,
        cs.updated_at,
        p.first_name,
        p.last_name,
        p.age,
        p.gender
      FROM casesheets cs
      LEFT JOIN patients p ON cs.patient_id = p.patient_id
      WHERE cs.hospital_id = $1 
        AND cs.is_opd = true 
        AND cs.status = 'open'
      ORDER BY cs.created_at DESC
    `;

    const result = await pool.query(query, [parseInt(hospital_id)]);

    // Check if any casesheets found
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'No open OPD casesheets found for this hospital',
        data: []
      });
    }

    // Return successful response
    return res.status(200).json({
      success: true,
      message: 'OPD casesheets retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching OPD casesheets:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching OPD casesheets',
      error: error.message
    });
  }
};

/**
 * Get all casesheets with pagination and filters
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getAllCasesheets = async (req, res) => {
  try {
    const { 
      hospital_id, 
      status, 
      is_opd, 
      is_ipd, 
      is_emergency,
      page = 1,
      limit = 10 
    } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    if (isNaN(parseInt(hospital_id))) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id must be a valid number'
      });
    }

    // Build dynamic query
    let query = `
      SELECT 
        cs.*,
        CONCAT_WS(' ', p.first_name, p.last_name) as patient_name,
        p.age,
        p.gender,
        (SELECT phone_number FROM communication WHERE contact_id = p.contact_id) as contact_number,
        (SELECT email_id FROM communication WHERE contact_id = p.contact_id) as email,
        a.appointment_date,
        NULL::time AS appointment_time,
        hi.hospital_name
      FROM casesheets cs
      LEFT JOIN patients p ON cs.patient_id = p.patient_id
      LEFT JOIN appointments a ON cs.appointment_id = a.appointment_id
      LEFT JOIN hospital_info hi ON cs.hospital_id = hi.hospital_id
      WHERE cs.hospital_id = $1
    `;

    const queryParams = [parseInt(hospital_id)];
    let paramCount = 1;

    // Add filters if provided
    if (status) {
      paramCount++;
      query += ` AND cs.status = $${paramCount}`;
      queryParams.push(status);
    }

    if (is_opd !== undefined) {
      paramCount++;
      query += ` AND cs.is_opd = $${paramCount}`;
      queryParams.push(is_opd === 'true');
    }

    if (is_ipd !== undefined) {
      paramCount++;
      query += ` AND cs.is_ipd = $${paramCount}`;
      queryParams.push(is_ipd === 'true');
    }

    if (is_emergency !== undefined) {
      paramCount++;
      query += ` AND cs.is_emergency = $${paramCount}`;
      queryParams.push(is_emergency === 'true');
    }

    // Add pagination
    const offset = (parseInt(page) - 1) * parseInt(limit);
    paramCount++;
    query += ` ORDER BY cs.created_at DESC LIMIT $${paramCount}`;
    queryParams.push(parseInt(limit));
    paramCount++;
    query += ` OFFSET $${paramCount}`;
    queryParams.push(offset);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM casesheets cs
      WHERE cs.hospital_id = $1
    `;
    
    const countParams = [parseInt(hospital_id)];
    let countParamCount = 1;

    if (status) {
      countParamCount++;
      countQuery += ` AND cs.status = $${countParamCount}`;
      countParams.push(status);
    }

    if (is_opd !== undefined) {
      countParamCount++;
      countQuery += ` AND cs.is_opd = $${countParamCount}`;
      countParams.push(is_opd === 'true');
    }

    if (is_ipd !== undefined) {
      countParamCount++;
      countQuery += ` AND cs.is_ipd = $${countParamCount}`;
      countParams.push(is_ipd === 'true');
    }

    if (is_emergency !== undefined) {
      countParamCount++;
      countQuery += ` AND cs.is_emergency = $${countParamCount}`;
      countParams.push(is_emergency === 'true');
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].total);

    const result = await pool.query(query, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Casesheets retrieved successfully',
      data: {
        casesheets: result.rows,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalCount / parseInt(limit)),
          totalItems: totalCount,
          itemsPerPage: parseInt(limit)
        }
      }
    });

  } catch (error) {
    console.error('Error fetching casesheets:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching casesheets',
      error: error.message
    });
  }
};

/**
 * Get specific casesheet by ID
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const getCasesheetById = async (req, res) => {
  try {
    const { id } = req.params;
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    const query = `
      SELECT 
        cs.*,
        p.first_name,
        p.last_name,
        p.age,
        p.gender
      FROM casesheets cs
      LEFT JOIN patients p ON cs.patient_id = p.patient_id
      LEFT JOIN appointments a ON cs.appointment_id = a.appointment_id
      LEFT JOIN hospital_info hi ON cs.hospital_id = hi.hospital_id
      WHERE cs.casesheet_id = $1 AND cs.hospital_id = $2
    `;

    const result = await pool.query(query, [parseInt(id), parseInt(hospital_id)]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Casesheet not found for this hospital'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Casesheet retrieved successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching casesheet:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error while fetching casesheet',
      error: error.message
    });
  }
};

/**
 * Update casesheet: chief complaint, add nurse notes, update ESI level
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const updateCasesheetDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const { 
      hospital_id, 
      chief_complaint, 
      nurse_note, 
      esi_level 
    } = req.body;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    // Check if casesheet exists
    const checkQuery = `
      SELECT nurse_notes 
      FROM casesheets 
      WHERE casesheet_id = $1 AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [parseInt(id), parseInt(hospital_id)]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Casesheet not found'
      });
    }

    let updateFields = [];
    let queryParams = [];
    let paramCount = 1;

    // Update chief complaint if provided
    if (chief_complaint !== undefined) {
      updateFields.push(`chief_complaint = $${paramCount}`);
      queryParams.push(chief_complaint);
      paramCount++;
    }

    // Update ESI level if provided
    if (esi_level !== undefined) {
      const validEsiLevels = ['1', '2', '3', '4', '5'];
      if (!validEsiLevels.includes(esi_level.toString())) {
        return res.status(400).json({
          success: false,
          message: 'ESI level must be between 1 and 5'
        });
      }
      updateFields.push(`esi_level = $${paramCount}`);
      queryParams.push(esi_level);
      paramCount++;
    }

    // Add nurse note if provided
    if (nurse_note !== undefined && nurse_note !== null && nurse_note.trim() !== '') {
      let existingNotes = checkResult.rows[0].nurse_notes || [];
      
      if (!Array.isArray(existingNotes)) {
        existingNotes = [];
      }

      const newNote = {
        id: Date.now(),
        note: nurse_note.trim(),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString()
      };

      existingNotes.push(newNote);

      updateFields.push(`nurse_notes = $${paramCount}`);
      queryParams.push(JSON.stringify(existingNotes));
      paramCount++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide chief_complaint, nurse_note, or esi_level to update'
      });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);

    const updateQuery = `
      UPDATE casesheets 
      SET ${updateFields.join(', ')}
      WHERE casesheet_id = $${paramCount} AND hospital_id = $${paramCount + 1}
      RETURNING *
    `;

    queryParams.push(parseInt(id));
    queryParams.push(parseInt(hospital_id));

    const result = await pool.query(updateQuery, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Casesheet updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error updating casesheet:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

/**
 * Add or edit pre_daignosis, daiagnosis, observation, and casesheet_decsion
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 */
export const updateCasesheetMedicalDetails = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      hospital_id,
      pre_daignosis,
      daiagnosis,
      observation,
      casesheet_decsion
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        success: false,
        message: 'Valid casesheet_id is required'
      });
    }

    // Check if casesheet exists
    const checkQuery = `
      SELECT casesheet_id 
      FROM casesheets 
      WHERE casesheet_id = $1 AND hospital_id = $2
    `;
    const checkResult = await pool.query(checkQuery, [parseInt(id), parseInt(hospital_id)]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Casesheet not found for this hospital'
      });
    }

    // Build update query
    let updateFields = [];
    let queryParams = [];
    let paramCount = 1;

    if (pre_daignosis !== undefined) {
      updateFields.push(`pre_daignosis = $${paramCount}`);
      queryParams.push(pre_daignosis || null);
      paramCount++;
    }

    if (daiagnosis !== undefined) {
      updateFields.push(`daiagnosis = $${paramCount}`);
      queryParams.push(daiagnosis || null);
      paramCount++;
    }

    if (observation !== undefined) {
      if (observation !== null && typeof observation === 'object') {
        updateFields.push(`observation = $${paramCount}`);
        queryParams.push(JSON.stringify(observation));
        paramCount++;
      } else if (observation === null) {
        updateFields.push(`observation = $${paramCount}`);
        queryParams.push(null);
        paramCount++;
      } else {
        return res.status(400).json({
          success: false,
          message: 'observation must be a valid JSON object or null'
        });
      }
    }

    if (casesheet_decsion !== undefined) {
      updateFields.push(`casesheet_decsion = $${paramCount}`);
      queryParams.push(casesheet_decsion || null);
      paramCount++;
    }

    if (updateFields.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Provide at least one field: pre_daignosis, daiagnosis, observation, or casesheet_decsion'
      });
    }

    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);

    const updateQuery = `
      UPDATE casesheets 
      SET ${updateFields.join(', ')}
      WHERE casesheet_id = $${paramCount} AND hospital_id = $${paramCount + 1}
      RETURNING *
    `;

    queryParams.push(parseInt(id));
    queryParams.push(parseInt(hospital_id));

    const result = await pool.query(updateQuery, queryParams);

    return res.status(200).json({
      success: true,
      message: 'Casesheet medical details updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error updating casesheet medical details:', error);
    return res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};