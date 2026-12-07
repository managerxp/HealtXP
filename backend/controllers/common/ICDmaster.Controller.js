import pool from '../../config/database.js';

// Get all ICD codes
export const getAllICDCodes = async (req, res) => {
  try {
    const query = `
      SELECT 
        icd_id,
        icd_category,
        icd_code,
        condition_name
      FROM icd_master
      ORDER BY icd_code ASC
    `;
    
    const result = await pool.query(query);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching ICD codes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ICD codes',
      error: error.message
    });
  }
};

// Get ICD codes by category
export const getICDCodesByCategory = async (req, res) => {
  try {
    const category = req.params.category || req.query.category;
    
    if (!category) {
      return res.status(400).json({
        success: false,
        message: 'Category parameter is required'
      });
    }

    const query = `
      SELECT 
        icd_id,
        icd_category,
        icd_code,
        condition_name
      FROM icd_master
      WHERE LOWER(icd_category) = LOWER($1) OR LOWER(icd_category) LIKE LOWER($2)
      ORDER BY icd_code ASC
    `;
    
    const result = await pool.query(query, [category, `%${category}%`]);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching ICD codes by category:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ICD codes by category',
      error: error.message
    });
  }
};

// Add a new ICD code
export const addICDCode = async (req, res) => {
  try {
    const { icd_category, icd_code, condition_name } = req.body;

    if (!icd_code || !condition_name) {
      return res.status(400).json({
        success: false,
        message: 'icd_code and condition_name are required'
      });
    }

    const cleanCode = icd_code.trim().toUpperCase();
    const cleanCategory = (icd_category && icd_category.trim()) || 'General';
    const cleanCondition = condition_name.trim();

    // Check if code already exists
    const checkQuery = `SELECT * FROM icd_master WHERE UPPER(icd_code) = UPPER($1)`;
    const checkResult = await pool.query(checkQuery, [cleanCode]);

    if (checkResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: `ICD Code '${cleanCode}' already exists`,
        data: checkResult.rows[0]
      });
    }

    const insertQuery = `
      INSERT INTO icd_master (icd_category, icd_code, condition_name)
      VALUES ($1, $2, $3)
      RETURNING *
    `;

    const result = await pool.query(insertQuery, [cleanCategory, cleanCode, cleanCondition]);

    res.status(201).json({
      success: true,
      message: 'ICD Code added successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error adding ICD code:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to add ICD code',
      error: error.message
    });
  }
};

// Search ICD codes by condition name or code
export const searchICDCodes = async (req, res) => {
  try {
    const { search } = req.query;
    
    if (!search) {
      return res.status(400).json({
        success: false,
        message: 'Search parameter is required'
      });
    }
    
    const query = `
      SELECT 
        icd_id,
        icd_category,
        icd_code,
        condition_name
      FROM icd_master
      WHERE 
        LOWER(condition_name) LIKE LOWER($1) OR
        LOWER(icd_code) LIKE LOWER($1)
      ORDER BY icd_code ASC
      LIMIT 100
    `;
    
    const result = await pool.query(query, [`%${search}%`]);
    
    res.status(200).json({
      success: true,
      data: result.rows,
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error searching ICD codes:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to search ICD codes',
      error: error.message
    });
  }
};

// Get specific ICD code by ID
export const getICDCodeById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        icd_id,
        icd_category,
        icd_code,
        condition_name
      FROM icd_master
      WHERE icd_id = $1
    `;
    
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'ICD code not found'
      });
    }
    
    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching ICD code by ID:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ICD code',
      error: error.message
    });
  }
};

// Get all unique ICD categories
export const getICDCategories = async (req, res) => {
  try {
    const query = `
      SELECT DISTINCT icd_category
      FROM icd_master
      WHERE icd_category IS NOT NULL
      ORDER BY icd_category ASC
    `;
    
    const result = await pool.query(query);
    
    res.status(200).json({
      success: true,
      data: result.rows.map(row => row.icd_category),
      total: result.rows.length
    });
  } catch (error) {
    console.error('Error fetching ICD categories:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch ICD categories',
      error: error.message
    });
  }
};
