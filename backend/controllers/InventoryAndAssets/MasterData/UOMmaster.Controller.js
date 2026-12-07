import pool from '../../../config/database.js';

// 1. Create a new UOM
export const createUOM = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      uom_name,
      unit,
      description,
      is_active = true
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!uom_name) {
      return res.status(400).json({
        success: false,
        message: 'UOM name is required'
      });
    }

    if (!unit) {
      return res.status(400).json({
        success: false,
        message: 'Unit is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate hospital exists
    const hospitalCheck = await client.query(
      'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );

    if (hospitalCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Hospital not found'
      });
    }

    // Check for duplicate UOM name in same hospital
    const duplicateCheck = await client.query(
      'SELECT uom_id FROM UOM_master WHERE hospital_id = $1 AND LOWER(uom_name) = LOWER($2)',
      [hospital_id, uom_name]
    );

    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'UOM name already exists for this hospital'
      });
    }

    // Insert UOM
    const query = `
      INSERT INTO UOM_master (
        hospital_id,
        uom_name,
        unit,
        description,
        is_active,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      hospital_id,
      uom_name,
      unit,
      description || null,
      is_active
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'UOM created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating UOM:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating UOM',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all UOMs (with hospital_id in query params)
export const getUOMs = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      search,
      is_active,
      sortBy = 'created_at',
      sortOrder = 'DESC'
    } = req.query;

    // Validate hospital_id (required in query params)
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required in query params'
      });
    }

    // Build WHERE conditions
    let whereConditions = ['u.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (is_active !== undefined && is_active !== '') {
      whereConditions.push(`u.is_active = $${paramCounter}`);
      queryParams.push(is_active === 'true' || is_active === true);
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(u.uom_name ILIKE $${paramCounter} OR 
         u.unit ILIKE $${paramCounter} OR 
         u.description ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM UOM_master u
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'uom_name', 'unit'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        u.uom_id,
        u.hospital_id,
        u.uom_name,
        u.unit,
        u.description,
        u.is_active,
        u.created_at,
        u.updated_at,
        h.hospital_name,
        h.hospital_code
      FROM UOM_master u
      LEFT JOIN hospital_info h ON u.hospital_id = h.hospital_id
      ${whereClause}
      ORDER BY u.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'UOMs retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching UOMs:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching UOMs',
      error: error.message
    });
  }
};

// 3. Edit a UOM
export const updateUOM = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      uom_name,
      unit,
      description,
      is_active
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'UOM ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if UOM exists
    const uomCheck = await client.query(
      'SELECT uom_id, hospital_id, uom_name FROM UOM_master WHERE uom_id = $1',
      [id]
    );

    if (uomCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'UOM not found'
      });
    }

    const existingUOM = uomCheck.rows[0];

    // Check for duplicate UOM name if uom_name is being changed
    if (uom_name && uom_name.toLowerCase() !== existingUOM.uom_name.toLowerCase()) {
      const duplicateCheck = await client.query(
        'SELECT uom_id FROM UOM_master WHERE hospital_id = $1 AND LOWER(uom_name) = LOWER($2) AND uom_id != $3',
        [existingUOM.hospital_id, uom_name, id]
      );

      if (duplicateCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'UOM name already exists for this hospital'
        });
      }
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (uom_name !== undefined) {
      updates.push(`uom_name = $${paramCounter}`);
      values.push(uom_name);
      paramCounter++;
    }

    if (unit !== undefined) {
      updates.push(`unit = $${paramCounter}`);
      values.push(unit);
      paramCounter++;
    }

    if (description !== undefined) {
      updates.push(`description = $${paramCounter}`);
      values.push(description);
      paramCounter++;
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCounter}`);
      values.push(is_active);
      paramCounter++;
    }

    if (updates.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    updates.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const query = `
      UPDATE UOM_master 
      SET ${updates.join(', ')}
      WHERE uom_id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'UOM updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating UOM:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating UOM',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete a UOM
export const deleteUOM = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'UOM ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if UOM exists
    const uomCheck = await client.query(
      'SELECT uom_id, uom_name, unit FROM UOM_master WHERE uom_id = $1',
      [id]
    );

    if (uomCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'UOM not found'
      });
    }

    const uom = uomCheck.rows[0];

    // Delete UOM
    await client.query(
      'DELETE FROM UOM_master WHERE uom_id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `UOM "${uom.uom_name}" deleted successfully`,
      data: {
        uom_id: parseInt(id),
        uom_name: uom.uom_name,
        unit: uom.unit
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting UOM:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete UOM because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting UOM',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};