import pool from "../../config/database.js";

// Create a new service item mapping
export const createServiceItemMapping = async (req, res) => {
  try {
    const {
      service_name,
      service_type,
      service_ref_id,
      price,
      currency = 'INR',
      is_active = true
    } = req.body;

    // Validate required fields
    if (!service_name || !service_type || !service_ref_id || price === undefined) {
      return res.status(400).json({
        message: 'Missing required fields',
        required: ['service_name', 'service_type', 'service_ref_id', 'price']
      });
    }

    // Validate price
    if (isNaN(parseFloat(price)) || parseFloat(price) < 0) {
      return res.status(400).json({
        message: 'Price must be a valid positive number'
      });
    }

    const query = `
      INSERT INTO service_item_mapping 
        (service_name, service_type, service_ref_id, price, currency, is_active)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;

    const values = [
      service_name,
      service_type,
      parseInt(service_ref_id),
      parseFloat(price),
      currency,
      is_active
    ];

    const result = await pool.query(query, values);

    res.status(201).json({
      message: 'Service item mapping created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Create service item mapping error:', error);
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get all service item mappings
export const getAllServiceItemMappings = async (req, res) => {
  try {
    const { is_active, service_type } = req.query;

    let query = `
      SELECT * FROM service_item_mapping
      WHERE 1=1
    `;
    const values = [];
    let paramCount = 1;

    // Filter by is_active if provided
    if (is_active !== undefined) {
      query += ` AND is_active = $${paramCount}`;
      values.push(is_active === 'true');
      paramCount++;
    }

    // Filter by service_type if provided
    if (service_type) {
      query += ` AND service_type = $${paramCount}`;
      values.push(service_type);
      paramCount++;
    }

    query += ` ORDER BY created_at DESC`;

    const result = await pool.query(query, values);

    res.status(200).json({
      message: 'Service item mappings retrieved successfully',
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Get all service item mappings error:', error);
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get service item mapping by ID
export const getServiceItemMappingById = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        message: 'Invalid service ID format',
        details: 'Service ID must be a valid number'
      });
    }

    const query = `
      SELECT * FROM service_item_mapping
      WHERE service_id = $1
    `;

    const result = await pool.query(query, [parseInt(id)]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        message: 'Service item mapping not found'
      });
    }

    res.status(200).json({
      message: 'Service item mapping retrieved successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Get service item mapping by ID error:', error);
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Update service item mapping
export const updateServiceItemMapping = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      service_name,
      service_type,
      service_ref_id,
      price,
      currency,
      is_active
    } = req.body;

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        message: 'Invalid service ID format',
        details: 'Service ID must be a valid number'
      });
    }

    // Check if service exists
    const checkQuery = `SELECT * FROM service_item_mapping WHERE service_id = $1`;
    const checkResult = await pool.query(checkQuery, [parseInt(id)]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        message: 'Service item mapping not found'
      });
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (service_name !== undefined) {
      updates.push(`service_name = $${paramCount}`);
      values.push(service_name);
      paramCount++;
    }

    if (service_type !== undefined) {
      updates.push(`service_type = $${paramCount}`);
      values.push(service_type);
      paramCount++;
    }

    if (service_ref_id !== undefined) {
      updates.push(`service_ref_id = $${paramCount}`);
      values.push(parseInt(service_ref_id));
      paramCount++;
    }

    if (price !== undefined) {
      if (isNaN(parseFloat(price)) || parseFloat(price) < 0) {
        return res.status(400).json({
          message: 'Price must be a valid positive number'
        });
      }
      updates.push(`price = $${paramCount}`);
      values.push(parseFloat(price));
      paramCount++;
    }

    if (currency !== undefined) {
      updates.push(`currency = $${paramCount}`);
      values.push(currency);
      paramCount++;
    }

    if (is_active !== undefined) {
      updates.push(`is_active = $${paramCount}`);
      values.push(is_active);
      paramCount++;
    }

    // If no fields to update
    if (updates.length === 0) {
      return res.status(400).json({
        message: 'No fields to update'
      });
    }

    // Add service_id to values array
    values.push(parseInt(id));

    const query = `
      UPDATE service_item_mapping
      SET ${updates.join(', ')}
      WHERE service_id = $${paramCount}
      RETURNING *
    `;

    const result = await pool.query(query, values);

    res.status(200).json({
      message: 'Service item mapping updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Update service item mapping error:', error);
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Delete service item mapping
export const deleteServiceItemMapping = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        message: 'Invalid service ID format',
        details: 'Service ID must be a valid number'
      });
    }

    // Check if service exists
    const checkQuery = `SELECT * FROM service_item_mapping WHERE service_id = $1`;
    const checkResult = await pool.query(checkQuery, [parseInt(id)]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        message: 'Service item mapping not found'
      });
    }

    // Delete the service item mapping
    const deleteQuery = `
      DELETE FROM service_item_mapping
      WHERE service_id = $1
      RETURNING *
    `;

    const result = await pool.query(deleteQuery, [parseInt(id)]);

    res.status(200).json({
      message: 'Service item mapping deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Delete service item mapping error:', error);
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  }
};