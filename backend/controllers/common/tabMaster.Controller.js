import pool from '../../config/database.js';
import { seedTabsIfEmpty, ensureSidebarSectionsSeeded } from '../../utils/sidebarTabsSeed.js';
import { tenant } from '../../config/tenant.js';

const parseHospitalId = (value) => {
  if (value === undefined || value === null || value === '' || value === 'undefined' || value === 'null') {
    return null;
  }
  const n = parseInt(value, 10);
  return isNaN(n) || n <= 0 ? null : n;
};

// Create new tab
export const createTab = async (req, res) => {
  try {
    const { tab_name, tab_code, tab_routes, section_id } = req.body;
    let hospId = parseHospitalId(req.query.hospital_id) || parseHospitalId(req.body.hospital_id);

    if (!hospId) {
      const hospRes = await pool.query(`SELECT hospital_id FROM hospital_info ORDER BY hospital_id ASC LIMIT 1`);
      hospId = hospRes.rows[0]?.hospital_id || 1;
    }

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
      [hospId, tab_name.trim(), tab_code.trim(), tab_routes || null, section_id || null]
    );

    res.status(201).json({
      success: true,
      message: 'Tab created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating tab:', error);

    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Tab code already exists'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Failed to create tab',
      error: error.message
    });
  }
};

// Update existing tab details
export const updateTab = async (req, res) => {
  try {
    const { tab_id } = req.params;
    const { tab_name, tab_code, tab_routes, section_id, is_active } = req.body;

    if (!tab_id) {
      return res.status(400).json({
        success: false,
        message: 'Tab ID is required'
      });
    }

    if (!tab_name || !tab_code) {
      return res.status(400).json({
        success: false,
        message: 'Tab name and tab code are required'
      });
    }

    const result = await pool.query(
      `UPDATE tab_master
       SET tab_name = $1,
           tab_code = $2,
           tab_routes = $3,
           section_id = $4,
           is_active = COALESCE($5, is_active)
       WHERE tab_id = $6
       RETURNING *`,
      [
        tab_name.trim(),
        tab_code.trim(),
        tab_routes || null,
        section_id || null,
        typeof is_active === 'boolean' ? is_active : null,
        tab_id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tab not found'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Tab updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating tab:', error);
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Tab code already exists'
      });
    }
    res.status(500).json({
      success: false,
      message: 'Failed to update tab',
      error: error.message
    });
  }
};

// Edit tab (is_active only)
export const editTabStatus = async (req, res) => {
  try {
    const { tab_id } = req.params;
    const { is_active } = req.body;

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

// Get all tabs (auto-seeds all sidebar tabs ONLY when tab_master is empty)
export const getAllTabs = async (req, res) => {
  try {
    const hospId = parseHospitalId(req.query.hospital_id) || 1;
    await tenant.exit(() => seedTabsIfEmpty(pool, hospId));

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
      WHERE (
        tm.hospital_id = $1
        OR tm.hospital_id = 1
        OR tm.hospital_id = (SELECT MIN(hospital_id) FROM tab_master)
      )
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
  try {
    const hospId = parseHospitalId(req.query.hospital_id) || 1;
    await tenant.exit(() => seedTabsIfEmpty(pool, hospId));

    const result = await pool.query(
      `SELECT
         tm.*,
         ss.section_name,
         ss.section_code,
         ss.display_order
       FROM tab_master tm
       LEFT JOIN sidebar_sections ss ON tm.section_id = ss.section_id
       WHERE (
         tm.hospital_id = $1
         OR tm.hospital_id = 1
         OR tm.hospital_id = (SELECT MIN(hospital_id) FROM tab_master)
       )
       AND tm.is_active = TRUE
       ORDER BY COALESCE(ss.display_order, 999), tm.tab_id ASC`,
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

// ── Tab Category Master (sidebar_sections) ───────────────────────────────────

// Get all tab categories / sidebar sections with tab counts
export const getSidebarSections = async (req, res) => {
  try {
    await tenant.exit(() => ensureSidebarSectionsSeeded(pool));

    const result = await pool.query(`
      SELECT
        ss.section_id,
        ss.section_name,
        ss.section_code,
        ss.display_order,
        COUNT(tm.tab_id)::int AS tab_count
      FROM sidebar_sections ss
      LEFT JOIN tab_master tm ON tm.section_id = ss.section_id
      GROUP BY ss.section_id, ss.section_name, ss.section_code, ss.display_order
      ORDER BY ss.display_order ASC, ss.section_id ASC;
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

// Create a new tab category
export const createSidebarSection = async (req, res) => {
  try {
    const { section_name, section_code, display_order } = req.body;
    if (!section_name?.trim() || !section_code?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name and category code are required'
      });
    }

    let orderVal = parseInt(display_order, 10);
    if (isNaN(orderVal)) {
      const maxRes = await pool.query(`SELECT COALESCE(MAX(display_order), 0) + 1 AS next_order FROM sidebar_sections`);
      orderVal = maxRes.rows[0].next_order;
    }

    const result = await pool.query(
      `INSERT INTO sidebar_sections (section_name, section_code, display_order)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [section_name.trim(), section_code.trim().toUpperCase(), orderVal]
    );

    return res.status(201).json({
      success: true,
      message: 'Tab category created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating tab category:', error);
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Category name or code already exists'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to create tab category',
      error: error.message
    });
  }
};

// Update an existing tab category
export const updateSidebarSection = async (req, res) => {
  try {
    const { section_id } = req.params;
    const { section_name, section_code, display_order } = req.body;

    if (!section_name?.trim() || !section_code?.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Category name and category code are required'
      });
    }

    const orderVal = parseInt(display_order, 10);
    const result = await pool.query(
      `UPDATE sidebar_sections
       SET section_name = $1,
           section_code = $2,
           display_order = COALESCE($3, display_order)
       WHERE section_id = $4
       RETURNING *`,
      [section_name.trim(), section_code.trim().toUpperCase(), isNaN(orderVal) ? null : orderVal, section_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tab category not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Tab category updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating tab category:', error);
    if (error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Category name or code already exists'
      });
    }
    return res.status(500).json({
      success: false,
      message: 'Failed to update tab category',
      error: error.message
    });
  }
};

// Delete a tab category
export const deleteSidebarSection = async (req, res) => {
  try {
    const { section_id } = req.params;
    const usage = await pool.query(`SELECT COUNT(*)::int AS cnt FROM tab_master WHERE section_id = $1`, [section_id]);
    if (usage.rows[0].cnt > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete category because ${usage.rows[0].cnt} tab(s) belong to it`
      });
    }

    const result = await pool.query(
      `DELETE FROM sidebar_sections WHERE section_id = $1 RETURNING *`,
      [section_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Tab category not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Tab category deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error deleting tab category:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete tab category',
      error: error.message
    });
  }
};
