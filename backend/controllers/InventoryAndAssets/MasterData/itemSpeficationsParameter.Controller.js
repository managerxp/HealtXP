import pool from '../../../config/database.js';

// 1. Create a new specification parameter
export const createSpecParameter = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      parameter_name,
      parameter_unit,
      description
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!parameter_name) {
      return res.status(400).json({
        success: false,
        message: 'Parameter name is required'
      });
    }

    if (!parameter_unit) {
      return res.status(400).json({
        success: false,
        message: 'Parameter unit is required'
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

    // Check for duplicate parameter_name in same hospital
    const duplicateCheck = await client.query(
      'SELECT id FROM items_specfications_parameter WHERE hospital_id = $1 AND LOWER(parameter_name) = LOWER($2)',
      [hospital_id, parameter_name]
    );

    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Parameter name already exists for this hospital'
      });
    }

    // Insert specification parameter
    const query = `
      INSERT INTO items_specfications_parameter (
        hospital_id,
        parameter_name,
        parameter_unit,
        description,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      hospital_id,
      parameter_name,
      parameter_unit,
      description || null
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Specification parameter created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating specification parameter:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating specification parameter',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all specification parameters (with hospital_id in query params)
export const getSpecParameters = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      search,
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
    let whereConditions = ['p.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (search) {
      whereConditions.push(
        `(p.parameter_name ILIKE $${paramCounter} OR 
         p.parameter_unit ILIKE $${paramCounter} OR 
         p.description ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM items_specfications_parameter p
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'parameter_name', 'parameter_unit'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        p.id,
        p.hospital_id,
        p.parameter_name,
        p.parameter_unit,
        p.description,
        p.created_at,
        p.updated_at,
        h.hospital_name,
        h.hospital_code
      FROM items_specfications_parameter p
      LEFT JOIN hospital_info h ON p.hospital_id = h.hospital_id
      ${whereClause}
      ORDER BY p.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Specification parameters retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching specification parameters:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching specification parameters',
      error: error.message
    });
  }
};

// 3. Edit a specification parameter
export const updateSpecParameter = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      parameter_name,
      parameter_unit,
      description
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Parameter ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if parameter exists
    const paramCheck = await client.query(
      'SELECT id, hospital_id, parameter_name FROM items_specfications_parameter WHERE id = $1',
      [id]
    );

    if (paramCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Specification parameter not found'
      });
    }

    const existingParam = paramCheck.rows[0];

    // Check for duplicate parameter_name if it's being changed
    if (parameter_name && parameter_name.toLowerCase() !== existingParam.parameter_name.toLowerCase()) {
      const duplicateCheck = await client.query(
        'SELECT id FROM items_specfications_parameter WHERE hospital_id = $1 AND LOWER(parameter_name) = LOWER($2) AND id != $3',
        [existingParam.hospital_id, parameter_name, id]
      );

      if (duplicateCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Parameter name already exists for this hospital'
        });
      }
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (parameter_name !== undefined) {
      updates.push(`parameter_name = $${paramCounter}`);
      values.push(parameter_name);
      paramCounter++;
    }

    if (parameter_unit !== undefined) {
      updates.push(`parameter_unit = $${paramCounter}`);
      values.push(parameter_unit);
      paramCounter++;
    }

    if (description !== undefined) {
      updates.push(`description = $${paramCounter}`);
      values.push(description);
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
      UPDATE items_specfications_parameter 
      SET ${updates.join(', ')}
      WHERE id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Specification parameter updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating specification parameter:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating specification parameter',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete a specification parameter
export const deleteSpecParameter = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Parameter ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if parameter exists
    const paramCheck = await client.query(
      'SELECT id, parameter_name, parameter_unit FROM items_specfications_parameter WHERE id = $1',
      [id]
    );

    if (paramCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Specification parameter not found'
      });
    }

    const param = paramCheck.rows[0];

    // Delete parameter
    await client.query(
      'DELETE FROM items_specfications_parameter WHERE id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Specification parameter "${param.parameter_name}" deleted successfully`,
      data: {
        id: parseInt(id),
        parameter_name: param.parameter_name,
        parameter_unit: param.parameter_unit
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting specification parameter:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete specification parameter because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting specification parameter',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};