import pool from '../../../config/database.js';

// 1. Create a new template field
export const createTemplateField = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      template_id,
      parameter_id
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!template_id) {
      return res.status(400).json({
        success: false,
        message: 'Template ID is required'
      });
    }

    if (!parameter_id) {
      return res.status(400).json({
        success: false,
        message: 'Parameter ID is required'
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

    // Validate template belongs to the same hospital
    const templateCheck = await client.query(
      'SELECT id FROM item_specfication_template WHERE id = $1 AND hospital_id = $2',
      [template_id, hospital_id]
    );

    if (templateCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Template not found in this hospital'
      });
    }

    // Validate parameter belongs to the same hospital
    const parameterCheck = await client.query(
      'SELECT id FROM items_specfications_parameter WHERE id = $1 AND hospital_id = $2',
      [parameter_id, hospital_id]
    );

    if (parameterCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Parameter not found in this hospital'
      });
    }

    // Check for duplicate mapping (same template + parameter)
    const duplicateCheck = await client.query(
      'SELECT id FROM item_specfication_template_fields WHERE template_id = $1 AND parameter_id = $2',
      [template_id, parameter_id]
    );

    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'This parameter is already added to this template'
      });
    }

    // Insert template field
    const query = `
      INSERT INTO item_specfication_template_fields (
        hospital_id,
        template_id,
        parameter_id,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const result = await client.query(query, [hospital_id, template_id, parameter_id]);

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Template field created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating template field:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating template field',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all template fields (hospital_id required in query params)
export const getTemplateFields = async (req, res) => {
  try {
    const {
      hospital_id,
      page = 1,
      limit = 10,
      template_id,
      parameter_id,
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
    let whereConditions = ['tf.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (template_id) {
      whereConditions.push(`tf.template_id = $${paramCounter}`);
      queryParams.push(template_id);
      paramCounter++;
    }

    if (parameter_id) {
      whereConditions.push(`tf.parameter_id = $${paramCounter}`);
      queryParams.push(parameter_id);
      paramCounter++;
    }

    if (search) {
      whereConditions.push(
        `(t.template_name ILIKE $${paramCounter} OR 
         p.parameter_name ILIKE $${paramCounter} OR 
         p.parameter_unit ILIKE $${paramCounter})`
      );
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count
    const countQuery = `
      SELECT COUNT(*) as total
      FROM item_specfication_template_fields tf
      LEFT JOIN item_specfication_template t ON tf.template_id = t.id
      LEFT JOIN items_specfications_parameter p ON tf.parameter_id = p.id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Sort validation
    const allowedSortCols = ['created_at', 'updated_at', 'id'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        tf.id,
        tf.hospital_id,
        tf.template_id,
        tf.parameter_id,
        tf.created_at,
        tf.updated_at,
        t.template_name,
        p.parameter_name,
        p.parameter_unit,
        p.description AS parameter_description,
        h.hospital_name,
        h.hospital_code
      FROM item_specfication_template_fields tf
      LEFT JOIN item_specfication_template t ON tf.template_id = t.id
      LEFT JOIN items_specfications_parameter p ON tf.parameter_id = p.id
      LEFT JOIN hospital_info h ON tf.hospital_id = h.hospital_id
      ${whereClause}
      ORDER BY tf.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Template fields retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching template fields:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching template fields',
      error: error.message
    });
  }
};

// 3. Edit a template field
export const updateTemplateField = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      template_id,
      parameter_id
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Template field ID is required'
      });
    }

    await client.query('BEGIN');

    // Check if field exists
    const fieldCheck = await client.query(
      'SELECT id, hospital_id, template_id, parameter_id FROM item_specfication_template_fields WHERE id = $1',
      [id]
    );

    if (fieldCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Template field not found'
      });
    }

    const existing = fieldCheck.rows[0];
    const targetTemplateId = template_id !== undefined ? template_id : existing.template_id;
    const targetParameterId = parameter_id !== undefined ? parameter_id : existing.parameter_id;

    // Validate new template belongs to same hospital
    if (template_id !== undefined && template_id !== existing.template_id) {
      const templateCheck = await client.query(
        'SELECT id FROM item_specfication_template WHERE id = $1 AND hospital_id = $2',
        [template_id, existing.hospital_id]
      );

      if (templateCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Template not found in this hospital'
        });
      }
    }

    // Validate new parameter belongs to same hospital
    if (parameter_id !== undefined && parameter_id !== existing.parameter_id) {
      const parameterCheck = await client.query(
        'SELECT id FROM items_specfications_parameter WHERE id = $1 AND hospital_id = $2',
        [parameter_id, existing.hospital_id]
      );

      if (parameterCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Parameter not found in this hospital'
        });
      }
    }

    // Duplicate check
    if (targetTemplateId !== existing.template_id || targetParameterId !== existing.parameter_id) {
      const duplicateCheck = await client.query(
        'SELECT id FROM item_specfication_template_fields WHERE template_id = $1 AND parameter_id = $2 AND id != $3',
        [targetTemplateId, targetParameterId, id]
      );

      if (duplicateCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'This parameter is already added to this template'
        });
      }
    }

    // Build dynamic update
    const updates = [];
    const values = [];
    let paramCounter = 1;

    if (template_id !== undefined) {
      updates.push(`template_id = $${paramCounter}`);
      values.push(template_id);
      paramCounter++;
    }

    if (parameter_id !== undefined) {
      updates.push(`parameter_id = $${paramCounter}`);
      values.push(parameter_id);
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
      UPDATE item_specfication_template_fields 
      SET ${updates.join(', ')}
      WHERE id = $${paramCounter}
      RETURNING *
    `;

    const result = await client.query(query, values);

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Template field updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating template field:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating template field',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete a template field
export const deleteTemplateField = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Template field ID is required'
      });
    }

    await client.query('BEGIN');

    // Check if field exists
    const fieldCheck = await client.query(
      `SELECT tf.id, tf.template_id, tf.parameter_id,
              t.template_name,
              p.parameter_name
       FROM item_specfication_template_fields tf
       LEFT JOIN item_specfication_template t ON tf.template_id = t.id
       LEFT JOIN items_specfications_parameter p ON tf.parameter_id = p.id
       WHERE tf.id = $1`,
      [id]
    );

    if (fieldCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Template field not found'
      });
    }

    const field = fieldCheck.rows[0];

    await client.query(
      'DELETE FROM item_specfication_template_fields WHERE id = $1',
      [id]
    );

    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Parameter "${field.parameter_name}" removed from template "${field.template_name}" successfully`,
      data: {
        id: parseInt(id),
        template_id: field.template_id,
        template_name: field.template_name,
        parameter_id: field.parameter_id,
        parameter_name: field.parameter_name
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting template field:', error);

    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete template field because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting template field',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};