import pool from '../config/database.js';

// Get all specializations
export const getAllSpecializations = async (req, res) => {
  try {
    const { hospital_id } = req.query;
    let query = `
      SELECT sp_id, name, hospital_id, is_active 
      FROM specializations 
      WHERE 1=1
    `;
    const params = [];
    
    if (hospital_id) {
      query += ` AND hospital_id = $1`;
      params.push(hospital_id);
    }
    
    query += ` ORDER BY name`;
    const result = await pool.query(query, params);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rowCount
    });
  } catch (error) {
    console.error('Error fetching specializations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch specializations',
      error: error.message
    });
  }
};

// Get specialization by ID
export const getSpecializationById = async (req, res) => {
  try {
    const { id } = req.params;
    const { hospital_id } = req.query;
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    const result = await pool.query(`
      SELECT sp_id, name, hospital_id, is_active 
      FROM specializations 
      WHERE sp_id = $1 AND hospital_id = $2
    `, [id, hospital_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Specialization not found or does not belong to this hospital'
      });
    }
    
    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching specialization:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch specialization',
      error: error.message
    });
  }
};

// Create new specialization
export const createSpecialization = async (req, res) => {
  try {
    const { name, hospital_id } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Specialization name is required'
      });
    }
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    // Check if specialization already exists for this hospital
    const checkResult = await pool.query(`
      SELECT sp_id FROM specializations 
      WHERE LOWER(name) = LOWER($1) AND hospital_id = $2
    `, [name.trim(), hospital_id]);
    
    if (checkResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Specialization already exists for this hospital'
      });
    }
    
    const result = await pool.query(`
      INSERT INTO specializations (name, hospital_id) 
      VALUES ($1, $2) 
      RETURNING sp_id, name, hospital_id
    `, [name.trim(), hospital_id]);
    
    res.status(201).json({
      success: true,
      message: 'Specialization created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating specialization:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create specialization',
      error: error.message
    });
  }
};

// Update specialization
export const updateSpecialization = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, hospital_id } = req.body;
    
    if (!name || name.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Specialization name is required'
      });
    }
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    // Check if the specialization exists and belongs to this hospital
    const checkExist = await pool.query(`
      SELECT sp_id FROM specializations 
      WHERE sp_id = $1 AND hospital_id = $2
    `, [id, hospital_id]);
    
    if (checkExist.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Specialization not found or does not belong to this hospital'
      });
    }
    
    // Check if another specialization with the same name exists in this hospital
    const checkDuplicate = await pool.query(`
      SELECT sp_id FROM specializations 
      WHERE LOWER(name) = LOWER($1) AND hospital_id = $2 AND sp_id != $3
    `, [name.trim(), hospital_id, id]);
    
    if (checkDuplicate.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Another specialization with this name already exists for this hospital'
      });
    }
    
    const result = await pool.query(`
      UPDATE specializations 
      SET name = $1 
      WHERE sp_id = $2 AND hospital_id = $3
      RETURNING sp_id, name, hospital_id, is_active
    `, [name.trim(), id, hospital_id]);
    
    res.status(200).json({
      success: true,
      message: 'Specialization updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating specialization:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update specialization',
      error: error.message
    });
  }
};

// Delete specialization (hard delete)
export const deleteSpecialization = async (req, res) => {
  try {
    const { id } = req.params;
    const { hospital_id } = req.body;
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    // Check if the specialization exists and belongs to this hospital
    const checkExist = await pool.query(`
      SELECT sp_id FROM specializations 
      WHERE sp_id = $1 AND hospital_id = $2
    `, [id, hospital_id]);
    
    if (checkExist.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Specialization not found or does not belong to this hospital'
      });
    }
    
    // Check if specialization is being used by any employee
    // const checkUsage = await pool.query(`
    //   SELECT employee_id FROM employees WHERE sp_id = $1 LIMIT 1
    // `, [id]);
    
    // if (checkUsage.rows.length > 0) {
    //   return res.status(400).json({
    //     success: false,
    //     message: 'Cannot delete specialization. It is being used by employees.'
    //   });
    // }
    
    await pool.query(`
      DELETE FROM specializations 
      WHERE sp_id = $1 AND hospital_id = $2
    `, [id, hospital_id]);
    
    res.status(200).json({
      success: true,
      message: 'Specialization deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting specialization:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete specialization',
      error: error.message
    });
  }
};

