import pool from "../../config/database.js";

// Create new tab access record
export const createTabAccess = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const { tab_id, emp_id, tab_code, started_at, ended_at, is_active = true } = req.body;
    const hospId = (hospital_id && hospital_id !== 'undefined' && hospital_id !== 'null') 
      ? parseInt(hospital_id) 
      : (req.body.hospital_id ? parseInt(req.body.hospital_id) : 1);

    // Validation
    if (!tab_id || !emp_id) {
      return res.status(400).json({
        success: false,
        message: "tab_id and emp_id are required"
      });
    }

    // Check if tab exists
    const tabCheck = await pool.query(
      "SELECT tab_id, tab_code FROM tab_master WHERE tab_id = $1",
      [tab_id]
    );
    
    if (tabCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid tab_id. Tab does not exist."
      });
    }

    // Check if employee exists
    const empCheck = await pool.query(
      "SELECT employee_id FROM employees WHERE employee_id = $1",
      [emp_id]
    );

    if (empCheck.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid emp_id. Employee does not exist."
      });
    }

    const resolvedTabCode = tab_code || tabCheck.rows[0].tab_code;

    // Check if record already exists for this employee and tab
    const existing = await pool.query(
      "SELECT access_id FROM tab_access WHERE emp_id = $1 AND tab_id = $2",
      [emp_id, tab_id]
    );

    let result;
    if (existing.rows.length > 0) {
      result = await pool.query(
        `UPDATE tab_access 
         SET is_active = $1, tab_code = $2, ended_at = $3, started_at = COALESCE($4, started_at)
         WHERE access_id = $5 
         RETURNING *`,
        [is_active, resolvedTabCode, ended_at || null, started_at || null, existing.rows[0].access_id]
      );
    } else {
      const query = `
        INSERT INTO tab_access (tab_id, emp_id, tab_code, started_at, ended_at, is_active, hospital_id)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
        RETURNING *
      `;
      
      const values = [
        tab_id,
        emp_id,
        resolvedTabCode,
        started_at || new Date(),
        ended_at || null,
        is_active,
        hospId
      ];

      result = await pool.query(query, values);
    }

    res.status(201).json({
      success: true,
      message: "Tab access record saved successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error creating tab access:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Edit existing tab access record
export const editTabAccess = async (req, res) => {
  try {
    const rawId = req.params.id || req.params.access_id;
    const accessId = parseInt(rawId, 10);
    const { tab_id, emp_id, tab_code, started_at, ended_at, is_active } = req.body;

    if (!rawId || isNaN(accessId)) {
      return res.status(400).json({
        success: false,
        message: "Valid access_id is required"
      });
    }

    // Check if record exists
    const existingRecord = await pool.query(
      "SELECT * FROM tab_access WHERE access_id = $1",
      [accessId]
    );

    if (existingRecord.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Tab access record not found"
      });
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (tab_id !== undefined) {
      // Validate tab exists
      const tabCheck = await pool.query(
        "SELECT tab_id FROM tab_master WHERE tab_id = $1",
        [tab_id]
      );
      
      if (tabCheck.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid tab_id. Tab does not exist."
        });
      }
      
      updates.push(`tab_id = $${paramCount}`);
      values.push(tab_id);
      paramCount++;
    }

    if (emp_id !== undefined) {
      // Validate employee exists
      const empCheck = await pool.query(
        "SELECT employee_id FROM employees WHERE employee_id = $1",
        [emp_id]
      );

      if (empCheck.rows.length === 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid emp_id. Employee does not exist."
        });
      }

      updates.push(`emp_id = $${paramCount}`);
      values.push(emp_id);
      paramCount++;
    }

    if (tab_code !== undefined) {
      updates.push(`tab_code = $${paramCount}`);
      values.push(tab_code);
      paramCount++;
    }

    if (started_at !== undefined) {
      updates.push(`started_at = $${paramCount}`);
      values.push(started_at);
      paramCount++;
    }

    if (ended_at !== undefined) {
      updates.push(`ended_at = $${paramCount}`);
      values.push(ended_at);
      paramCount++;
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCount}`);
      values.push(is_active);
      paramCount++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No fields to update"
      });
    }

    values.push(accessId);
    const query = `
      UPDATE tab_access 
      SET ${updates.join(', ')}
      WHERE access_id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    res.status(200).json({
      success: true,
      message: "Tab access record updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error updating tab access:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Display tab access records with employee and tab details
export const displayTabAccess = async (req, res) => {
  try {
    const { 
      access_id, 
      tab_id, 
      emp_id, 
      tab_code,
      is_active,
      page = 1, 
      limit = 10,
      hospital_id 
    } = req.query;

    // Build WHERE conditions
    const conditions = [];
    const values = [];
    let paramCount = 1;

    if (access_id) {
      conditions.push(`ta.access_id = $${paramCount}`);
      values.push(access_id);
      paramCount++;
    }

    if (tab_id) {
      conditions.push(`ta.tab_id = $${paramCount}`);
      values.push(tab_id);
      paramCount++;
    }

    if (emp_id) {
      conditions.push(`ta.emp_id = $${paramCount}`);
      values.push(emp_id);
      paramCount++;
    }

    if (tab_code) {
      conditions.push(`ta.tab_code = $${paramCount}`);
      values.push(tab_code);
      paramCount++;
    }

    if (is_active !== undefined) {
      conditions.push(`ta.is_active = $${paramCount}`);
      values.push(is_active === 'true');
      paramCount++;
    }

    if (hospital_id) {
      conditions.push(`ta.hospital_id = $${paramCount}`);
      values.push(hospital_id);
      paramCount++;
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    // Calculate offset for pagination
    const offset = (page - 1) * limit;

    // Main query with joins
    const query = `
      SELECT 
        ta.access_id,
        ta.tab_id,
        ta.emp_id,
        ta.tab_code,
        ta.started_at,
        ta.ended_at,
        ta.is_active,
        tm.tab_name,
        tm.tab_code,
        tm.tab_routes,
        ss.section_name,
        ss.section_code,
        CONCAT(e.first_name, ' ', e.last_name) as employee_name,
        e.role as employee_role,
        e.designation as employee_designation,
        e.department as employee_department,
        c.email_id as employee_email,
        e.employee_id as employee_code
      FROM tab_access ta
      LEFT JOIN tab_master tm ON ta.tab_id = tm.tab_id
      LEFT JOIN sidebar_sections ss ON tm.section_id = ss.section_id
      LEFT JOIN employees e ON ta.emp_id = e.employee_id
      LEFT JOIN communication c ON e.contact_id = c.contact_id
      ${whereClause}
      ORDER BY ta.started_at DESC
      LIMIT $${paramCount} OFFSET $${paramCount + 1}
    `;

    values.push(limit, offset);

    // Count query for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM tab_access ta
      LEFT JOIN tab_master tm ON ta.tab_id = tm.tab_id
      LEFT JOIN employees e ON ta.emp_id = e.employee_id
      LEFT JOIN communication c ON e.contact_id = c.contact_id
      ${whereClause}
    `;

    const countValues = values.slice(0, values.length - 2); // Remove limit and offset

    const [result, countResult] = await Promise.all([
      pool.query(query, values),
      pool.query(countQuery, countValues)
    ]);

    const totalRecords = parseInt(countResult.rows[0].total);
    const totalPages = Math.ceil(totalRecords / limit);

    res.status(200).json({
      success: true,
      message: "Tab access records retrieved successfully",
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalRecords,
        limit: parseInt(limit),
        hasNextPage: page < totalPages,
        hasPrevPage: page > 1
      }
    });

  } catch (error) {
    console.error("Error fetching tab access records:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// Get tab access by employee id (with full RBAC resolution: Admin -> All, Role defaults + Individual overrides)
export const getTabAccessByEmployeeId = async (req, res) => {
  try {
    const { id } = req.params;
    
    if (!id || id.trim() === '') {
      return res.status(400).json({
        success: false,
        message: "Employee ID is required and cannot be empty"
      });
    }
    
    const employeeId = parseInt(id);
    
    if (isNaN(employeeId) || employeeId <= 0 || !Number.isInteger(employeeId)) {
      return res.status(400).json({
        success: false,
        message: "Employee ID must be a positive integer",
        provided_value: id
      });
    }
    
    // Check if employee exists and fetch role/hospital/admin flags
    const employeeCheck = await pool.query(
      `SELECT employee_id, first_name, last_name, role, hospital_id, is_admin 
       FROM employees 
       WHERE employee_id = $1`,
      [employeeId]
    );
    
    if (employeeCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Employee with ID ${employeeId} not found`
      });
    }

    const emp = employeeCheck.rows[0];
    const hospId = emp.hospital_id || 1;
    const roleList = String(emp.role || '')
      .split(',')
      .map(r => r.trim().toLowerCase())
      .filter(Boolean);
    const isEmpAdmin = emp.is_admin === true || roleList.includes('admin');

    let rows = [];

    if (isEmpAdmin) {
      // Admin role gets full access to all active tabs
      const adminTabs = await pool.query(
        `SELECT
           tm.tab_id as access_id,
           tm.tab_id,
           $1 as emp_id,
           tm.tab_code,
           tm.created_at as started_at,
           NULL::timestamp as ended_at,
           TRUE as is_active,
           tm.tab_name,
           tm.tab_code as master_tab_code,
           tm.tab_routes,
           ss.section_id,
           ss.section_name,
           ss.section_code,
           'admin' as source
         FROM tab_master tm
         LEFT JOIN sidebar_sections ss ON tm.section_id = ss.section_id
         WHERE tm.is_active = TRUE
         ORDER BY COALESCE(ss.display_order, 999), tm.tab_id ASC`,
        [employeeId]
      );
      rows = adminTabs.rows;
    } else {
      // RBAC resolution: Direct individual assignments override/augment role-level assignments
      const rbacQuery = `
        WITH direct_active AS (
          SELECT
            ta.access_id,
            ta.tab_id,
            ta.emp_id,
            ta.tab_code,
            ta.started_at,
            ta.ended_at,
            ta.is_active,
            tm.tab_name,
            tm.tab_code as master_tab_code,
            tm.tab_routes,
            ss.section_id,
            ss.section_name,
            ss.section_code,
            'individual' as source
          FROM tab_access ta
          JOIN tab_master tm ON ta.tab_id = tm.tab_id
          LEFT JOIN sidebar_sections ss ON tm.section_id = ss.section_id
          WHERE ta.emp_id = $1 AND ta.is_active = TRUE AND tm.is_active = TRUE
        ),
        direct_all AS (
          SELECT tab_code FROM tab_access WHERE emp_id = $1
        ),
        role_access AS (
          SELECT
            rta.role_access_id as access_id,
            rta.tab_id,
            $1 as emp_id,
            rta.tab_code,
            rta.created_at as started_at,
            NULL::timestamp as ended_at,
            rta.is_active,
            tm.tab_name,
            tm.tab_code as master_tab_code,
            tm.tab_routes,
            ss.section_id,
            ss.section_name,
            ss.section_code,
            'role' as source
          FROM role_tab_access rta
          JOIN tab_master tm ON rta.tab_id = tm.tab_id
          LEFT JOIN sidebar_sections ss ON tm.section_id = ss.section_id
          WHERE LOWER(rta.role_name) = ANY($2::text[])
            AND (rta.hospital_id = $3 OR rta.hospital_id = 1 OR rta.hospital_id = (SELECT COALESCE(MIN(hospital_id), 1) FROM tab_master))
            AND rta.is_active = TRUE
            AND tm.is_active = TRUE
        ),
        combined AS (
          SELECT * FROM direct_active
          UNION ALL
          SELECT * FROM role_access
          WHERE tab_code NOT IN (SELECT tab_code FROM direct_all)
        )
        SELECT DISTINCT ON (tab_id) * FROM combined
        ORDER BY tab_id ASC;
      `;

      const result = await pool.query(rbacQuery, [employeeId, roleList, hospId]);
      rows = result.rows;
    }
    
    // Format dates for client consumption
    const formattedData = rows.map(row => ({
      ...row,
      started_at: row.started_at ? (row.started_at instanceof Date ? row.started_at.toISOString() : row.started_at) : null,
      ended_at: row.ended_at ? (row.ended_at instanceof Date ? row.ended_at.toISOString() : row.ended_at) : null,
      duration: row.ended_at ? 'Ended' : 'Active'
    }));
    
    const response = {
      success: true,
      message: formattedData.length > 0 
        ? "Tab access records retrieved successfully" 
        : "No tab access records found for this employee",
      metadata: {
        total_records: formattedData.length,
        active_records: formattedData.filter(row => row.is_active).length,
        employee_id: employeeId,
        role: emp.role,
        is_admin: isEmpAdmin,
        timestamp: new Date().toISOString()
      },
      employee: {
        ...emp,
        full_name: `${emp.first_name || ''} ${emp.last_name || ''}`.trim()
      },
      data: formattedData
    };
    
    res.status(200).json(response);
    
  } catch (error) {
    console.error("Error in getTabAccessByEmployeeId:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error occurred",
      error: error.message
    });
  }
};

