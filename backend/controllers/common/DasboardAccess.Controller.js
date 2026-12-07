import pool from '../../config/database.js';

// create a new dashboard access entry
export const createDashboardAccess = async (req, res) => {
  try {
    const { 
      hospital_id, 
      role, 
      dashboard_name, 
      valid_until 
    } = req.body;

    // Validate required fields
    if (!hospital_id || !role || !dashboard_name) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id, role, and dashboard_name are required'
      });
    }

    // Validate hospital_id is a number
    const hospitalId = parseInt(hospital_id);
    if (isNaN(hospitalId)) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id must be a valid number'
      });
    }

    // Check if access already exists for this role and dashboard
    const checkQuery = `
      SELECT * FROM dashboard_access 
      WHERE hospital_id = $1 
        AND role = $2 
        AND dashboard_name = $3
    `;
    const checkResult = await pool.query(checkQuery, [hospitalId, role, dashboard_name]);

    if (checkResult.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Dashboard access already exists for this role and dashboard',
        data: checkResult.rows[0]
      });
    }

    // Insert new dashboard access
    const insertQuery = `
      INSERT INTO dashboard_access (
        hospital_id, 
        role, 
        dashboard_name, 
        valid_until,
        created_at
      ) 
      VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const values = [
      hospitalId, 
      role, 
      dashboard_name, 
      valid_until || null
    ];

    const result = await pool.query(insertQuery, values);

    return res.status(201).json({
      success: true,
      message: 'Dashboard access created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error creating dashboard access:', error);
    return res.status(500).json({
      success: false,
      message: 'Error creating dashboard access',
      error: error.message
    });
  }
};

// get dashboard access with optional filters and pagination
export const getDashboardAccess = async (req, res) => {
  try {
    const { 
      hospital_id, 
      role, 
      dashboard_name,
      page = 1,
      limit = 20
    } = req.query;

    // Build where clause
    let whereConditions = [];
    let queryParams = [];
    let paramIndex = 1;

    if (hospital_id) {
      const hospitalId = parseInt(hospital_id);
      if (isNaN(hospitalId)) {
        return res.status(400).json({
          success: false,
          message: 'hospital_id must be a valid number'
        });
      }
      whereConditions.push(`hospital_id = $${paramIndex}`);
      queryParams.push(hospitalId);
      paramIndex++;
    }

    if (role) {
      whereConditions.push(`role = $${paramIndex}`);
      queryParams.push(role);
      paramIndex++;
    }

    if (dashboard_name) {
      whereConditions.push(`dashboard_name ILIKE $${paramIndex}`);
      queryParams.push(`%${dashboard_name}%`);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 
      ? `WHERE ${whereConditions.join(' AND ')}` 
      : '';

    // Get total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total 
      FROM dashboard_access 
      ${whereClause}
    `;
    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0].total);

    // Get paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        access_id,
        hospital_id,
        role,
        dashboard_name,
        created_at,
        valid_until,
        CASE 
          WHEN valid_until IS NULL THEN 'Never expires'
          WHEN valid_until < NOW() THEN 'Expired'
          ELSE 'Valid'
        END AS status
      FROM dashboard_access 
      ${whereClause}
      ORDER BY created_at DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    // Format response
    const formattedData = result.rows.map(row => ({
      ...row,
      is_valid: row.status === 'Valid' || row.status === 'Never expires',
      is_expired: row.status === 'Expired',
      valid_until_formatted: row.valid_until 
        ? new Date(row.valid_until).toISOString().split('T')[0]
        : null,
      days_until_expiry: row.valid_until && row.status === 'Valid'
        ? Math.ceil((new Date(row.valid_until) - new Date()) / (1000 * 60 * 60 * 24))
        : null
    }));

    // Get summary statistics
    const summaryQuery = `
      SELECT 
        COUNT(*) AS total_access,
        COUNT(DISTINCT role) AS unique_roles,
        COUNT(DISTINCT dashboard_name) AS unique_dashboards,
        COUNT(CASE WHEN valid_until IS NULL THEN 1 END) AS never_expires,
        COUNT(CASE WHEN valid_until < NOW() THEN 1 END) AS expired
      FROM dashboard_access 
      ${whereClause}
    `;
    const summaryResult = await pool.query(summaryQuery, 
      queryParams.slice(0, queryParams.length - 2)
    );

    return res.status(200).json({
      success: true,
      message: 'Dashboard access retrieved successfully',
      data: formattedData,
      summary: summaryResult.rows[0],
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total: total,
        total_pages: Math.ceil(total / parseInt(limit))
      }
    });

  } catch (error) {
    console.error('Error fetching dashboard access:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching dashboard access',
      error: error.message
    });
  }
};

// check if a role has access to a specific dashboard
export const checkDashboardAccess = async (req, res) => {
  try {
    const { hospital_id, role, dashboard_name } = req.query;

    if (!hospital_id || !role || !dashboard_name) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id, role, and dashboard_name are required'
      });
    }

    const hospitalId = parseInt(hospital_id);
    if (isNaN(hospitalId)) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id must be a valid number'
      });
    }

    const query = `
      SELECT * FROM dashboard_access 
      WHERE hospital_id = $1 
        AND role = $2 
        AND dashboard_name = $3
        AND (valid_until IS NULL OR valid_until > NOW())
    `;

    const result = await pool.query(query, [hospitalId, role, dashboard_name]);

    const hasAccess = result.rows.length > 0;

    return res.status(200).json({
      success: true,
      hasAccess: hasAccess,
      data: hasAccess ? result.rows[0] : null,
      message: hasAccess 
        ? 'Access granted' 
        : 'No access or access expired'
    });

  } catch (error) {
    console.error('Error checking dashboard access:', error);
    return res.status(500).json({
      success: false,
      message: 'Error checking dashboard access',
      error: error.message
    });
  }
};

// delete a dashboard access entry by ID
export const deleteDashboardAccess = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Access ID is required'
      });
    }

    const accessId = parseInt(id);
    if (isNaN(accessId)) {
      return res.status(400).json({
        success: false,
        message: 'Access ID must be a valid number'
      });
    }

    const query = `
      DELETE FROM dashboard_access 
      WHERE access_id = $1 
      RETURNING *
    `;

    const result = await pool.query(query, [accessId]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Dashboard access not found'
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Dashboard access deleted successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error deleting dashboard access:', error);
    return res.status(500).json({
      success: false,
      message: 'Error deleting dashboard access',
      error: error.message
    });
  }
};