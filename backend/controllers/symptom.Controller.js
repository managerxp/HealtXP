import pool from '../config/database.js';

// Get all symptoms
export const getAllSymptoms = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        s.symptom_id,
        s.keyword,
        s.weight,
        s.created_at,
        s.updated_at,
        sp.sp_id,
        sp.name as specialization_name
      FROM symptoms s
      JOIN specializations sp ON s.sp_id = sp.sp_id
      ORDER BY s.keyword
    `);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rowCount
    });
  } catch (error) {
    console.error('Error fetching symptoms:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch symptoms',
      error: error.message
    });
  }
};

// Get symptom by ID
export const getSymptomById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const result = await pool.query(`
      SELECT 
        s.symptom_id,
        s.keyword,
        s.weight,
        s.created_at,
        s.updated_at,
        sp.sp_id,
        sp.name as specialization_name
      FROM symptoms s
      JOIN specializations sp ON s.sp_id = sp.sp_id
      WHERE s.symptom_id = $1
    `, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Symptom not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching symptom:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch symptom',
      error: error.message
    });
  }
};

// Create new symptom
export const createSymptom = async (req, res) => {
  try {
    const { keyword, sp_id, weight = 1 } = req.body;
    
    // Validation
    if (!keyword || keyword.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Symptom keyword is required'
      });
    }
    
    if (!sp_id) {
      return res.status(400).json({
        success: false,
        message: 'Specialization ID is required'
      });
    }

    // Check if specialization exists
    const specializationCheck = await pool.query(
      'SELECT sp_id FROM specializations WHERE sp_id = $1',
      [sp_id]
    );

    if (specializationCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid specialization ID'
      });
    }
    
    // Check if symptom already exists
    const checkResult = await pool.query(
      'SELECT symptom_id FROM symptoms WHERE LOWER(keyword) = LOWER($1)',
      [keyword.trim()]
    );
    
    if (checkResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Symptom already exists'
      });
    }
    
    const result = await pool.query(`
      INSERT INTO symptoms (keyword, sp_id, weight) 
      VALUES ($1, $2, $3) 
      RETURNING symptom_id, keyword, sp_id, weight, created_at
    `, [keyword.trim(), sp_id, weight]);
    
    res.status(201).json({
      success: true,
      message: 'Symptom created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating symptom:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create symptom',
      error: error.message
    });
  }
};

// Update symptom
export const updateSymptom = async (req, res) => {
  try {
    const { id } = req.params;
    const { keyword, sp_id, weight } = req.body;
    
    // Validation
    if (keyword && keyword.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Symptom keyword cannot be empty'
      });
    }

    if (sp_id) {
      // Check if specialization exists
      const specializationCheck = await pool.query(
        'SELECT sp_id FROM specializations WHERE sp_id = $1',
        [sp_id]
      );

      if (specializationCheck.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: 'Invalid specialization ID'
        });
      }
    }
    
    // Check if the symptom exists
    const checkExist = await pool.query(
      'SELECT symptom_id FROM symptoms WHERE symptom_id = $1',
      [id]
    );
    
    if (checkExist.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Symptom not found'
      });
    }
    
    // Check if another symptom with the same keyword exists
    if (keyword) {
      const checkDuplicate = await pool.query(
        'SELECT symptom_id FROM symptoms WHERE LOWER(keyword) = LOWER($1) AND symptom_id != $2',
        [keyword.trim(), id]
      );
      
      if (checkDuplicate.rows.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Another symptom with this keyword already exists'
        });
      }
    }
    
    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (keyword) {
      updates.push(`keyword = $${paramCount}`);
      values.push(keyword.trim());
      paramCount++;
    }

    if (sp_id) {
      updates.push(`sp_id = $${paramCount}`);
      values.push(sp_id);
      paramCount++;
    }

    if (weight !== undefined) {
      updates.push(`weight = $${paramCount}`);
      values.push(weight);
      paramCount++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid fields to update'
      });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE symptoms 
      SET ${updates.join(', ')}
      WHERE symptom_id = $${paramCount}
      RETURNING symptom_id, keyword, sp_id, weight, updated_at
    `;

    const result = await pool.query(query, values);
    
    res.status(200).json({
      success: true,
      message: 'Symptom updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating symptom:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update symptom',
      error: error.message
    });
  }
};

// Delete symptom
export const deleteSymptom = async (req, res) => {
  try {
    const { id } = req.params;
    
    // Check if the symptom exists
    const checkExist = await pool.query(
      'SELECT symptom_id FROM symptoms WHERE symptom_id = $1',
      [id]
    );
    
    if (checkExist.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Symptom not found'
      });
    }
    
    await pool.query('DELETE FROM symptoms WHERE symptom_id = $1', [id]);
    
    res.status(200).json({
      success: true,
      message: 'Symptom deleted successfully'
    });
  } catch (error) {
    console.error('Error deleting symptom:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete symptom',
      error: error.message
    });
  }
};

// Search symptoms
export const searchSymptoms = async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }
    
    const result = await pool.query(`
      SELECT 
        s.symptom_id,
        s.keyword,
        s.weight,
        sp.sp_id,
        sp.name as specialization_name
      FROM symptoms s
      JOIN specializations sp ON s.sp_id = sp.sp_id
      WHERE s.keyword ILIKE $1 
      ORDER BY s.keyword
    `, [`%${query.trim()}%`]);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rowCount
    });
  } catch (error) {
    console.error('Error searching symptoms:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search symptoms',
      error: error.message
    });
  }
};

