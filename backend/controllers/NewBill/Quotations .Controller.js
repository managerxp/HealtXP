import pool from '../../config/database.js';

//craete quotation
export const createQuotation = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      patient_id,
      hospital_id,
      umr_number,
      items, // Array of items: [{ service_id, service_name, quantity, unit_price }]
      created_by
    } = req.body;

    // Validate required fields
    if (!patient_id) {
      return res.status(400).json({
        success: false,
        message: 'patient_id is required'
      });
    }

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one quotation item is required'
      });
    }

    // Validate items
    for (const item of items) {
      if (!item.service_name) {
        return res.status(400).json({
          success: false,
          message: 'Each item must have a service_name'
        });
      }
      if (!item.quantity || item.quantity <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Each item must have a valid quantity'
        });
      }
      if (!item.unit_price || item.unit_price < 0) {
        return res.status(400).json({
          success: false,
          message: 'Each item must have a valid unit_price'
        });
      }
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate patient exists
    const patientCheck = await client.query(
      'SELECT patient_id, first_name, last_name, umr_no FROM patients WHERE patient_id = $1',
      [patient_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    const patient = patientCheck.rows[0];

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

    // If UMR is provided, validate it's correct for this patient
    if (umr_number) {
      const umrCheck = await client.query(
        'SELECT umr_no FROM patients WHERE patient_id = $1 AND umr_no = $2',
        [patient_id, umr_number]
      );

      if (umrCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: 'UMR number does not match the patient'
        });
      }
    }

    // Use patient's UMR if not provided
    const finalUmrNumber = umr_number || patient.umr_no;

    // Get current date for ID generation
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const year = String(today.getFullYear()).slice(-2);
    const dateStr = day + month + year; // Format: DDMMYY

    // Get max sequence for today - using id field instead of quotation_number
    const maxSequenceResult = await client.query(
      `SELECT MAX(CAST(SUBSTRING(id FROM '-(\\d{4})$') AS INTEGER)) as max_seq
       FROM billing_quotation 
       WHERE DATE(quotation_date) = CURRENT_DATE 
       AND hospital_id = $1
       AND id LIKE $2`,
      [hospital_id, `QUA-${hospital_id}-${dateStr}-%`]
    );
    
    let sequence = 1;
    if (maxSequenceResult.rows[0].max_seq) {
      sequence = parseInt(maxSequenceResult.rows[0].max_seq) + 1;
    }
    
    // Format sequence with 4 digits (0001, 0002, etc.)
    const sequenceStr = String(sequence).padStart(4, '0');
    
    // Generate quotation ID in format: QUA-DDMMYY-SEQUENCE
    // Example: QUA-260813-0001
    const quotation_id = `QUA-${hospital_id}-${dateStr}-${sequenceStr}`;

    // Generate quotation number (can be same as ID or different format)
    const quotation_number = quotation_id;

    // Calculate total amount
    const total_amount = items.reduce((sum, item) => {
      const total = parseFloat(item.quantity) * parseFloat(item.unit_price);
      return sum + total;
    }, 0);

    // Insert quotation
    const quotationQuery = `
      INSERT INTO billing_quotation (
        id,
        patient_id,
        hospital_id,
        umr_number,
        quotation_number,
        quotation_date,
        total_amount,
        final_amount,
        is_approved,
        created_by,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const quotationValues = [
      quotation_id,
      patient_id,
      hospital_id,
      finalUmrNumber || null,
      quotation_number,
      new Date(),
      total_amount,
      total_amount, // Initially final_amount = total_amount (no discount yet)
      false, // is_approved = false by default
      created_by || null
    ];

    const quotationResult = await client.query(quotationQuery, quotationValues);
    const newQuotation = quotationResult.rows[0];

    // Insert quotation items
    const insertedItems = [];

    for (const item of items) {
      const total_price = parseFloat(item.quantity) * parseFloat(item.unit_price);
      
      const itemQuery = `
        INSERT INTO billing_quotation_items (
          quotation_id,
          service_id,
          service_name,
          quantity,
          unit_price,
          total_price,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *
      `;

      const itemValues = [
        quotation_id,
        item.service_id || null,
        item.service_name,
        parseInt(item.quantity),
        parseFloat(item.unit_price),
        total_price
      ];

      const itemResult = await client.query(itemQuery, itemValues);
      insertedItems.push(itemResult.rows[0]);
    }

    // Commit transaction
    await client.query('COMMIT');

    // Fetch the complete quotation with items
    const completeQuotation = {
      ...newQuotation,
      items: insertedItems,
      patient_name: `${patient.first_name} ${patient.last_name}`
    };

    return res.status(201).json({
      success: true,
      message: 'Quotation created successfully',
      data: completeQuotation
    });

  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('Error creating quotation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create quotation',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};

//display quotation
export const getQuotations = async (req, res) => {
  try {
    const { 
      hospital_id, 
      patient_id, 
      quotation_id,
      is_approved,
      start_date, 
      end_date,
      search,
      limit = 50,
      offset = 0
    } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const client = await pool.connect();
    
    try {
      // Build WHERE clause
      let conditions = ['bq.hospital_id = $1'];
      let values = [hospital_id];
      let paramIndex = 2;

      // Filter by patient_id
      if (patient_id) {
        conditions.push(`bq.patient_id = $${paramIndex}`);
        values.push(patient_id);
        paramIndex++;
      }

      // Filter by quotation_id
      if (quotation_id) {
        conditions.push(`bq.id = $${paramIndex}`);
        values.push(quotation_id);
        paramIndex++;
      }

      // Filter by approval status
      if (is_approved !== undefined && is_approved !== null) {
        conditions.push(`bq.is_approved = $${paramIndex}`);
        values.push(is_approved === 'true' || is_approved === true);
        paramIndex++;
      }

      // Date range filter
      if (start_date && end_date) {
        conditions.push(`DATE(bq.quotation_date) BETWEEN $${paramIndex} AND $${paramIndex + 1}`);
        values.push(start_date, end_date);
        paramIndex += 2;
      } else if (start_date) {
        conditions.push(`DATE(bq.quotation_date) >= $${paramIndex}`);
        values.push(start_date);
        paramIndex++;
      } else if (end_date) {
        conditions.push(`DATE(bq.quotation_date) <= $${paramIndex}`);
        values.push(end_date);
        paramIndex++;
      }

      // Search by quotation_number, patient name, or UMR
      if (search) {
        conditions.push(`
          (bq.quotation_number ILIKE $${paramIndex} OR 
           bq.umr_number ILIKE $${paramIndex} OR 
           p.first_name ILIKE $${paramIndex} OR 
           p.last_name ILIKE $${paramIndex})
        `);
        values.push(`%${search}%`);
        paramIndex++;
      }

      const whereClause = conditions.join(' AND ');

      // Get total count
      const countQuery = `
        SELECT COUNT(DISTINCT bq.id) as total
        FROM billing_quotation bq
        INNER JOIN patients p ON bq.patient_id = p.patient_id
        WHERE ${whereClause}
      `;

      const filterValues = [...values];
      const countResult = await client.query(countQuery, filterValues);
      const totalCount = parseInt(countResult.rows[0].total);

      // Get paginated quotations with items
      const quotationsQuery = `
        SELECT 
          bq.id,
          bq.patient_id,
          bq.hospital_id,
          bq.umr_number,
          bq.quotation_number,
          bq.quotation_date,
          bq.total_amount,
          bq.final_amount,
          bq.is_approved,
          bq.created_by,
          bq.created_at,
          bq.updated_by,
          bq.updated_at,
          -- Patient details
          p.first_name as patient_first_name,
          p.last_name as patient_last_name,
          CONCAT(p.first_name, ' ', p.last_name) as patient_name,
          -- Created by employee
          e.first_name as created_by_first_name,
          e.last_name as created_by_last_name,
          CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
          -- Quotation Items (aggregated as JSON)
          COALESCE(
            json_agg(
              json_build_object(
                'id', bqi.id,
                'service_id', bqi.service_id,
                'service_name', bqi.service_name,
                'quantity', bqi.quantity,
                'unit_price', bqi.unit_price,
                'total_price', bqi.total_price,
                'created_at', bqi.created_at
              )
            ) FILTER (WHERE bqi.id IS NOT NULL),
            '[]'
          ) as items
        FROM billing_quotation bq
        INNER JOIN patients p ON bq.patient_id = p.patient_id
        LEFT JOIN employees e ON bq.created_by = e.employee_id
        LEFT JOIN billing_quotation_items bqi ON bq.id = bqi.quotation_id
        WHERE ${whereClause}
        GROUP BY 
          bq.id, 
          bq.patient_id,
          bq.hospital_id,
          bq.umr_number,
          bq.quotation_number,
          bq.quotation_date,
          bq.total_amount,
          bq.final_amount,
          bq.is_approved,
          bq.created_by,
          bq.created_at,
          bq.updated_by,
          bq.updated_at,
          p.first_name, 
          p.last_name,
          e.first_name, 
          e.last_name
        ORDER BY bq.created_at DESC
        LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
      `;

      const queryValues = [...filterValues, parseInt(limit), parseInt(offset)];

      const result = await client.query(quotationsQuery, queryValues);

      // Calculate summary statistics
      const summary = {
        total_quotations: totalCount,
        total_amount: result.rows.reduce((sum, row) => sum + parseFloat(row.total_amount || 0), 0),
        total_items: result.rows.reduce((sum, row) => sum + (row.items ? row.items.length : 0), 0),
        approved_count: result.rows.filter(row => row.is_approved).length,
        pending_count: result.rows.filter(row => !row.is_approved).length,
        unique_patients: new Set(result.rows.map(row => row.patient_id)).size
      };

      res.status(200).json({
        success: true,
        message: 'Quotations retrieved successfully',
        summary: summary,
        pagination: {
          total: totalCount,
          limit: parseInt(limit),
          offset: parseInt(offset),
          pages: Math.ceil(totalCount / parseInt(limit))
        },
        count: result.rows.length,
        data: result.rows
      });

    } catch (error) {
      console.error('Error fetching quotations:', error);
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error in getQuotations:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching quotations',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};