// ── Role-Based Tab Access Controller Functions ──────────────────────────────

// Get all tabs assigned to a specific role
export const getTabAccessByRole = async (req, res) => {
  try {
    const { role } = req.params;
    const { hospital_id } = req.query;
    const hospId = (hospital_id && hospital_id !== 'undefined' && hospital_id !== 'null') ? parseInt(hospital_id) : 1;

    const result = await pool.query(`
      SELECT 
        rta.role_access_id,
        rta.hospital_id,
        rta.role_name,
        rta.tab_id,
        rta.tab_code,
        rta.is_active,
        tm.tab_name,
        tm.tab_routes,
        ss.section_name
      FROM role_tab_access rta
      JOIN tab_master tm ON rta.tab_id = tm.tab_id
      LEFT JOIN sidebar_sections ss ON tm.section_id = ss.section_id
      WHERE LOWER(rta.role_name) = LOWER($1)
        AND (rta.hospital_id = $2 OR rta.hospital_id = 1)
        AND rta.is_active = TRUE
      ORDER BY tm.tab_id ASC
    `, [role, hospId]);

    res.status(200).json({
      success: true,
      role,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error in getTabAccessByRole:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Assign tabs to a role in bulk
export const assignRoleTabAccess = async (req, res) => {
  try {
    const { role_name, tab_ids, hospital_id = 1 } = req.body;
    if (!role_name || !Array.isArray(tab_ids)) {
      return res.status(400).json({
        success: false,
        message: 'role_name and tab_ids array are required'
      });
    }

    const hospId = parseInt(hospital_id) || 1;

    // Fetch tab_codes for these tab_ids
    const tabRes = await pool.query(
      `SELECT tab_id, tab_code FROM tab_master WHERE tab_id = ANY($1::int[])`,
      [tab_ids]
    );

    for (const t of tabRes.rows) {
      await pool.query(`
        INSERT INTO role_tab_access (hospital_id, role_name, tab_id, tab_code, is_active)
        VALUES ($1, $2, $3, $4, TRUE)
        ON CONFLICT (hospital_id, role_name, tab_code) DO UPDATE
        SET is_active = TRUE, tab_id = EXCLUDED.tab_id
      `, [hospId, role_name, t.tab_id, t.tab_code]);
    }

    res.status(200).json({
      success: true,
      message: `Assigned ${tabRes.rows.length} tabs to role ${role_name}`
    });
  } catch (error) {
    console.error('Error in assignRoleTabAccess:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Remove tab assignment from a role
export const removeRoleTabAccess = async (req, res) => {
  try {
    const { role, tab_id } = req.params;
    const { hospital_id = 1 } = req.query;

    const removed = await pool.query(`
      DELETE FROM role_tab_access 
      WHERE LOWER(role_name) = LOWER($1) AND tab_id = $2 AND (hospital_id = $3 OR hospital_id = 1)
    `, [role, parseInt(tab_id), parseInt(hospital_id)]);
    if (!removed.rowCount) return res.status(404).json({ success: false, message: "Tab access not found for this role" });

    res.status(200).json({
      success: true,
      message: `Removed tab ${tab_id} from role ${role}`
    });
  } catch (error) {
    console.error('Error in removeRoleTabAccess:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Overview of all roles and their assigned tabs
export const getAllRoleTabOverview = async (req, res) => {
  try {
    const { hospital_id = 1 } = req.query;
    const hospId = parseInt(hospital_id) || 1;

    const result = await pool.query(`
      SELECT 
        rta.role_name,
        COUNT(rta.tab_id) as assigned_tab_count,
        ARRAY_AGG(rta.tab_code ORDER BY rta.tab_code) as tab_codes
      FROM role_tab_access rta
      WHERE (rta.hospital_id = $1 OR rta.hospital_id = 1) AND rta.is_active = TRUE
      GROUP BY rta.role_name
      ORDER BY rta.role_name ASC
    `, [hospId]);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error in getAllRoleTabOverview:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Get single tab access record by ID
export const getTabAccessById = async (req, res) => {
  try {
    const { id } = req.params;
    const accessId = parseInt(id, 10);
    if (isNaN(accessId)) {
      return res.status(400).json({ success: false, message: "Invalid access ID" });
    }

    const query = `
      SELECT 
        ta.access_id,
        ta.tab_id,
        ta.emp_id,
        ta.tab_code,
        ta.started_at,
        ta.ended_at,
        ta.is_active,
        tm.tab_name,
        tm.tab_code as master_tab_code,
        tm.tab_routes,
        ss.section_name,
        ss.section_code,
        CONCAT(e.first_name, ' ', e.last_name) as employee_name,
        e.role as employee_role,
        e.department as employee_department,
        c.email_id as employee_email,
        e.employee_id as employee_code
      FROM tab_access ta
      LEFT JOIN tab_master tm ON ta.tab_id = tm.tab_id
      LEFT JOIN sidebar_sections ss ON tm.section_id = ss.section_id
      LEFT JOIN employees e ON ta.emp_id = e.employee_id
      LEFT JOIN communication c ON e.contact_id = c.contact_id
      WHERE ta.access_id = $1
    `;
    const result = await pool.query(query, [accessId]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tab access record not found' });
    }
    return res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error('Error in getTabAccessById:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
};

// Delete / Revoke single tab access record
export const deleteTabAccess = async (req, res) => {
  try {
    const { id } = req.params;
    const accessId = parseInt(id, 10);
    if (isNaN(accessId)) {
      return res.status(400).json({ success: false, message: 'Invalid access ID' });
    }
    const result = await pool.query(
      `UPDATE tab_access SET is_active = FALSE, ended_at = CURRENT_TIMESTAMP WHERE access_id = $1 RETURNING *`,
      [accessId]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Tab access record not found' });
    }
    res.status(200).json({
      success: true,
      message: 'Tab access revoked successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error in deleteTabAccess:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Remove single tab from employee (with role override protection)
export const removeEmployeeTabAccess = async (req, res) => {
  try {
    const { id, tab_id } = req.params;
    const empId = parseInt(id, 10);
    const tabId = parseInt(tab_id, 10);

    const tabRes = await pool.query(`SELECT tab_code FROM tab_master WHERE tab_id = $1`, [tabId]);
    const tabCode = tabRes.rows[0]?.tab_code || '';

    const existing = await pool.query(
      `SELECT access_id FROM tab_access WHERE emp_id = $1 AND tab_id = $2`,
      [empId, tabId]
    );

    if (existing.rows.length > 0) {
      await pool.query(
        `UPDATE tab_access SET is_active = FALSE, ended_at = CURRENT_TIMESTAMP WHERE access_id = $1`,
        [existing.rows[0].access_id]
      );
    } else {
      // Role override: insert explicit disabled record so role inheritance is suppressed
      await pool.query(
        `INSERT INTO tab_access (tab_id, emp_id, tab_code, is_active, hospital_id, ended_at)
         VALUES ($1, $2, $3, FALSE, 1, CURRENT_TIMESTAMP)`,
        [tabId, empId, tabCode]
      );
    }

    res.status(200).json({ success: true, message: 'Tab access removed successfully for employee' });
  } catch (error) {
    console.error('Error in removeEmployeeTabAccess:', error);
    res.status(500).json({ success: false, message: error.message });
  }
};

// Full synchronization for an employee: adds new tabs and removes revoked tabs
export const syncEmployeeTabAccess = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    const { tab_ids } = req.body;
    const empId = parseInt(id, 10);

    if (!Array.isArray(tab_ids)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'tab_ids must be an array of numbers' });
    }

    const desiredTabIds = tab_ids.map(Number).filter(n => !isNaN(n));

    // Employee check
    const empRes = await client.query(`SELECT role, hospital_id FROM employees WHERE employee_id = $1`, [empId]);
    if (empRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ success: false, message: 'Employee not found' });
    }
    const hospId = empRes.rows[0].hospital_id || 1;
    const roleList = String(empRes.rows[0].role || '')
      .split(',')
      .map(r => r.trim().toLowerCase())
      .filter(Boolean);

    // Master tabs map
    const masterRes = await client.query(`SELECT tab_id, tab_code FROM tab_master WHERE is_active = TRUE`);
    const masterMap = {};
    masterRes.rows.forEach(r => { masterMap[r.tab_id] = r.tab_code; });

    // Active role tabs for this employee's role(s)
    const roleTabsRes = await client.query(
      `SELECT tab_id, tab_code FROM role_tab_access WHERE LOWER(role_name) = ANY($1::text[]) AND (hospital_id = $2 OR hospital_id = 1 OR hospital_id = (SELECT COALESCE(MIN(hospital_id), 1) FROM tab_master)) AND is_active = TRUE`,
      [roleList, hospId]
    );
    const roleTabMap = {};
    roleTabsRes.rows.forEach(r => { roleTabMap[r.tab_id] = r.tab_code; });

    // A. For all desired tab IDs -> activate or insert in tab_access
    for (const tId of desiredTabIds) {
      const code = masterMap[tId] || '';
      const check = await client.query(
        `SELECT access_id FROM tab_access WHERE emp_id = $1 AND tab_id = $2`,
        [empId, tId]
      );
      if (check.rows.length > 0) {
        await client.query(
          `UPDATE tab_access SET is_active = TRUE, ended_at = NULL, tab_code = $1 WHERE access_id = $2`,
          [code, check.rows[0].access_id]
        );
      } else {
        await client.query(
          `INSERT INTO tab_access (tab_id, emp_id, tab_code, is_active, hospital_id, started_at)
           VALUES ($1, $2, $3, TRUE, $4, CURRENT_TIMESTAMP)`,
          [tId, empId, code, hospId]
        );
      }
    }

    // B. For any tab in tab_access that is NOT in desiredTabIds -> deactivate
    if (desiredTabIds.length > 0) {
      await client.query(
        `UPDATE tab_access 
         SET is_active = FALSE, ended_at = CURRENT_TIMESTAMP 
         WHERE emp_id = $1 AND tab_id != ALL($2::int[])`,
        [empId, desiredTabIds]
      );
    } else {
      await client.query(
        `UPDATE tab_access 
         SET is_active = FALSE, ended_at = CURRENT_TIMESTAMP 
         WHERE emp_id = $1`,
        [empId]
      );
    }

    // C. For any role tab that is NOT in desiredTabIds -> explicit override is_active = FALSE
    for (const [rTabIdStr, rCode] of Object.entries(roleTabMap)) {
      const rTabId = parseInt(rTabIdStr, 10);
      if (!desiredTabIds.includes(rTabId)) {
        const check = await client.query(
          `SELECT access_id FROM tab_access WHERE emp_id = $1 AND tab_id = $2`,
          [empId, rTabId]
        );
        if (check.rows.length === 0) {
          await client.query(
            `INSERT INTO tab_access (tab_id, emp_id, tab_code, is_active, hospital_id, ended_at)
             VALUES ($1, $2, $3, FALSE, $4, CURRENT_TIMESTAMP)`,
            [rTabId, empId, rCode, hospId]
          );
        } else {
          await client.query(
            `UPDATE tab_access SET is_active = FALSE, ended_at = CURRENT_TIMESTAMP WHERE access_id = $1`,
            [check.rows[0].access_id]
          );
        }
      }
    }

    await client.query('COMMIT');
    res.status(200).json({
      success: true,
      message: `Employee tab access synchronized successfully (${desiredTabIds.length} tabs assigned)`
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in syncEmployeeTabAccess:', error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    client.release();
  }
};

// Full synchronization for a role: adds new tabs and removes revoked tabs
export const syncRoleTabAccess = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { role } = req.params;
    const { tab_ids, hospital_id = 1 } = req.body;
    const hospId = parseInt(hospital_id) || 1;

    if (!Array.isArray(tab_ids)) {
      await client.query('ROLLBACK');
      return res.status(400).json({ success: false, message: 'tab_ids must be an array of numbers' });
    }

    const desiredTabIds = tab_ids.map(Number).filter(n => !isNaN(n));

    // Delete or deactivate tabs for this role that are not in desiredTabIds
    if (desiredTabIds.length > 0) {
      await client.query(`
        DELETE FROM role_tab_access 
        WHERE LOWER(role_name) = LOWER($1) 
          AND tab_id != ALL($2::int[])
          AND (hospital_id = $3 OR hospital_id = 1)
      `, [role, desiredTabIds, hospId]);
    } else {
      await client.query(`
        DELETE FROM role_tab_access 
        WHERE LOWER(role_name) = LOWER($1) 
          AND (hospital_id = $2 OR hospital_id = 1)
      `, [role, hospId]);
    }

    // Upsert desired tabs
    if (desiredTabIds.length > 0) {
      const tabRes = await client.query(
        `SELECT tab_id, tab_code FROM tab_master WHERE tab_id = ANY($1::int[])`,
        [desiredTabIds]
      );
      for (const t of tabRes.rows) {
        await client.query(`
          INSERT INTO role_tab_access (hospital_id, role_name, tab_id, tab_code, is_active)
          VALUES ($1, $2, $3, $4, TRUE)
          ON CONFLICT (hospital_id, role_name, tab_code) DO UPDATE
          SET is_active = TRUE, tab_id = EXCLUDED.tab_id
        `, [hospId, role, t.tab_id, t.tab_code]);
      }
    }

    await client.query('COMMIT');
    res.status(200).json({
      success: true,
      message: `Role ${role} tabs synchronized successfully (${desiredTabIds.length} tabs assigned)`
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in syncRoleTabAccess:', error);
    res.status(500).json({ success: false, message: error.message });
  } finally {
    client.release();
  }
};
