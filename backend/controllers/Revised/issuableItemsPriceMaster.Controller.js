import pool from '../../config/database.js'; 

// Create a new price entry
export const createIssuableItemPrice = async (req, res) => {
  try {
    const {
      hospital_id,
      item_id,
      pack_size,
      price,
      is_unit_applicable,
      unit_price,
      effective_from,
      effective_to,
      created_by
    } = req.body;

    // Validate required fields
    if (!hospital_id || !item_id || !pack_size || !price || !unit_price || !effective_from) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: hospital_id, item_id, pack_size, price, unit_price, effective_from are required'
      });
    }

    // Check if hospital exists
    const hospitalCheck = await pool.query(
      'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );
    if (hospitalCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Hospital not found'
      });
    }

    // Check if item exists
    const itemCheck = await pool.query(
      'SELECT item_id FROM items_master WHERE item_id = $1',
      [item_id]
    );
    if (itemCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    // Check if employee exists (if created_by is provided)
    if (created_by) {
      const employeeCheck = await pool.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1',
        [created_by]
      );
      if (employeeCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Employee not found'
        });
      }
    }

    // Check for duplicate entry
    const duplicateCheck = await pool.query(
      `SELECT id FROM issuable_items_price_master 
       WHERE hospital_id = $1 AND item_id = $2 AND pack_size = $3 
       AND (effective_to IS NULL OR effective_to > NOW())`,
      [hospital_id, item_id, pack_size]
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A price entry already exists for this item and pack size'
      });
    }

    const query = `
      INSERT INTO issuable_items_price_master (
        hospital_id, item_id, pack_size, price, is_unit_applicable, 
        unit_price, effective_from, effective_to, created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *
    `;

    const values = [
      hospital_id,
      item_id,
      pack_size,
      price,
      is_unit_applicable !== undefined ? is_unit_applicable : true,
      unit_price,
      effective_from,
      effective_to || null,
      created_by || null
    ];

    const result = await pool.query(query, values);

    res.status(201).json({
      success: true,
      message: 'Price entry created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error creating price entry:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Edit/Update an existing price entry
export const updateIssuableItemPrice = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      hospital_id,
      item_id,
      pack_size,
      price,
      is_unit_applicable,
      unit_price,
      effective_from,
      effective_to,
      created_by
    } = req.body;

    // Check if record exists
    const existingRecord = await pool.query(
      'SELECT * FROM issuable_items_price_master WHERE id = $1',
      [id]
    );

    if (existingRecord.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Price entry not found'
      });
    }

    // Validate required fields
    if (!hospital_id || !item_id || !pack_size || !price || !unit_price || !effective_from) {
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: hospital_id, item_id, pack_size, price, unit_price, effective_from are required'
      });
    }

    // Check if hospital exists
    const hospitalCheck = await pool.query(
      'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );
    if (hospitalCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Hospital not found'
      });
    }

    // Check if item exists
    const itemCheck = await pool.query(
      'SELECT item_id FROM items_master WHERE item_id = $1',
      [item_id]
    );
    if (itemCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Item not found'
      });
    }

    // Check if employee exists (if created_by is provided)
    if (created_by) {
      const employeeCheck = await pool.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1',
        [created_by]
      );
      if (employeeCheck.rows.length === 0) {
        return res.status(404).json({
          success: false,
          message: 'Employee not found'
        });
      }
    }

    // Check for duplicate entry (excluding current record)
    const duplicateCheck = await pool.query(
      `SELECT id FROM issuable_items_price_master 
       WHERE hospital_id = $1 AND item_id = $2 AND pack_size = $3 
       AND id != $4 AND (effective_to IS NULL OR effective_to > NOW())`,
      [hospital_id, item_id, pack_size, id]
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'Another active price entry already exists for this item and pack size'
      });
    }

    const query = `
      UPDATE issuable_items_price_master 
      SET 
        hospital_id = $1,
        item_id = $2,
        pack_size = $3,
        price = $4,
        is_unit_applicable = $5,
        unit_price = $6,
        effective_from = $7,
        effective_to = $8,
        created_by = $9,
        updated_at = CURRENT_TIMESTAMP
      WHERE id = $10
      RETURNING *
    `;

    const values = [
      hospital_id,
      item_id,
      pack_size,
      price,
      is_unit_applicable !== undefined ? is_unit_applicable : true,
      unit_price,
      effective_from,
      effective_to || null,
      created_by || null,
      id
    ];

    const result = await pool.query(query, values);

    res.status(200).json({
      success: true,
      message: 'Price entry updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error updating price entry:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Display/Get price entries by hospital_id (query parameter)
export const getIssuableItemPrices = async (req, res) => {
  try {
    const { hospital_id } = req.query;
    const { item_id, effective_date, include_inactive } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as a query parameter'
      });
    }

    // Check if hospital exists
    const hospitalCheck = await pool.query(
      'SELECT hospital_id FROM hospital_info WHERE hospital_id = $1',
      [hospital_id]
    );
    if (hospitalCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Hospital not found'
      });
    }

    // Build the WHERE clause
    let whereConditions = ['iipm.hospital_id = $1'];
    let values = [hospital_id];
    let paramIndex = 2;

    // Filter by item_id if provided
    if (item_id) {
      whereConditions.push(`iipm.item_id = $${paramIndex}`);
      values.push(item_id);
      paramIndex++;
    }

    // Filter by effective date
    if (effective_date) {
      whereConditions.push(`iipm.effective_from <= $${paramIndex}`);
      values.push(effective_date);
      paramIndex++;
      
      whereConditions.push(`(iipm.effective_to IS NULL OR iipm.effective_to >= $${paramIndex})`);
      values.push(effective_date);
      paramIndex++;
    } else if (!include_inactive || include_inactive === 'false') {
      // Show only active records by default
      whereConditions.push(`(iipm.effective_to IS NULL OR iipm.effective_to >= CURRENT_TIMESTAMP)`);
    }

    const whereClause = whereConditions.join(' AND ');

    const query = `
      SELECT 
        iipm.*,
        h.hospital_name,
        im.item_name,
        im.item_code,
        e.first_name || ' ' || e.last_name AS created_by_name
      FROM issuable_items_price_master iipm
      LEFT JOIN hospital_info h ON iipm.hospital_id = h.hospital_id
      LEFT JOIN items_master im ON iipm.item_id = im.item_id
      LEFT JOIN employees e ON iipm.created_by = e.employee_id
      WHERE ${whereClause}
      ORDER BY iipm.effective_from DESC, iipm.created_at DESC
    `;

    const result = await pool.query(query, values);

    res.status(200).json({
      success: true,
      message: 'Price entries retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching price entries:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get a single price entry by ID
export const getIssuableItemPriceById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        iipm.*,
        h.hospital_name,
        im.item_name,
        im.item_code,
        e.first_name || ' ' || e.last_name AS created_by_name
      FROM issuable_items_price_master iipm
      LEFT JOIN hospital_info h ON iipm.hospital_id = h.hospital_id
      LEFT JOIN items_master im ON iipm.item_id = im.item_id
      LEFT JOIN employees e ON iipm.created_by = e.employee_id
      WHERE iipm.id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Price entry not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching price entry:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};