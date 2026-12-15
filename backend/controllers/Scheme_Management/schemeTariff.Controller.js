import pool from '../../config/database.js';
// Create a new scheme tariff
export const createSchemeTariff = async (req, res) => {
  const client = await pool.connect();
  try {
    const { scheme_id, service_id, tariff_price, currency, created_by } = req.body;

    // Validate required fields
    if (!scheme_id || !service_id || !tariff_price) {
      return res.status(400).json({
        success: false,
        message: 'scheme_id, service_id, and tariff_price are required'
      });
    }

    const query = `
      INSERT INTO scheme_tariff 
        (scheme_id, service_id, tariff_price, currency, created_by)
      VALUES 
        ($1, $2, $3, $4, $5)
      RETURNING *
    `;

    const values = [
      scheme_id,
      service_id,
      tariff_price,
      currency || 'INR',
      created_by || null
    ];

    const result = await client.query(query, values);

    res.status(201).json({
      success: true,
      message: 'Scheme tariff created successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error creating scheme tariff:', error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Invalid scheme_id, service_id, or created_by reference'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to create scheme tariff',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get all scheme tariffs
export const getAllSchemeTariffs = async (req, res) => {
  const client = await pool.connect();
  try {
    const query = `
      SELECT 
        st.*,
        sm.scheme_name,
        sim.service_name,
        CONCAT_WS(' ', e.first_name, e.last_name) as created_by_name
      FROM scheme_tariff st
      LEFT JOIN scheme_master sm ON st.scheme_id = sm.scheme_id
      LEFT JOIN service_item_mapping sim ON st.service_id = sim.service_id
      LEFT JOIN employees e ON st.created_by = e.employee_id
      ORDER BY st.tariff_id DESC
    `;

    const result = await client.query(query);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching scheme tariffs:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch scheme tariffs',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get scheme tariff by ID
export const getSchemeTariffById = async (req, res) => {
  const client = await pool.connect();
  try {
    const { tariff_id } = req.params;

    const query = `
      SELECT 
        st.*,
        sm.scheme_name,
        sim.service_name,
        CONCAT_WS(' ', e.first_name, e.last_name) as created_by_name
      FROM scheme_tariff st
      LEFT JOIN scheme_master sm ON st.scheme_id = sm.scheme_id
      LEFT JOIN service_item_mapping sim ON st.service_id = sim.service_id
      LEFT JOIN employees e ON st.created_by = e.employee_id
      WHERE st.tariff_id = $1
    `;

    const result = await client.query(query, [tariff_id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scheme tariff not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error fetching scheme tariff:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch scheme tariff',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Update scheme tariff
export const updateSchemeTariff = async (req, res) => {
  const client = await pool.connect();
  try {
    const { tariff_id } = req.params;
    const { scheme_id, service_id, tariff_price, currency } = req.body;

    // Check if tariff exists
    const checkQuery = 'SELECT * FROM scheme_tariff WHERE tariff_id = $1';
    const checkResult = await client.query(checkQuery, [tariff_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scheme tariff not found'
      });
    }

    // Build dynamic update query
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (scheme_id !== undefined) {
      updates.push(`scheme_id = $${paramCount++}`);
      values.push(scheme_id);
    }
    if (service_id !== undefined) {
      updates.push(`service_id = $${paramCount++}`);
      values.push(service_id);
    }
    if (tariff_price !== undefined) {
      updates.push(`tariff_price = $${paramCount++}`);
      values.push(tariff_price);
    }
    if (currency !== undefined) {
      updates.push(`currency = $${paramCount++}`);
      values.push(currency);
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    values.push(tariff_id);
    const query = `
      UPDATE scheme_tariff 
      SET ${updates.join(', ')}
      WHERE tariff_id = $${paramCount}
      RETURNING *
    `;

    const result = await client.query(query, values);

    res.status(200).json({
      success: true,
      message: 'Scheme tariff updated successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error updating scheme tariff:', error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Invalid scheme_id or service_id reference'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Failed to update scheme tariff',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Delete scheme tariff
export const deleteSchemeTariff = async (req, res) => {
  const client = await pool.connect();
  try {
    const { tariff_id } = req.params;

    // Check if tariff exists
    const checkQuery = 'SELECT * FROM scheme_tariff WHERE tariff_id = $1';
    const checkResult = await client.query(checkQuery, [tariff_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Scheme tariff not found'
      });
    }

    const query = 'DELETE FROM scheme_tariff WHERE tariff_id = $1 RETURNING *';
    const result = await client.query(query, [tariff_id]);

    res.status(200).json({
      success: true,
      message: 'Scheme tariff deleted successfully',
      data: result.rows[0]
    });
  } catch (error) {
    console.error('Error deleting scheme tariff:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to delete scheme tariff',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get tariffs by scheme_id
export const getTariffsBySchemeId = async (req, res) => {
  const client = await pool.connect();
  try {
    const { scheme_id } = req.params;

    const query = `
      SELECT 
        st.*,
        sm.scheme_name,
        sim.service_name,
        CONCAT_WS(' ', e.first_name, e.last_name) as created_by_name
      FROM scheme_tariff st
      LEFT JOIN scheme_master sm ON st.scheme_id = sm.scheme_id
      LEFT JOIN service_item_mapping sim ON st.service_id = sim.service_id
      LEFT JOIN employees e ON st.created_by = e.employee_id
      WHERE st.scheme_id = $1
      ORDER BY st.tariff_id DESC
    `;

    const result = await client.query(query, [scheme_id]);

    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows
    });
  } catch (error) {
    console.error('Error fetching tariffs by scheme:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch tariffs by scheme',
      error: error.message
    });
  } finally {
    client.release();
  }
};