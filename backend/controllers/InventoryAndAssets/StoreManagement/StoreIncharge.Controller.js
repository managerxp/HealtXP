import pool from '../../../config/database.js';

// 1. Create a new store incharge
export const createStoreIncharge = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      store_id,
      employee_id,
      is_main_incharge = false,
      is_active = true,
      created_by
    } = req.body;

    // Validate required fields
    if (!store_id) {
      return res.status(400).json({
        success: false,
        message: 'Store ID is required'
      });
    }

    if (!employee_id) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate store exists and get hospital_id
    const storeCheck = await client.query(
      'SELECT store_id, hospital_id, store_name FROM store_master WHERE store_id = $1',
      [store_id]
    );

    if (storeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    const hospitalId = storeCheck.rows[0].hospital_id;

    // Validate employee exists and belongs to same hospital
    const employeeCheck = await client.query(
      'SELECT employee_id, first_name, last_name FROM employees WHERE employee_id = $1 AND hospital_id = $2',
      [employee_id, hospitalId]
    );

    if (employeeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Employee not found in this hospital'
      });
    }

    // Check if this employee is already assigned to this store
    const duplicateCheck = await client.query(
      'SELECT incharge_id FROM store_incharge WHERE store_id = $1 AND employee_id = $2',
      [store_id, employee_id]
    );

    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'This employee is already assigned as incharge for this store'
      });
    }

    // If is_main_incharge is true, unset other main incharges for this store
    if (is_main_incharge) {
      await client.query(
        'UPDATE store_incharge SET is_main_incharge = FALSE, updated_at = CURRENT_TIMESTAMP WHERE store_id = $1 AND is_main_incharge = TRUE',
        [store_id]
      );
    }

    // Insert store incharge
    const query = `
      INSERT INTO store_incharge (
        store_id,
        employee_id,
        is_main_incharge,
        is_active,
        created_by,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      store_id,
      employee_id,
      is_main_incharge,
      is_active,
      created_by || null
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Store incharge created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating store incharge:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating store incharge',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all store incharges (with hospital_id in query params)
export const getStoreIncharges = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      store_id,
      employee_id,
      is_main_incharge,
      is_active,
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
    let whereConditions = ['sm.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (store_id) {
      whereConditions.push(`si.store_id = $${paramCounter}`);
      queryParams.push(store_id);
      paramCounter++;
    }

    if (employee_id) {
      whereConditions.push(`si.employee_id = $${paramCounter}`);
      queryParams.push(employee_id);
      paramCounter++;
    }

    if (is_main_incharge !== undefined && is_main_incharge !== '') {
      whereConditions.push(`si.is_main_incharge = $${paramCounter}`);
      queryParams.push(is_main_incharge === 'true' || is_main_incharge === true);
      paramCounter++;
    }

    if (is_active !== undefined && is_active !== '') {
      whereConditions.push(`si.is_active = $${paramCounter}`);
      queryParams.push(is_active === 'true' || is_active === true);
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(sm.store_name ILIKE $${paramCounter} OR 
         sm.store_code ILIKE $${paramCounter} OR 
         CONCAT(e.first_name, ' ', e.last_name) ILIKE $${paramCounter} OR
         c.email_id ILIKE $${paramCounter} OR
         c.phone_number ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM store_incharge si
      INNER JOIN store_master sm ON si.store_id = sm.store_id
      INNER JOIN employees e ON si.employee_id = e.employee_id
      LEFT JOIN communication c ON e.contact_id = c.contact_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'incharge_id'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        si.incharge_id,
        si.store_id,
        si.employee_id,
        si.is_main_incharge,
        si.is_active,
        si.created_by,
        si.created_at,
        si.updated_by,
        si.updated_at,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        sm.hospital_id,
        h.hospital_name,
        h.hospital_code,
        CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
        e.first_name,
        e.last_name,
        c.email_id AS email,
        c.phone_number,
        e.designation,
        e.specialization,
        e.department
      FROM store_incharge si
      INNER JOIN store_master sm ON si.store_id = sm.store_id
      INNER JOIN hospital_info h ON sm.hospital_id = h.hospital_id
      INNER JOIN employees e ON si.employee_id = e.employee_id
      LEFT JOIN communication c ON e.contact_id = c.contact_id
      ${whereClause}
      ORDER BY si.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Store incharges retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching store incharges:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching store incharges',
      error: error.message
    });
  }
};

// 3. Edit a store incharge
export const updateStoreIncharge = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      store_id,
      employee_id,
      is_main_incharge,
      is_active,
      updated_by
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Incharge ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if incharge exists
    const inchargeCheck = await client.query(
      'SELECT incharge_id, store_id, employee_id, is_main_incharge FROM store_incharge WHERE incharge_id = $1',
      [id]
    );

    if (inchargeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Store incharge not found'
      });
    }

    const existingIncharge = inchargeCheck.rows[0];

    // Get hospital_id from store
    const storeCheck = await client.query(
      'SELECT hospital_id FROM store_master WHERE store_id = $1',
      [store_id || existingIncharge.store_id]
    );

    const hospitalId = storeCheck.rows[0]?.hospital_id;

    // Validate new store if store_id is being changed
    if (store_id && store_id !== existingIncharge.store_id) {
      const newStoreCheck = await client.query(
        'SELECT store_id FROM store_master WHERE store_id = $1',
        [store_id]
      );

      if (newStoreCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Store not found'
        });
      }
    }

    // Validate new employee if employee_id is being changed
    if (employee_id && employee_id !== existingIncharge.employee_id) {
      const newEmployeeCheck = await client.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1 AND hospital_id = $2',
        [employee_id, hospitalId]
      );

      if (newEmployeeCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Employee not found in this hospital'
        });
      }

      // Check for duplicate assignment
      const duplicateCheck = await client.query(
        'SELECT incharge_id FROM store_incharge WHERE store_id = $1 AND employee_id = $2 AND incharge_id != $3',
        [store_id || existingIncharge.store_id, employee_id, id]
      );

      if (duplicateCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'This employee is already assigned as incharge for this store'
        });
      }
    }

    // If is_main_incharge is being set to true, unset other main incharges for this store
    if (is_main_incharge === true) {
      const targetStoreId = store_id || existingIncharge.store_id;
      await client.query(
        'UPDATE store_incharge SET is_main_incharge = FALSE, updated_at = CURRENT_TIMESTAMP WHERE store_id = $1 AND is_main_incharge = TRUE AND incharge_id != $2',
        [targetStoreId, id]
      );
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (store_id !== undefined) {
      updates.push(`store_id = $${paramCounter}`);
      values.push(store_id);
      paramCounter++;
    }

    if (employee_id !== undefined) {
      updates.push(`employee_id = $${paramCounter}`);
      values.push(employee_id);
      paramCounter++;
    }

    if (is_main_incharge !== undefined) {
      updates.push(`is_main_incharge = $${paramCounter}`);
      values.push(is_main_incharge);
      paramCounter++;
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCounter}`);
      values.push(is_active);
      paramCounter++;
    }

    if (updated_by !== undefined) {
      updates.push(`updated_by = $${paramCounter}`);
      values.push(updated_by);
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
      UPDATE store_incharge 
      SET ${updates.join(', ')}
      WHERE incharge_id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Store incharge updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating store incharge:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating store incharge',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete a store incharge
export const deleteStoreIncharge = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Incharge ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if incharge exists
    const inchargeCheck = await client.query(
      `SELECT si.incharge_id, si.is_main_incharge, 
              CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
              sm.store_name
       FROM store_incharge si
       INNER JOIN employees e ON si.employee_id = e.employee_id
       INNER JOIN store_master sm ON si.store_id = sm.store_id
       WHERE si.incharge_id = $1`,
      [id]
    );

    if (inchargeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Store incharge not found'
      });
    }

    const incharge = inchargeCheck.rows[0];

    // Delete incharge
    await client.query(
      'DELETE FROM store_incharge WHERE incharge_id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Store incharge "${incharge.employee_name}" removed from "${incharge.store_name}" successfully`,
      data: {
        incharge_id: parseInt(id),
        employee_name: incharge.employee_name,
        store_name: incharge.store_name,
        was_main_incharge: incharge.is_main_incharge
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting store incharge:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete store incharge because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting store incharge',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};