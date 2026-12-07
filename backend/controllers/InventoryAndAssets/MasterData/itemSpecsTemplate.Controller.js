import pool from '../../../config/database.js';

// 1. Create a new specification template
export const createSpecTemplate = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      hospital_id,
      template_name
    } = req.body;

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!template_name) {
      return res.status(400).json({
        success: false,
        message: 'Template name is required'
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

    // Check for duplicate template_name in same hospital
    const duplicateCheck = await client.query(
      'SELECT id FROM item_specfication_template WHERE hospital_id = $1 AND LOWER(template_name) = LOWER($2)',
      [hospital_id, template_name]
    );

    if (duplicateCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(409).json({
        success: false,
        message: 'Template name already exists for this hospital'
      });
    }

    // Insert specification template
    const query = `
      INSERT INTO item_specfication_template (
        hospital_id,
        template_name,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `;

    const values = [hospital_id, template_name];

    const result = await client.query(query, values);

    // Commit transaction
    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      message: 'Specification template created successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating specification template:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating specification template',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 2. Display all specification templates (with hospital_id in query params)
export const getSpecTemplates = async (req, res) => {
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
    let whereConditions = ['t.hospital_id = $1'];
    let queryParams = [hospital_id];
    let paramCounter = 2;

    if (search) {
      whereConditions.push(`t.template_name ILIKE $${paramCounter}`);
      queryParams.push(`%${search}%`);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total count for pagination
    const countQuery = `
      SELECT COUNT(*) as total
      FROM item_specfication_template t
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const total = parseInt(countResult.rows[0]?.total || 0);

    // Validate sort columns
    const allowedSortCols = ['created_at', 'updated_at', 'template_name'];
    const safeSortBy = allowedSortCols.includes(sortBy) ? sortBy : 'created_at';
    const safeSortOrder = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Paginated results
    const offset = (parseInt(page) - 1) * parseInt(limit);
    const dataQuery = `
      SELECT 
        t.id,
        t.hospital_id,
        t.template_name,
        t.created_at,
        t.updated_at,
        h.hospital_name,
        h.hospital_code
      FROM item_specfication_template t
      LEFT JOIN hospital_info h ON t.hospital_id = h.hospital_id
      ${whereClause}
      ORDER BY t.${safeSortBy} ${safeSortOrder}
      LIMIT $${paramCounter} OFFSET $${paramCounter + 1}
    `;

    queryParams.push(parseInt(limit), offset);
    const result = await pool.query(dataQuery, queryParams);

    res.status(200).json({
      success: true,
      message: 'Specification templates retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: parseInt(page),
        limit: parseInt(limit),
        pages: Math.ceil(total / parseInt(limit)) || 1
      }
    });

  } catch (error) {
    console.error('Error fetching specification templates:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching specification templates',
      error: error.message
    });
  }
};

// 3. Edit a specification template
export const updateSpecTemplate = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const { template_name } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Template ID is required'
      });
    }

    if (!template_name) {
      return res.status(400).json({
        success: false,
        message: 'Template name is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if template exists
    const templateCheck = await client.query(
      'SELECT id, hospital_id, template_name FROM item_specfication_template WHERE id = $1',
      [id]
    );

    if (templateCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Specification template not found'
      });
    }

    const existingTemplate = templateCheck.rows[0];

    // Check for duplicate template_name if it's being changed
    if (template_name.toLowerCase() !== existingTemplate.template_name.toLowerCase()) {
      const duplicateCheck = await client.query(
        'SELECT id FROM item_specfication_template WHERE hospital_id = $1 AND LOWER(template_name) = LOWER($2) AND id != $3',
        [existingTemplate.hospital_id, template_name, id]
      );

      if (duplicateCheck.rows.length > 0) {
        await client.query('ROLLBACK');
        return res.status(409).json({
          success: false,
          message: 'Template name already exists for this hospital'
        });
      }
    }

    // Update template
    const query = `
      UPDATE item_specfication_template 
      SET template_name = $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING *
    `;

    const result = await client.query(query, [template_name, id]);

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: 'Specification template updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating specification template:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating specification template',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// 4. Delete a specification template
export const deleteSpecTemplate = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Template ID is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Check if template exists
    const templateCheck = await client.query(
      'SELECT id, template_name FROM item_specfication_template WHERE id = $1',
      [id]
    );

    if (templateCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Specification template not found'
      });
    }

    const template = templateCheck.rows[0];

    // Delete template
    await client.query(
      'DELETE FROM item_specfication_template WHERE id = $1',
      [id]
    );

    // Commit transaction
    await client.query('COMMIT');

    res.status(200).json({
      success: true,
      message: `Specification template "${template.template_name}" deleted successfully`,
      data: {
        id: parseInt(id),
        template_name: template.template_name
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting specification template:', error);

    // Handle foreign key constraint errors
    if (error.code === '23503') {
      return res.status(409).json({
        success: false,
        message: 'Cannot delete specification template because it is referenced by other records',
        error: error.detail || null,
        code: error.code
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error deleting specification template',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};