// Soft delete specialization (if is_active column exists)
export const softDeleteSpecialization = async (req, res) => {
  try {
    const { id } = req.params;
    const { hospital_id } = req.body;
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    // Check if the specialization exists and belongs to this hospital
    const checkExist = await pool.query(`
      SELECT sp_id FROM specializations 
      WHERE sp_id = $1 AND hospital_id = $2 AND is_active = true
    `, [id, hospital_id]);
    
    if (checkExist.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Specialization not found, already inactive, or does not belong to this hospital'
      });
    }
    
    const result = await pool.query(`
      UPDATE specializations 
      SET is_active = false 
      WHERE sp_id = $1 AND hospital_id = $2
      RETURNING sp_id, name, hospital_id, is_active
    `, [id, hospital_id]);
    
    res.status(200).json({
      success: true,
      message: 'Specialization deactivated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error soft deleting specialization:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to deactivate specialization',
      error: error.message
    });
  }
};

// Reactivate specialization
export const reactivateSpecialization = async (req, res) => {
  try {
    const { id } = req.params;
    const { hospital_id } = req.body;
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    const result = await pool.query(`
      UPDATE specializations 
      SET is_active = true 
      WHERE sp_id = $1 AND hospital_id = $2
      RETURNING sp_id, name, hospital_id, is_active
    `, [id, hospital_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Specialization not found or does not belong to this hospital'
      });
    }
    
    res.status(200).json({
      success: true,
      message: 'Specialization reactivated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error reactivating specialization:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to reactivate specialization',
      error: error.message
    });
  }
};

// Get specializations by hospital
export const getSpecializationsByHospital = async (req, res) => {
  try {
    const { hospital_id } = req.params;
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    const result = await pool.query(`
      SELECT sp_id, name, hospital_id, is_active 
      FROM specializations 
      WHERE hospital_id = $1 AND is_active = true
      ORDER BY name
    `, [hospital_id]);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rowCount
    });
  } catch (error) {
    console.error('Error fetching specializations by hospital:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch specializations',
      error: error.message
    });
  }
};

// Search specializations
export const searchSpecializations = async (req, res) => {
  try {
    const { query, hospital_id } = req.query;
    
    if (!query || query.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    const result = await pool.query(`
      SELECT sp_id, name, hospital_id, is_active 
      FROM specializations 
      WHERE name ILIKE $1 AND hospital_id = $2 AND is_active = true
      ORDER BY name
    `, [`%${query.trim()}%`, hospital_id]);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rowCount
    });
  } catch (error) {
    console.error('Error searching specializations:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search specializations',
      error: error.message
    });
  }
};

// Bulk create specializations
export const bulkCreateSpecializations = async (req, res) => {
  try {
    const { specializations, hospital_id } = req.body;
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }
    
    if (!specializations || !Array.isArray(specializations) || specializations.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide an array of specializations'
      });
    }
    
    const results = [];
    const errors = [];
    
    for (const spec of specializations) {
      const name = spec.name?.trim() || spec.trim?.() || '';
      
      if (!name) {
        errors.push('Empty specialization name provided');
        continue;
      }
      
      try {
        // Check if exists
        const checkResult = await pool.query(`
          SELECT sp_id FROM specializations 
          WHERE LOWER(name) = LOWER($1) AND hospital_id = $2
        `, [name, hospital_id]);
        
        if (checkResult.rows.length > 0) {
          errors.push(`${name} already exists`);
          continue;
        }
        
        // Insert
        const result = await pool.query(`
          INSERT INTO specializations (name, hospital_id) 
          VALUES ($1, $2) 
          RETURNING sp_id, name, hospital_id, is_active
        `, [name, hospital_id]);
        
        results.push(result.rows[0]);
      } catch (error) {
        errors.push(`${name}: ${error.message}`);
      }
    }
    
    res.status(201).json({
      success: true,
      message: 'Bulk create completed',
      data: {
        added: results,
        errors: errors.length > 0 ? errors : undefined,
        totalAdded: results.length,
        totalErrors: errors.length
      }
    });
  } catch (error) {
    console.error('Error in bulk create:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create specializations',
      error: error.message
    });
  }
};