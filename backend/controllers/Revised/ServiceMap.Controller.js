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
      tax_id,
      valid_from,
      valid_to,
      is_active = true,
      hospital_id
    } = req.body;

    // Validate required fields
    if (!service_name || !service_type || !service_ref_id || price === undefined) {
      return res.status(400).json({
        message: 'Missing required fields',
        required: ['service_name', 'service_type', 'service_ref_id', 'price']
      });
    }

    if (!valid_from) {
      return res.status(400).json({
        message: 'valid_from date is required'
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        message: 'hospital_id is required'
      });
    }

    // Validate price
    if (isNaN(parseFloat(price)) || parseFloat(price) < 0) {
      return res.status(400).json({
        message: 'Price must be a valid positive number'
      });
    }

    // Validate date range if valid_to is provided
    if (valid_to && new Date(valid_to) < new Date(valid_from)) {
      return res.status(400).json({
        message: 'valid_to date cannot be earlier than valid_from date'
      });
    }

    // Duplicate & reference guard for Operation Surgery services
    if (service_type === 'Operation Surgery') {
      const surgeryCheck = await pool.query(
        `SELECT surgery_id FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2`,
        [parseInt(service_ref_id), hospital_id]
      );
      if (surgeryCheck.rows.length === 0) {
        return res.status(404).json({
          message: 'Referenced Surgery Master record not found for this hospital'
        });
      }

      const dupCheck = await pool.query(
        `SELECT service_id FROM service_item_mapping
         WHERE hospital_id = $1 AND service_type = 'Operation Surgery' AND service_ref_id = $2`,
        [hospital_id, parseInt(service_ref_id)]
      );
      if (dupCheck.rows.length > 0) {
        return res.status(409).json({
          message: 'Duplicate Operation Surgery service prevented',
          details: 'A linked Operation Surgery service already exists for this Surgery Master record.'
        });
      }
    }

    const query = `
      INSERT INTO service_item_mapping 
        (hospital_id, tax_id, service_name, service_type, service_ref_id, price, currency, valid_from, valid_to, is_active)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *
    `;

    const values = [
      hospital_id,
      tax_id ? parseInt(tax_id) : null,
      service_name,
      service_type,
      parseInt(service_ref_id),
      parseFloat(price),
      currency || 'INR',
      valid_from,
      valid_to || null,
      is_active !== undefined ? is_active : true
    ];

    const result = await pool.query(query, values);

    if (service_type === 'Operation Surgery') {
      await pool.query(
        `UPDATE surgery_master SET service_id = $1 WHERE surgery_id = $2 AND service_id IS DISTINCT FROM $1`,
        [result.rows[0].service_id, parseInt(service_ref_id)]
      );
    }

    res.status(201).json({
      message: 'Service item mapping created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Create service item mapping error:', error);
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Duplicate Operation Surgery service prevented',
        error: error.message
      });
    }
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get all service item mappings
export const getAllServiceItemMappings = async (req, res) => {
  try {
    const { hospital_id, is_active, service_type } = req.query;

    // Validate hospital_id is provided
    if (!hospital_id) {
      return res.status(400).json({
        message: 'hospital_id is required'
      });
    }

    let query = `
      SELECT 
        sim.*,
        tm.tax_name,
        tm.tax_code,
        tm.tax_percent,
        sm.surgery_code AS service_code,
        scm.category_name AS service_category,
        sm.specialty AS surgery_specialty,
        sm.default_duration_minutes,
        sm.required_ot_type
      FROM service_item_mapping sim
      LEFT JOIN tax_master tm ON sim.tax_id = tm.tax_id
      LEFT JOIN surgery_master sm
        ON sim.service_type = 'Operation Surgery'
        AND sim.service_ref_id = sm.surgery_id
        AND sim.hospital_id = sm.hospital_id
      LEFT JOIN surgery_category_master scm
        ON sm.category_id = scm.category_id
      WHERE sim.hospital_id = $1
    `;
    const values = [hospital_id];
    let paramCount = 2;

    // Filter by is_active if provided
    if (is_active !== undefined && is_active !== 'all') {
      query += ` AND sim.is_active = $${paramCount}`;
      values.push(is_active === 'true');
      paramCount++;
    }

    // Filter by service_type if provided
    if (service_type && service_type !== 'all') {
      query += ` AND sim.service_type = $${paramCount}`;
      values.push(service_type);
      paramCount++;
    }

    query += ` ORDER BY sim.created_at DESC`;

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
      SELECT 
        sim.*,
        tm.tax_name,
        tm.tax_code,
        tm.tax_percent,
        sm.surgery_code AS service_code,
        scm.category_name AS service_category,
        sm.specialty AS surgery_specialty,
        sm.default_duration_minutes,
        sm.required_ot_type
      FROM service_item_mapping sim
      LEFT JOIN tax_master tm ON sim.tax_id = tm.tax_id
      LEFT JOIN surgery_master sm
        ON sim.service_type = 'Operation Surgery'
        AND sim.service_ref_id = sm.surgery_id
        AND sim.hospital_id = sm.hospital_id
      LEFT JOIN surgery_category_master scm
        ON sm.category_id = scm.category_id
      WHERE sim.service_id = $1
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
      tax_id,
      valid_from,
      valid_to,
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

    const existingService = checkResult.rows[0];

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (tax_id !== undefined) {
      updates.push(`tax_id = $${paramCount}`);
      values.push(tax_id ? parseInt(tax_id) : null);
      paramCount++;
    }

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

    const finalValidFrom = valid_from !== undefined ? valid_from : existingService.valid_from;
    const finalValidTo = valid_to !== undefined ? (valid_to || null) : existingService.valid_to;

    if (valid_from !== undefined) {
      if (!valid_from) {
        return res.status(400).json({
          message: 'valid_from cannot be empty'
        });
      }
      updates.push(`valid_from = $${paramCount}`);
      values.push(valid_from);
      paramCount++;
    }

    if (valid_to !== undefined) {
      updates.push(`valid_to = $${paramCount}`);
      values.push(valid_to || null);
      paramCount++;
    }

    if (finalValidFrom && finalValidTo && new Date(finalValidTo) < new Date(finalValidFrom)) {
      return res.status(400).json({
        message: 'valid_to date cannot be earlier than valid_from date'
      });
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

    // Prevent reassigning type/ref of synced Operation Surgery mappings into duplicates
    if (existingService.service_type === 'Operation Surgery') {
      if (
        (service_type !== undefined && service_type !== 'Operation Surgery') ||
        (service_ref_id !== undefined && parseInt(service_ref_id) !== existingService.service_ref_id)
      ) {
        return res.status(409).json({
          message: 'Cannot change service_type or service_ref_id of an Operation Surgery service managed by Surgery Master'
        });
      }
    }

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
    if (error.code === '23505') {
      return res.status(409).json({
        message: 'Duplicate Operation Surgery service prevented',
        error: error.message
      });
    }
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Delete service item mapping
export const deleteServiceItemMapping = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;

    // Validate ID
    if (!id || isNaN(parseInt(id))) {
      return res.status(400).json({
        message: 'Invalid service ID format',
        details: 'Service ID must be a valid number'
      });
    }

    // Start transaction
    await client.query('BEGIN');

    // Check if service exists
    const checkQuery = `SELECT * FROM service_item_mapping WHERE service_id = $1`;
    const checkResult = await client.query(checkQuery, [parseInt(id)]);

    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        message: 'Service item mapping not found'
      });
    }

    // Check for dependent records in historical billing, consumed services, tariffs, or surgery_master
    const dependencyQuery = `
      SELECT
        (SELECT COUNT(*)::int FROM scheme_tariff WHERE service_id = $1) AS scheme_count,
        (SELECT COUNT(*)::int FROM billing_invoice_items WHERE service_id = $1) AS invoice_count,
        (SELECT COUNT(*)::int FROM service_consumed WHERE service_id = $1) AS consumed_count,
        (SELECT COUNT(*)::int FROM surgery_master WHERE service_id = $1) AS surgery_count
    `;
    const dependencyResult = await client.query(dependencyQuery, [parseInt(id)]);
    const deps = dependencyResult.rows[0];

    if (deps.invoice_count > 0 || deps.consumed_count > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: 'Cannot delete service item mapping',
        details: 'Historical billing or consumed service references exist. Deactivate the service instead.',
        dependentRecords: deps.invoice_count + deps.consumed_count,
        dependentTable: 'billing_invoice_items'
      });
    }

    if (deps.surgery_count > 0 || checkResult.rows[0].service_type === 'Operation Surgery') {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: 'Cannot delete Operation Surgery service directly',
        details: 'This service is linked to Surgery Master. Manage or deactivate it from Surgery Master.',
        dependentRecords: deps.surgery_count || 1,
        dependentTable: 'surgery_master'
      });
    }

    if (deps.scheme_count > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        message: 'Cannot delete service item mapping',
        details: `This service is being used in ${deps.scheme_count} scheme tariff record(s). Please remove or reassign the scheme tariff entries first.`,
        dependentRecords: deps.scheme_count,
        dependentTable: 'scheme_tariff'
      });
    }

    // Delete the service item mapping
    const deleteQuery = `
      DELETE FROM service_item_mapping
      WHERE service_id = $1
      RETURNING *
    `;

    const result = await client.query(deleteQuery, [parseInt(id)]);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      message: 'Service item mapping deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Delete service item mapping error:', error);
    res.status(500).json({
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get Services Types 
export const getServiceTypes = async (req, res) => {
  try {
    const query = `
      SELECT DISTINCT service_type 
      FROM service_item_mapping 
      WHERE service_type IS NOT NULL
      ORDER BY service_type
    `;
    
    const result = await pool.query(query);
    
    res.status(200).json({
      message: "Service types retrieved successfully",
      count: result.rows.length,
      data: result.rows.map(row => row.service_type)
    });
  } catch (error) {
    console.error("Get service types error:", error);
    res.status(500).json({
      message: "Internal server error",
      error: error.message
    });
  }
};