// Get symptoms by specialization
export const getSymptomsBySpecialization = async (req, res) => {
  try {
    const { sp_id } = req.params;
    
    const result = await pool.query(`
      SELECT 
        s.symptom_id,
        s.keyword,
        s.weight,
        sp.name as specialization_name
      FROM symptoms s
      JOIN specializations sp ON s.sp_id = sp.sp_id
      WHERE s.sp_id = $1
      ORDER BY s.weight DESC, s.keyword
    `, [sp_id]);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rowCount
    });
  } catch (error) {
    console.error('Error fetching symptoms by specialization:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch symptoms',
      error: error.message
    });
  }
};

// Get symptoms for autocomplete
export const getSymptomsAutocomplete = async (req, res) => {
  try {
    const { query } = req.query;
    
    if (!query || query.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Search query is required'
      });
    }
    
    const result = await pool.query(`
      SELECT 
        s.symptom_id,
        s.keyword,
        s.weight,
        sp.name as specialization_name
      FROM symptoms s
      JOIN specializations sp ON s.sp_id = sp.sp_id
      WHERE s.keyword ILIKE $1 
      ORDER BY s.weight DESC, s.keyword
      LIMIT 10
    `, [`%${query.trim()}%`]);
    
    res.status(200).json({
      success: true,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching symptoms for autocomplete:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch symptoms',
      error: error.message
    });
  }
};

// Get all specializations for dropdown
export const getAllSpecializationsForDropdown = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT sp_id, name 
      FROM specializations 
      ORDER BY name
    `);
    
    res.status(200).json({
      success: true,
      data: result.rows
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

// Enhanced Analyze symptoms and suggest specialization with detailed matching
export const analyzeSymptoms = async (req, res) => {
  try {
    // Check if req.body exists and has symptoms
    if (!req.body || typeof req.body !== 'object') {
      return res.status(400).json({
        success: false,
        message: 'Request body is required'
      });
    }

    const { symptoms } = req.body;
    
    if (!symptoms || !Array.isArray(symptoms) || symptoms.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Symptoms array is required'
      });
    }
    
    // Clean and prepare symptoms for matching
    const symptomList = symptoms.map(s => s.toLowerCase().trim()).filter(s => s.length > 0);
    
    if (symptomList.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No valid symptoms provided'
      });
    }

    // Get all symptoms from database with their specializations
    const allSymptoms = await pool.query(`
      SELECT 
        s.symptom_id,
        s.keyword,
        s.weight,
        sp.sp_id,
        sp.name as specialization_name
      FROM symptoms s
      JOIN specializations sp ON s.sp_id = sp.sp_id
      ORDER BY s.weight DESC
    `);

    // Find matching symptoms and calculate scores
    const matches = [];
    const specializationScores = {};

    symptomList.forEach(userSymptom => {
      allSymptoms.rows.forEach(dbSymptom => {
        // Check for exact match or partial match
        if (userSymptom === dbSymptom.keyword.toLowerCase() || 
            dbSymptom.keyword.toLowerCase().includes(userSymptom) ||
            userSymptom.includes(dbSymptom.keyword.toLowerCase())) {
          
          matches.push({
            userSymptom,
            matchedSymptom: dbSymptom.keyword,
            specialization: dbSymptom.specialization_name,
            weight: dbSymptom.weight,
            matchType: userSymptom === dbSymptom.keyword.toLowerCase() ? 'exact' : 'partial'
          });

          // Calculate score for this specialization
          if (!specializationScores[dbSymptom.sp_id]) {
            specializationScores[dbSymptom.sp_id] = {
              sp_id: dbSymptom.sp_id,
              name: dbSymptom.specialization_name,
              totalWeight: 0,
              symptomCount: 0,
              matchedSymptoms: []
            };
          }

          specializationScores[dbSymptom.sp_id].totalWeight += dbSymptom.weight;
          specializationScores[dbSymptom.sp_id].symptomCount += 1;
          specializationScores[dbSymptom.sp_id].matchedSymptoms.push({
            symptom: dbSymptom.keyword,
            weight: dbSymptom.weight,
            matchType: userSymptom === dbSymptom.keyword.toLowerCase() ? 'exact' : 'partial'
          });
        }
      });
    });

    // Convert to array and sort by score
    const specializations = Object.values(specializationScores)
      .sort((a, b) => {
        // Primary sort by total weight
        if (b.totalWeight !== a.totalWeight) {
          return b.totalWeight - a.totalWeight;
        }
        // Secondary sort by number of symptoms
        return b.symptomCount - a.symptomCount;
      });

    // Calculate confidence level
    let confidence = 'low';
    if (specializations.length > 0) {
      const topSpecialization = specializations[0];
      if (topSpecialization.totalWeight >= 8) {
        confidence = 'high';
      } else if (topSpecialization.totalWeight >= 4) {
        confidence = 'medium';
      }
    }

    // Get top 3 specializations
    const topSpecializations = specializations.slice(0, 3);

    res.status(200).json({
      success: true,
      data: {
        inputSymptoms: symptomList,
        matchedSymptoms: matches,
        specializations: topSpecializations,
        suggested_specialization: topSpecializations[0] || null,
        confidence: confidence,
        totalMatches: matches.length
      }
    });
  } catch (error) {
    console.error('Error analyzing symptoms:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to analyze symptoms',
      error: error.message
    });
  }
};