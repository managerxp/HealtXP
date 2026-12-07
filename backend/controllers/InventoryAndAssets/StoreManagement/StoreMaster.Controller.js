import pool from '../../../config/database.js';

// 1. Create a new store
export const createStore = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      store_name,
      store_code,
      store_type,
      room_id,
      is_active = true,
      created_by
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!store_name) {
      return res.status(400).json({
        success: false,
        message: 'Store name is required'
      });
    }

    if (!store_type) {
      return res.status(400).json({
        success: false,
        message: 'Store type is required'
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

    // Validate room exists if room_id provided
    if (room_id) {
      const roomCheck = await client.query(
        'SELECT room_id FROM rooms WHERE room_id = $1',
        [room_id]
      );

      if (roomCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Room not found'
        });
      }
    }

    // Check if store_name already exists
    const nameCheck = await client.query(
      'SELECT store_id FROM store_master WHERE store_name = $1',
      [store_name]
    );

    if (nameCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Store name already exists'
      });
    }

    // Check if store_code already exists (if provided)
    if (store_code) {
      const codeCheck = await client.query(
        'SELECT store_id FROM store_master WHERE store_code = $1',
        [store_code]
      );

      if (codeCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Store code already exists'
        });
      }
    }

    // Insert store
    const query = `
      INSERT INTO store_master (
        hospital_id,
        store_name,
        store_code,
        store_type,
        room_id,
        is_active,
        created_by,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      hospital_id,
      store_name,
      store_code || null,
      store_type,
      room_id || null,
      is_active,
      created_by || null
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Store created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating store:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating store',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all stores (with hospital_id in query params)
export const getStores = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      search,
      store_type,
      is_active,
      room_id,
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

    if (store_type) {
      whereConditions.push(`sm.store_type = $${paramCounter}`);
      queryParams.push(store_type);
      paramCounter++;
    }

    if (is_active !== undefined && is_active !== '') {
      whereConditions.push(`sm.is_active = $${paramCounter}`);
      queryParams.push(is_active === 'true' || is_active === true);
      paramCounter++;
    }

    if (room_id) {
      whereConditions.push(`sm.room_id = $${paramCounter}`);
      queryParams.push(room_id);
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(sm.store_name ILIKE $${paramCounter} OR 
         sm.store_code ILIKE $${paramCounter} OR 
         sm.store_type ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM store_master sm
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'store_name', 'store_code', 'store_type'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        sm.store_id,
        sm.hospital_id,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        sm.room_id,
        sm.is_active,
        sm.created_at,
        sm.created_by,
        sm.updated_at,
        sm.updated_by,
        h.hospital_name,
        h.hospital_code,
        r.room_name,
        r.room_code,
        r.floor_code,
        r.room_location,
        COALESCE(fl.floor_name, r.floor_code) AS floor,
        b.building_name AS building
      FROM store_master sm
      LEFT JOIN hospital_info h ON sm.hospital_id = h.hospital_id
      LEFT JOIN rooms r ON sm.room_id = r.room_id
      LEFT JOIN floors fl ON r.floor_code = fl.floor_code
      LEFT JOIN buildings b ON fl.building_id = b.building_id
      ${whereClause}
      ORDER BY sm.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Stores retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching stores:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching stores',
      error: error.message
    });
  }
};

// 3. Edit a store
export const updateStore = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      store_name,
      store_code,
      store_type,
      room_id,
      is_active,
      updated_by
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Store ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if store exists
    const storeCheck = await client.query(
      'SELECT store_id, hospital_id, store_name, store_code FROM store_master WHERE store_id = $1',
      [id]
    );

    if (storeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    const existingStore = storeCheck.rows[0];

    // Validate room exists if room_id is being updated
    if (room_id !== undefined && room_id !== null) {
      const roomCheck = await client.query(
        'SELECT room_id FROM rooms WHERE room_id = $1',
        [room_id]
      );

      if (roomCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Room not found'
        });
      }
    }

    // Check if store_name is being changed and already exists
    if (store_name && store_name !== existingStore.store_name) {
      const nameCheck = await client.query(
        'SELECT store_id FROM store_master WHERE store_name = $1 AND store_id != $2',
        [store_name, id]
      );

      if (nameCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Store name already exists'
        });
      }
    }

    // Check if store_code is being changed and already exists
    if (store_code && store_code !== existingStore.store_code) {
      const codeCheck = await client.query(
        'SELECT store_id FROM store_master WHERE store_code = $1 AND store_id != $2',
        [store_code, id]
      );

      if (codeCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Store code already exists'
        });
      }
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (store_name !== undefined) {
      updates.push(`store_name = $${paramCounter}`);
      values.push(store_name);
      paramCounter++;
    }

    if (store_code !== undefined) {
      updates.push(`store_code = $${paramCounter}`);
      values.push(store_code);
      paramCounter++;
    }

    if (store_type !== undefined) {
      updates.push(`store_type = $${paramCounter}`);
      values.push(store_type);
      paramCounter++;
    }

    if (room_id !== undefined) {
      updates.push(`room_id = $${paramCounter}`);
      values.push(room_id);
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
      UPDATE store_master 
      SET ${updates.join(', ')}
      WHERE store_id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Store updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating store:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating store',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete a store
export const deleteStore = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Store ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if store exists
    const storeCheck = await client.query(
      'SELECT store_id, store_name FROM store_master WHERE store_id = $1',
      [id]
    );

    if (storeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Store not found'
      });
    }

    // Delete store
    await client.query(
      'DELETE FROM store_master WHERE store_id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Store "${storeCheck.rows[0].store_name}" deleted successfully`,
      data: {
        store_id: parseInt(id),
        store_name: storeCheck.rows[0].store_name
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting store:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete store because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting store',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};