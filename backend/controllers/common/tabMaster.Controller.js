import pool from '../../config/database.js';

// Create new tab
export const createTab = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const { tab_name, tab_code, tab_routes, section_id } = req.body;

    // Validation
    if (!tab_name || !tab_code) {
      return res.status(400).json({
        success: false,
        message: 'Tab name and tab code are required'
      });
    }

    const result = await pool.query(
      `INSERT INTO tab_master (hospital_id, tab_name, tab_code, tab_routes, section_id) 
       VALUES ($1, $2, $3, $4, $5) 
       RETURNING *`,
      [hospital_id, tab_name, tab_code, tab_routes || null, section_id]
    );

    res.status(201).json({
      success: true,
      message: 'Tab created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating tab:', error);
    
    // Handle unique constraint violations
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Tab name or tab code already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create tab',
      error: error.message
    });
  }
};

// Edit tab (is_active only)
export const editTabStatus = async (req, res) => {
  try {
    const { tab_id } = req.params;
    const { is_active } = req.body;

    // Validation
    if (typeof is_active !== 'boolean') {
      return res.status(400).json({
        success: false,
        message: 'is_active must be a boolean value'
      });
    }

    const result = await pool.query(
      `UPDATE tab_master 
       SET is_active = $1 
       WHERE tab_id = $2 
       RETURNING *`,
      [is_active, tab_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tab not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Tab status updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating tab status:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update tab status',
      error: error.message
    });
  }
};

// Get all tabs
export const getAllTabs = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const hospId = (hospital_id && hospital_id !== 'undefined' && hospital_id !== 'null') ? parseInt(hospital_id) : 1;
    const result = await pool.query(
      `
      SELECT
          tm.tab_id,
          tm.hospital_id,
          tm.section_id,
          tm.tab_name,
          tm.tab_code,
          tm.tab_routes,
          tm.is_active,
          tm.created_at,
          ss.section_name,
          ss.section_code,
          ss.display_order
      FROM tab_master tm
      LEFT JOIN sidebar_sections ss
          ON tm.section_id = ss.section_id
      WHERE (tm.hospital_id = $1 OR tm.hospital_id = 1)
      ORDER BY
          COALESCE(ss.display_order, 999),
          tm.tab_id;
      `,
      [hospId]
    );

    res.status(200).json({
      success: true,
      message: 'Tabs retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching all tabs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch tabs',
      error: error.message
    });
  }
};

// Get active tabs only
export const getActiveTabs = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const hospId = (hospital_id && hospital_id !== 'undefined' && hospital_id !== 'null') ? parseInt(hospital_id) : 1;
    const result = await pool.query(
      `SELECT * FROM tab_master 
       WHERE (hospital_id = $1 OR hospital_id = 1)
       AND is_active = TRUE 
       ORDER BY tab_id ASC`,
      [hospId]
    );

    res.status(200).json({
      success: true,
      message: 'Active tabs retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching active tabs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch active tabs',
      error: error.message
    });
  }
};

// Delete tab
export const deleteTab = async (req, res) => {
  try {
    const { tab_id } = req.params;

    // Validation
    if (!tab_id) {
      return res.status(400).json({
        success: false,
        message: 'Tab ID is required'
      });
    }

    const result = await pool.query(
      `DELETE FROM tab_master 
       WHERE tab_id = $1 
       RETURNING *`,
      [tab_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tab not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Tab deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error deleting tab:', error);
    
    // Handle foreign key constraint violations
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete tab as it is referenced by other records'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to delete tab',
      error: error.message
    });
  }
};

//get all sidebar sections
export const getSidebarSections = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        section_id,
        section_name,
        section_code,
        display_order
      FROM sidebar_sections
      ORDER BY display_order;
    `);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching sidebar sections:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch sidebar sections",
    });
  }
};
