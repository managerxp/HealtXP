import pool from '../../../config/database.js';

// 1. Create a new item variant
export const createItemVariant = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      item_id,
      varient_name,
      varient_code,
      pack_size,
      sku_code
    } = req.body;

    // Validate required fields
    if (!item_id) {
      return res.status(400).json({
        success: false,
        message: 'Item ID is required'
      });
    }

    if (!varient_name) {
      return res.status(400).json({
        success: false,
        message: 'Variant name is required'
      });
    }

    if (!varient_code) {
      return res.status(400).json({
        success: false,
        message: 'Variant code is required'
      });
    }

    if (!pack_size) {
      return res.status(400).json({
        success: false,
        message: 'Pack size is required'
      });
    }

    if (!sku_code) {
      return res.status(400).json({
        success: false,
        message: 'SKU code is required'
      });
    }

    // Validate pack_size is a positive number
    if (isNaN(pack_size) || parseInt(pack_size) <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Pack size must be a positive number'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate item exists
    const itemCheck = await client.query(
      'SELECT item_id FROM item_master WHERE item_id = $1',
      [item_id]
    );

    if (itemCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    // Check for duplicate varient_code
    const codeCheck = await client.query(
      'SELECT id FROM item_varient WHERE varient_code = $1',
      [varient_code]
    );

    if (codeCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Variant code already exists'
      });
    }

    // Check for duplicate sku_code
    const skuCheck = await client.query(
      'SELECT id FROM item_varient WHERE sku_code = $1',
      [sku_code]
    );

    if (skuCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'SKU code already exists'
      });
    }

    // Check for duplicate varient_name for the same item
    const nameCheck = await client.query(
      'SELECT id FROM item_varient WHERE item_id = $1 AND LOWER(varient_name) = LOWER($2)',
      [item_id, varient_name]
    );

    if (nameCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Variant name already exists for this item'
      });
    }

    // Insert item variant
    const query = `
      INSERT INTO item_varient (
        item_id,
        varient_name,
        varient_code,
        pack_size,
        sku_code,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [
      item_id,
      varient_name,
      varient_code,
      parseInt(pack_size),
      sku_code
    ];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Item variant created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating item variant:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating item variant',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all item variants (hospital_id required in query params)
export const getItemVariants = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      item_id,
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
    let whereConditions = ['im.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (item_id) {
      whereConditions.push(`iv.item_id = $${paramCounter}`);
      queryParams.push(item_id);
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(iv.varient_name ILIKE $${paramCounter} OR 
         iv.varient_code ILIKE $${paramCounter} OR 
         iv.sku_code ILIKE $${paramCounter} OR
         im.item_name ILIKE $${paramCounter} OR
         im.item_code ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM item_varient iv
      INNER JOIN item_master im ON iv.item_id = im.item_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'varient_name', 'varient_code', 'sku_code', 'pack_size'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        iv.id,
        iv.item_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        iv.created_at,
        iv.updated_at,
        im.item_code,
        im.item_name,
        im.hospital_id,
        im.hsn_code,
        im.description AS item_description,
        h.hospital_name,
        h.hospital_code
      FROM item_varient iv
      INNER JOIN item_master im ON iv.item_id = im.item_id
      LEFT JOIN hospital_info h ON im.hospital_id = h.hospital_id
      ${whereClause}
      ORDER BY iv.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Item variants retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching item variants:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching item variants',
      error: error.message
    });
  }
};

// 3. Edit an item variant
export const updateItemVariant = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      item_id,
      varient_name,
      varient_code,
      pack_size,
      sku_code
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Variant ID is required'
      });
    }

    // Validate pack_size if provided
    if (pack_size !== undefined) {
      if (isNaN(pack_size) || parseInt(pack_size) <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Pack size must be a positive number'
        });
      }
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if variant exists
    const variantCheck = await client.query(
      'SELECT id, item_id, varient_name, varient_code, sku_code FROM item_varient WHERE id = $1',
      [id]
    );

    if (variantCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Item variant not found'
      });
    }

    const existing = variantCheck.rows[0];

    // Validate new item if changed
    if (item_id !== undefined && item_id !== existing.item_id) {
      const itemCheck = await client.query(
        'SELECT item_id FROM item_master WHERE item_id = $1',
        [item_id]
      );

      if (itemCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Item not found'
        });
      }
    }

    // Check for duplicate varient_code if changed
    if (varient_code && varient_code !== existing.varient_code) {
      const codeCheck = await client.query(
        'SELECT id FROM item_varient WHERE varient_code = $1 AND id != $2',
        [varient_code, id]
      );

      if (codeCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Variant code already exists'
        });
      }
    }

    // Check for duplicate sku_code if changed
    if (sku_code && sku_code !== existing.sku_code) {
      const skuCheck = await client.query(
        'SELECT id FROM item_varient WHERE sku_code = $1 AND id != $2',
        [sku_code, id]
      );

      if (skuCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'SKU code already exists'
        });
      }
    }

    // Check for duplicate varient_name for the same item
    const targetItemId = item_id !== undefined ? item_id : existing.item_id;
    if (varient_name && varient_name.toLowerCase() !== existing.varient_name.toLowerCase()) {
      const nameCheck = await client.query(
        'SELECT id FROM item_varient WHERE item_id = $1 AND LOWER(varient_name) = LOWER($2) AND id != $3',
        [targetItemId, varient_name, id]
      );

      if (nameCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Variant name already exists for this item'
        });
      }
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (item_id !== undefined) {
      updates.push(`item_id = $${paramCounter}`);
      values.push(item_id);
      paramCounter++;
    }

    if (varient_name !== undefined) {
      updates.push(`varient_name = $${paramCounter}`);
      values.push(varient_name);
      paramCounter++;
    }

    if (varient_code !== undefined) {
      updates.push(`varient_code = $${paramCounter}`);
      values.push(varient_code);
      paramCounter++;
    }

    if (pack_size !== undefined) {
      updates.push(`pack_size = $${paramCounter}`);
      values.push(parseInt(pack_size));
      paramCounter++;
    }

    if (sku_code !== undefined) {
      updates.push(`sku_code = $${paramCounter}`);
      values.push(sku_code);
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
      UPDATE item_varient 
      SET ${updates.join(', ')}
      WHERE id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Item variant updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating item variant:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating item variant',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete an item variant
export const deleteItemVariant = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Variant ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if variant exists
    const variantCheck = await client.query(
      `SELECT iv.id, iv.varient_name, iv.varient_code, iv.sku_code,
              im.item_name, im.item_code
       FROM item_varient iv
       INNER JOIN item_master im ON iv.item_id = im.item_id
       WHERE iv.id = $1`,
      [id]
    );

    if (variantCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Item variant not found'
      });
    }

    const variant = variantCheck.rows[0];

    // Delete variant
    await client.query(
      'DELETE FROM item_varient WHERE id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Item variant "${variant.varient_name}" deleted successfully`,
      data: {
        id: parseInt(id),
        varient_name: variant.varient_name,
        varient_code: variant.varient_code,
        sku_code: variant.sku_code,
        item_name: variant.item_name,
        item_code: variant.item_code
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting item variant:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete item variant because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting item variant',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};