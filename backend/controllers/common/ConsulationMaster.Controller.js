import pool from '../../config/database.js';

// Create Consultation with Service Item Mapping
export const createConsultation = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const {
      emp_id,
      price,
      currency,
      remark,
      tax_id,
    } = req.body;

    // Validate required fields
    if (!emp_id || !price) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID and Price are required',
      });
    }

    // Start transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Insert into consultation_master
      const consultationQuery = `
        INSERT INTO consultation_master (emp_id, price, currency, remark, hospital_id, is_active, created_date, updated_date)
        VALUES ($1, $2, $3, $4, $5, TRUE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *;
      `;

      const consultationResult = await client.query(consultationQuery, [
        emp_id,
        price,
        currency || 'INR',
        remark || null,
        hospital_id
      ]);

      const consultation_id = consultationResult.rows[0].consultation_id;

      // Fetch employee name for service_name
      const empQuery = `SELECT first_name, last_name FROM employees WHERE employee_id = $1`;
      const empResult = await client.query(empQuery, [emp_id]);
      
      if (empResult.rows.length === 0) {
        throw new Error('Employee not found');
      }

      const employee_name = `${empResult.rows[0].first_name || ''} ${empResult.rows[0].last_name || ''}`.trim();

      // Insert into service_item_mapping
      const mappingQuery = `
        INSERT INTO service_item_mapping (
          tax_id,
          service_name,
          service_type,
          service_ref_id,
          price,
          currency,
          hospital_id,
          valid_from,
          is_active,
          created_at
        )
        VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, TRUE, CURRENT_TIMESTAMP)
        RETURNING *;
      `;

      const mappingResult = await client.query(mappingQuery, [
        tax_id || null,
        `Consultation - ${employee_name}`,
        'Consultation',
        consultation_id,
        price,
        currency || 'INR',
        hospital_id
      ]);

      await client.query('COMMIT');

      res.status(201).json({
        success: true,
        message: 'Consultation created successfully with service mapping',
        data: {
          consultation: consultationResult.rows[0],
          service_mapping: mappingResult.rows[0],
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error creating consultation:', error);
    res.status(500).json({
      success: false,
      message: 'Error creating consultation',
      error: error.message,
    });
  }
};

// Get All Consultations with Service Mapping Details
export const getAllConsultations = async (req, res) => {
  const {hospital_id} = req.query;
  try {
    const query = `
      SELECT 
        c.consultation_id,
        c.emp_id,
        COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, '') AS employee_name,
        COALESCE(e.department, '') AS department,
        c.price,
        c.currency,
        c.remark,
        c.is_active,
        c.created_date,
        c.updated_date,
        sim.service_id,
        sim.tax_id,
        tm.tax_name,
        tm.tax_code,
        tm.tax_percent,
        sim.service_name,
        sim.service_type,
        sim.is_active as service_active
      FROM consultation_master c
      LEFT JOIN employees e ON c.emp_id = e.employee_id
      LEFT JOIN service_item_mapping sim ON sim.service_ref_id = c.consultation_id AND sim.service_type = 'Consultation'
      LEFT JOIN tax_master tm ON sim.tax_id = tm.tax_id
      WHERE c.hospital_id = $1
      ORDER BY c.created_date DESC;
    `;

    const result = await pool.query(query, [hospital_id]);

    res.status(200).json({
      success: true,
      message: 'Consultations retrieved successfully',
      total: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error fetching consultations:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching consultations',
      error: error.message,
    });
  }
};

// Get Single Consultation by ID
export const getConsultationById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Consultation ID is required',
      });
    }

    const query = `
      SELECT 
        c.consultation_id,
        c.emp_id,
        COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, '') AS employee_name,
        COALESCE(e.department, '') AS department,
        c.price,
        c.currency,
        c.remark,
        c.is_active,
        c.created_date,
        c.updated_date,
        sim.service_id,
        sim.tax_id,
        tm.tax_name,
        tm.tax_code,
        tm.tax_percent,
        sim.service_name,
        sim.service_type,
        sim.is_active as service_active
      FROM consultation_master c
      LEFT JOIN employees e ON c.emp_id = e.employee_id
      LEFT JOIN service_item_mapping sim ON sim.service_ref_id = c.consultation_id AND sim.service_type = 'Consultation'
      LEFT JOIN tax_master tm ON sim.tax_id = tm.tax_id
      WHERE c.consultation_id = $1;
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Consultation not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Consultation retrieved successfully',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error fetching consultation:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching consultation',
      error: error.message,
    });
  }
};

// Update Consultation and Service Mapping
export const updateConsultation = async (req, res) => {
  try {
    const {hospital_id} = req.query;
    const { id } = req.params;
    const {
      emp_id,
      price,
      currency,
      remark,
      tax_id,
    } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Consultation ID is required',
      });
    }

    // Start transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Check if consultation exists
      const checkQuery = `SELECT * FROM consultation_master WHERE consultation_id = $1`;
      const checkResult = await client.query(checkQuery, [id]);

      if (checkResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Consultation not found',
        });
      }

      // Update consultation_master
      const updateConsultationQuery = `
        UPDATE consultation_master
        SET 
          emp_id = COALESCE($1, emp_id),
          price = COALESCE($2, price),
          currency = COALESCE($3, currency),
          remark = COALESCE($4, remark),
          updated_date = CURRENT_TIMESTAMP
        WHERE consultation_id = $5
        RETURNING *;
      `;

      const consultationResult = await client.query(updateConsultationQuery, [
        emp_id || null,
        price || null,
        currency || null,
        remark || null,
        id,
      ]);

      // Fetch employee name for service_name
      const empQuery = `SELECT first_name, last_name FROM employees WHERE employee_id = $1`;
      const empResult = await client.query(empQuery, [emp_id || checkResult.rows[0].emp_id]);
      
      const employee_name = `${empResult.rows[0]?.first_name || ''} ${empResult.rows[0]?.last_name || ''}`.trim() || 'Unknown';

      // Update or insert service_item_mapping
      const mappingCheckQuery = `
        SELECT * FROM service_item_mapping 
        WHERE service_ref_id = $1 AND service_type = 'Consultation'
      `;

      const mappingCheckResult = await client.query(mappingCheckQuery, [id]);

      let mappingResult;
      if (mappingCheckResult.rows.length > 0) {
        // Update existing mapping
        const updateMappingQuery = `
          UPDATE service_item_mapping
          SET 
            tax_id = COALESCE($1, tax_id),
            service_name = COALESCE($2, service_name),
            price = COALESCE($3, price),
            currency = COALESCE($4, currency)
          WHERE service_ref_id = $5 AND service_type = 'Consultation'
          RETURNING *;
        `;

        mappingResult = await client.query(updateMappingQuery, [
          tax_id || null,
          `Consultation - ${employee_name}`,
          price || null,
          currency || null,
          id,
        ]);
      } else {
        // Insert new mapping if not exists
        const insertMappingQuery = `
          INSERT INTO service_item_mapping (
            tax_id,
            service_name,
            service_type,
            service_ref_id,
            price,
            currency,
            hospital_id,
            valid_from,
            is_active,
            created_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, TRUE, CURRENT_TIMESTAMP)
          RETURNING *;
        `;

        mappingResult = await client.query(insertMappingQuery, [
          tax_id || null,
          `Consultation - ${employee_name}`,
          'Consultation',
          id,
          price || consultationResult.rows[0].price,
          currency || 'INR',
          hospital_id
        ]);
      }

      await client.query('COMMIT');

      res.status(200).json({
        success: true,
        message: 'Consultation updated successfully',
        data: {
          consultation: consultationResult.rows[0],
          service_mapping: mappingResult.rows[0],
        },
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error updating consultation:', error);
    res.status(500).json({
      success: false,
      message: 'Error updating consultation',
      error: error.message,
    });
  }
};

// Delete Consultation and Service Mapping
export const deleteConsultation = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Consultation ID is required',
      });
    }

    // Start transaction
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      // Check if consultation exists
      const checkQuery = `SELECT * FROM consultation_master WHERE consultation_id = $1`;
      const checkResult = await client.query(checkQuery, [id]);

      if (checkResult.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Consultation not found',
        });
      }

      // Delete from service_item_mapping
      await client.query(
        `DELETE FROM service_item_mapping 
         WHERE service_ref_id = $1 AND service_type = 'Consultation'`,
        [id]
      );

      // Delete from consultation_master
      const deleteQuery = `DELETE FROM consultation_master WHERE consultation_id = $1 RETURNING *`;
      const deleteResult = await client.query(deleteQuery, [id]);

      await client.query('COMMIT');

      res.status(200).json({
        success: true,
        message: 'Consultation and service mapping deleted successfully',
        data: deleteResult.rows[0],
      });
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error('Error deleting consultation:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting consultation',
      error: error.message,
    });
  }
};

// Get Consultations by Employee ID
export const getConsultationsByEmployee = async (req, res) => {
  try {
    const { emp_id } = req.params;

    if (!emp_id) {
      return res.status(400).json({
        success: false,
        message: 'Employee ID is required',
      });
    }

    const query = `
      SELECT 
        c.consultation_id,
        c.emp_id,
         COALESCE(e.first_name, '') || ' ' || COALESCE(e.last_name, '') AS employee_name,
         COALESCE(e.department, '') AS department,
        c.price,
        c.currency,
        c.remark,
        c.is_active,
        c.created_date,
        c.updated_date,
        sim.service_id,
        sim.tax_id,
        tm.tax_name,
        tm.tax_code,
        tm.tax_percent,
        sim.service_name,
        sim.service_type,
        sim.is_active as service_active
      FROM consultation_master c
      LEFT JOIN employees e ON c.emp_id = e.employee_id
      LEFT JOIN service_item_mapping sim ON sim.service_ref_id = c.consultation_id AND sim.service_type = 'Consultation'
      LEFT JOIN tax_master tm ON sim.tax_id = tm.tax_id
      WHERE c.emp_id = $1
      ORDER BY c.created_date DESC;
    `;

    const result = await pool.query(query, [emp_id]);

    res.status(200).json({
      success: true,
      message: 'Consultations retrieved successfully',
      total: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error fetching consultations by employee:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching consultations',
      error: error.message,
    });
  }
};
