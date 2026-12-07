import pool from '../../config/database.js';

// CREATE Test Category
export const createTestCategory = async (req, res) => {
  try {
    const { hospital_id, category_name, description } = req.body;

    // Validate required fields
    if (!hospital_id || !category_name) {
      return res.status(400).json({
        success: false,
        error: "hospital_id and category_name are required fields"
      });
    }

    const query = `
      INSERT INTO test_category_master (hospital_id, category_name, description)
      VALUES ($1, $2, $3) 
      RETURNING *
    `;
    const values = [hospital_id, category_name, description];
    const result = await pool.query(query, values);

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (error) {
    // Handle unique constraint violation for category_name
    if (error.code === '23505') { // PostgreSQL unique violation error code
      return res.status(409).json({
        success: false,
        error: "Category name already exists"
      });
    }
    
    // Handle foreign key constraint violation
    if (error.code === '23503') {
      return res.status(404).json({
        success: false,
        error: "Hospital not found"
      });
    }

    res.status(500).json({ success: false, error: error.message });
  }
};

// GET ALL Test Categories
export const getAllTestCategories = async (req, res) => {
  try {
    const { hospital_id } = req.query; // Change from req.body to req.query
    
    if (!hospital_id) {
      return res.status(400).json({ 
        success: false, 
        error: "hospital_id is required" 
      });
    }

    const query = 'SELECT * FROM test_category_master WHERE hospital_id = $1 ORDER BY created_at DESC';
    const result = await pool.query(query, [hospital_id]);
    
    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// GET Test Category BY ID
export const getTestCategoryById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'SELECT * FROM test_category_master WHERE category_id = $1';
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Test category not found' });
    }
    
    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// UPDATE Test Category
export const updateTestCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const { category_name, description } = req.body;

    const query = `
      UPDATE test_category_master 
      SET category_name = $1, description = $2, updated_at = CURRENT_TIMESTAMP 
      WHERE category_id = $3 
      RETURNING *
    `;
    const values = [category_name, description, id];
    const result = await pool.query(query, values);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Test category not found' });
    }

    res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// DELETE Test Category
export const deleteTestCategory = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = 'DELETE FROM test_category_master WHERE category_id = $1 RETURNING *';
    const result = await pool.query(query, [id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Test category not found' });
    }
    
    res.status(200).json({ success: true, message: 'Test category deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};
