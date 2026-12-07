import pool from '../../../config/database.js';

// 1. Create a new item
export const createItem = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      item_code,
      item_name,
      category_id,
      subcategory_id,
      uom_id,
      hsn_code,
      description,
      is_asset = false,
      is_issueable = false
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!item_code) {
      return res.status(400).json({
        success: false,
        message: 'Item code is required'
      });
    }

    if (!item_name) {
      return res.status(400).json({
        success: false,
        message: 'Item name is required'
      });
    }

    if (!category_id) {
      return res.status(400).json({
        success: false,
        message: 'Category ID is required'
      });
    }

    if (!uom_id) {
      return res.status(400).json({
        success: false,
        message: 'UOM ID is required'
      });
    }

    if (!hsn_code) {
      return res.status(400).json({
        success: false,
        message: 'HSN code is required'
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

    // Check for duplicate item_code
    const codeCheck = await client.query(
      'SELECT item_id FROM item_master WHERE item_code = $1',
      [item_code]
    );

    if (codeCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Item code already exists'
      });
    }

    // Validate category exists
    const categoryCheck = await client.query(
      'SELECT category_id FROM items_category_master WHERE category_id = $1',
      [category_id]
    );

    if (categoryCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Category not found'
      });
    }

    // Validate subcategory exists (if provided)
    if (subcategory_id) {
      const subcategoryCheck = await client.query(
        'SELECT subcategory_id FROM items_subcategory_master WHERE subcategory_id = $1',
        [subcategory_id]
      );

      if (subcategoryCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Subcategory not found'
        });
      }
    }

    // Validate UOM exists
    const uomCheck = await client.query(
      'SELECT uom_id FROM UOM_master WHERE uom_id = $1 AND hospital_id = $2',
      [uom_id, hospital_id]
    );

    if (uomCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'UOM not found in this hospital'
      });
    }

    // Insert item
    const query = `
      INSERT INTO item_master (
        hospital_id,
        item_code,
        item_name,
        category_id,
        subcategory_id,
        uom_id,
        hsn_code,
        description,
        is_asset,
        is_issueable,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      hospital_id,
      item_code,
      item_name,
      category_id,
      subcategory_id || null,
      uom_id,
      hsn_code,
      description || null,
      is_asset === true || is_asset === 'true' || is_asset === 1,
      is_issueable === true || is_issueable === 'true' || is_issueable === 1
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Item created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating item:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating item',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all items (with hospital_id in query params)
export const getItems = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      search,
      category_id,
      subcategory_id,
      uom_id,
      is_asset,
      is_issueable,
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
    let whereConditions = ['i.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (category_id) {
      whereConditions.push(`i.category_id = $${paramCounter}`);
      queryParams.push(category_id);
      paramCounter++;
    }

    if (subcategory_id) {
      whereConditions.push(`i.subcategory_id = $${paramCounter}`);
      queryParams.push(subcategory_id);
      paramCounter++;
    }

    if (uom_id) {
      whereConditions.push(`i.uom_id = $${paramCounter}`);
      queryParams.push(uom_id);
      paramCounter++;
    }

    if (is_asset !== undefined && is_asset !== '') {
      whereConditions.push(`i.is_asset = $${paramCounter}`);
      queryParams.push(is_asset === 'true' || is_asset === true || is_asset === '1');
      paramCounter++;
    }

    if (is_issueable !== undefined && is_issueable !== '') {
      whereConditions.push(`i.is_issueable = $${paramCounter}`);
      queryParams.push(is_issueable === 'true' || is_issueable === true || is_issueable === '1');
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(i.item_code ILIKE $${paramCounter} OR 
         i.item_name ILIKE $${paramCounter} OR 
         i.hsn_code ILIKE $${paramCounter} OR 
         i.description ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM item_master i
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'item_name', 'item_code', 'hsn_code'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        i.item_id,
        i.hospital_id,
        i.item_code,
        i.item_name,
        i.category_id,
        i.subcategory_id,
        i.uom_id,
        i.hsn_code,
        i.description,
        i.is_asset,
        i.is_issueable,
        i.created_at,
        i.updated_at,
        h.hospital_name,
        h.hospital_code,
        c.category_name,
        sc.subcategory_name,
        u.uom_name,
        u.unit
      FROM item_master i
      LEFT JOIN hospital_info h ON i.hospital_id = h.hospital_id
      LEFT JOIN items_category_master c ON i.category_id = c.category_id
      LEFT JOIN items_subcategory_master sc ON i.subcategory_id = sc.subcategory_id
      LEFT JOIN UOM_master u ON i.uom_id = u.uom_id
      ${whereClause}
      ORDER BY i.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Items retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching items:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching items',
      error: error.message
    });
  }
};

// 3. Edit an item
export const updateItem = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      item_code,
      item_name,
      category_id,
      subcategory_id,
      uom_id,
      hsn_code,
      description,
      is_asset,
      is_issueable
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Item ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if item exists
    const itemCheck = await client.query(
      'SELECT item_id, hospital_id, item_code FROM item_master WHERE item_id = $1',
      [id]
    );

    if (itemCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    const existingItem = itemCheck.rows[0];

    // Check for duplicate item_code if it's being changed
    if (item_code && item_code !== existingItem.item_code) {
      const codeCheck = await client.query(
        'SELECT item_id FROM item_master WHERE item_code = $1 AND item_id != $2',
        [item_code, id]
      );

      if (codeCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Item code already exists'
        });
      }
    }

    // Validate category if being changed
    if (category_id) {
      const categoryCheck = await client.query(
        'SELECT category_id FROM items_category_master WHERE category_id = $1',
        [category_id]
      );

      if (categoryCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Category not found'
        });
      }
    }

    // Validate subcategory if being changed
    if (subcategory_id !== undefined && subcategory_id !== null) {
      const subcategoryCheck = await client.query(
        'SELECT subcategory_id FROM items_subcategory_master WHERE subcategory_id = $1',
        [subcategory_id]
      );

      if (subcategoryCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Subcategory not found'
        });
      }
    }

    // Validate UOM if being changed
    if (uom_id) {
      const uomCheck = await client.query(
        'SELECT uom_id FROM UOM_master WHERE uom_id = $1 AND hospital_id = $2',
        [uom_id, existingItem.hospital_id]
      );

      if (uomCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'UOM not found in this hospital'
        });
      }
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (item_code !== undefined) {
      updates.push(`item_code = $${paramCounter}`);
      values.push(item_code);
      paramCounter++;
    }

    if (item_name !== undefined) {
      updates.push(`item_name = $${paramCounter}`);
      values.push(item_name);
      paramCounter++;
    }

    if (category_id !== undefined) {
      updates.push(`category_id = $${paramCounter}`);
      values.push(category_id);
      paramCounter++;
    }

    if (subcategory_id !== undefined) {
      updates.push(`subcategory_id = $${paramCounter}`);
      values.push(subcategory_id);
      paramCounter++;
    }

    if (uom_id !== undefined) {
      updates.push(`uom_id = $${paramCounter}`);
      values.push(uom_id);
      paramCounter++;
    }

    if (hsn_code !== undefined) {
      updates.push(`hsn_code = $${paramCounter}`);
      values.push(hsn_code);
      paramCounter++;
    }

    if (description !== undefined) {
      updates.push(`description = $${paramCounter}`);
      values.push(description);
      paramCounter++;
    }

    if (is_asset !== undefined) {
      updates.push(`is_asset = $${paramCounter}`);
      values.push(is_asset === true || is_asset === 'true' || is_asset === 1);
      paramCounter++;
    }

    if (is_issueable !== undefined) {
      updates.push(`is_issueable = $${paramCounter}`);
      values.push(is_issueable === true || is_issueable === 'true' || is_issueable === 1);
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
      UPDATE item_master 
      SET ${updates.join(', ')}
      WHERE item_id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Item updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating item:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating item',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete an item
export const deleteItem = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Item ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if item exists
    const itemCheck = await client.query(
      'SELECT item_id, item_code, item_name FROM item_master WHERE item_id = $1',
      [id]
    );

    if (itemCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    const item = itemCheck.rows[0];

    // Delete item
    await client.query(
      'DELETE FROM item_master WHERE item_id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Item "${item.item_name}" deleted successfully`,
      data: {
        item_id: parseInt(id),
        item_code: item.item_code,
        item_name: item.item_name
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting item:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete item because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting item',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};