import pool from '../config/database.js'
import multer from 'multer';
import path from 'path';
import fs from 'fs';

// Multer configuration for investigation results
const investigationStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = 'uploads/investigations/';
    // Create directory if it doesn't exist
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    // Generate unique filename
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, 'investigation-' + uniqueSuffix + path.extname(file.originalname));
  }
});

// File filter for investigation results
const investigationFileFilter = (req, file, cb) => {
  // Allow images and PDFs
  if (file.mimetype.startsWith('image/') || file.mimetype === 'application/pdf') {
    cb(null, true);
  } else {
    cb(new Error('Only image and PDF files are allowed!'), false);
  }
};

export const uploadInvestigationResult = multer({
  storage: investigationStorage,
  fileFilter: investigationFileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  }
});

// Create new investigation order
export const createInvestigationOrder = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      visit_id,
      patient_id,
      test_type,
      test_name,
      priority,
      status = 'ordered',
      ordered_by,
      assigned_to = null,
      notes = null,
      test_id,
      hospital_id,
      umr_no
    } = req.body;

    console.log('Creating investigation order with data:', req.body);

    // Validate required fields
    if (!visit_id || !patient_id || !test_type || !test_name || !ordered_by || !test_id || !hospital_id) {
      await client.query('ROLLBACK');
      const missingFields = [];
      if (!visit_id) missingFields.push('visit_id');
      if (!patient_id) missingFields.push('patient_id');
      if (!test_type) missingFields.push('test_type');
      if (!test_name) missingFields.push('test_name');
      if (!ordered_by) missingFields.push('ordered_by');
      if (!test_id) missingFields.push('test_id');
      if (!hospital_id) missingFields.push('hospital_id');  
      
      return res.status(400).json({
        success: false,
        message: 'Missing required fields: ' + missingFields.join(', ')
      });
    }

    // Step 1: Map frontend test_type to database service_type
    let serviceType = test_type;
    const typeMappings = {
      'lab': 'labtest',
      'xray': 'xray',
      'ct_scan': 'ct_scan',
      'mri': 'mri',
      'ecg': 'ecg'
    };
    
    if (typeMappings[test_type]) {
      serviceType = typeMappings[test_type];
    }

    console.log('Mapped test_type:', test_type, 'to service_type:', serviceType);

    // Step 2: Check if test_id exists in master_lab_tests (for lab tests)
    if (test_type === 'lab') {
      const labTestCheck = await client.query(
        'SELECT test_id, test_name FROM master_lab_tests WHERE test_id = $1',
        [test_id]
      );
      
      if (labTestCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Test ID ${test_id} not found in master lab tests`
        });
      }
      console.log('Lab test verified:', labTestCheck.rows[0].test_name);
    }

    // Step 3: Find service mapping for the test
    const serviceMappingQuery = `
      SELECT service_id, price, currency, tax_id, service_name
      FROM service_item_mapping 
      WHERE service_type = $1 
      AND service_ref_id = $2
      AND hospital_id = $3
      AND is_active = true
    `;
    
    console.log('Looking for service mapping with:', { serviceType, test_id, hospital_id });
    
    const serviceMappingResult = await client.query(serviceMappingQuery, [serviceType, test_id, hospital_id]);
    
    if (serviceMappingResult.rows.length === 0) {
      const allMappings = await client.query(
        'SELECT service_type, service_ref_id, hospital_id FROM service_item_mapping WHERE is_active = true'
      );
      console.log('Available service mappings:', allMappings.rows);
      
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `No active service mapping found for ${test_type} test with ID: ${test_id} in hospital: ${hospital_id}`,
        details: {
          requested_service_type: serviceType,
          requested_service_ref_id: test_id,
          requested_hospital_id: hospital_id,
          available_mappings: allMappings.rows
        }
      });
    }
    
    const service_id = serviceMappingResult.rows[0].service_id;
    const service_price = serviceMappingResult.rows[0].price;
    const service_currency = serviceMappingResult.rows[0].currency || 'INR';
    const tax_id = serviceMappingResult.rows[0].tax_id;
    const service_name = serviceMappingResult.rows[0].service_name;
    
    console.log('Service mapping found:', {
      service_id,
      service_price,
      service_currency,
      tax_id,
      service_name
    });

    // Step 4: Check for existing unpaid invoice for this visit
    let invoice_id = null;
    let invoice_number = null;
    let isNewInvoice = false;

    const existingInvoiceQuery = `
      SELECT id, invoice_number, total_amount, is_paid 
      FROM billing_invoice 
      WHERE visits_id = $1 AND hospital_id = $2 AND is_paid = false
      ORDER BY created_at DESC LIMIT 1
    `;

    const existingInvoiceResult = await client.query(existingInvoiceQuery, [visit_id, hospital_id]);

    if (existingInvoiceResult.rows.length > 0) {
      // Use existing unpaid invoice
      invoice_id = existingInvoiceResult.rows[0].id;
      invoice_number = existingInvoiceResult.rows[0].invoice_number;
      console.log('Using existing unpaid invoice:', invoice_number);
    } else {
      // Create new invoice
      isNewInvoice = true;
      
      // Generate invoice number
      const invoiceDate = new Date();
      const invYear = invoiceDate.getFullYear().toString().slice(-2);
      const invMonth = String(invoiceDate.getMonth() + 1).padStart(2, '0');
      const invDay = String(invoiceDate.getDate()).padStart(2, '0');
      
      const invoiceCountResult = await client.query(`
        SELECT COUNT(*) as invoice_count 
        FROM billing_invoice 
        WHERE DATE(invoice_date) = CURRENT_DATE AND hospital_id = $1
      `, [hospital_id]);
      
      const invoiceCount = parseInt(invoiceCountResult.rows[0].invoice_count) + 1;
      const invoiceSeq = String(invoiceCount).padStart(4, '0');
      invoice_number = `INV-${invYear}${invMonth}${invDay}-${invoiceSeq}`;

      // Create new invoice
      const newInvoiceResult = await client.query(`
        INSERT INTO billing_invoice (
          patient_id,
          hospital_id,
          visits_id,
          umr_number,
          invoice_number,
          invoice_date,
          total_amount,
          is_paid,
          created_by,
          created_at,
          updated_by,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, $6, $7, $8, CURRENT_TIMESTAMP, $9, CURRENT_TIMESTAMP
        ) RETURNING id, invoice_number
      `, [patient_id, hospital_id, visit_id, umr_no, invoice_number, 0, false, ordered_by, ordered_by]);

      invoice_id = newInvoiceResult.rows[0].id;
      invoice_number = newInvoiceResult.rows[0].invoice_number;
      console.log('Created new invoice:', invoice_number);
    }

    // Step 5: Insert invoice item for this test
    const invoiceItemResult = await client.query(`
      INSERT INTO billing_invoice_items (
        invoice_id,
        service_id,
        service_name,
        quantity,
        unit_price,
        total_price,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING id
    `, [invoice_id, service_id, service_name, 1, service_price, service_price]);

    console.log('Invoice item created:', invoiceItemResult.rows[0].id);

    // Step 6: Update invoice total amount
    const updateTotalQuery = `
      UPDATE billing_invoice 
      SET total_amount = total_amount + $1, updated_at = CURRENT_TIMESTAMP
      WHERE id = $2
      RETURNING total_amount
    `;
    
    const updateTotalResult = await client.query(updateTotalQuery, [service_price, invoice_id]);
    console.log('Invoice total updated:', updateTotalResult.rows[0].total_amount);

    // Step 7: Insert investigation order with invoice_id
    const investigationQuery = `
      INSERT INTO investigation_orders (
        hospital_id,
        test_id,
        casesheet_id,
        patient_id,
        visit_id,
        invoice_id,
        umr_no,
        test_type,
        test_name,
        priority,
        status,
        ordered_by,
        assigned_to,
        notes,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const investigationValues = [
      hospital_id,
      test_id,
      null, // casesheet_id - set to null since we're using visit_id
      patient_id,
      visit_id,
      invoice_number, // Store invoice_number as invoice_id
      umr_no,
      test_type,
      test_name,
      priority,
      status,
      ordered_by,
      assigned_to,
      notes
    ];

    const investigationResult = await client.query(investigationQuery, investigationValues);
    const investigationOrder = investigationResult.rows[0];
    console.log('Investigation order created:', investigationOrder.order_id);

    // Step 8: Insert into service_consumed
    let serviceConsumedRecord = null;
    try {
      const serviceConsumedQuery = `
        INSERT INTO service_consumed (
          service_id,
          patient_id,
          casesheet_id,
          price,
          currency,
          hospital_id
        ) VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `;
      
      const serviceConsumedValues = [
        service_id,
        patient_id,
        null, // casesheet_id - set to null
        service_price,
        service_currency,
        hospital_id
      ];
      
      const serviceConsumedResult = await client.query(serviceConsumedQuery, serviceConsumedValues);
      serviceConsumedRecord = serviceConsumedResult.rows[0];
      console.log('Service consumed created:', serviceConsumedRecord.service_consumed_id);
    } catch (serviceError) {
      console.error('Error inserting into service_consumed:', serviceError);
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Failed to create service consumption record',
        error: serviceError.message,
        constraint: serviceError.constraint
      });
    }
    
    // Step 9: Create patient encounter
    const encounterQuery = `
      INSERT INTO patient_encounters (
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by,
        hospital_id
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    
    const encounterDetails = {
      encounter_type: 'investigation order',
      investigation_order_id: investigationOrder.order_id,
      test_type: test_type,
      test_name: test_name,
      test_id: test_id,
      priority: priority,
      status: status,
      special_instructions: notes,
      ordered_by: ordered_by,
      assigned_to: assigned_to,
      service_consumed_id: serviceConsumedRecord.service_consumed_id,
      service_id: service_id,
      price: service_price,
      currency: service_currency,
      tax_id: tax_id,
      invoice_id: invoice_id,
      invoice_number: invoice_number,
      visit_id: visit_id,
      hospital_id: hospital_id,
      timestamp: new Date().toISOString()
    };
    
    const encounterValues = [
      patient_id,
      null, // casesheet_id - set to null
      'investigation order',
      encounterDetails,
      ordered_by,
      hospital_id
    ];
    
    const encounterResult = await client.query(encounterQuery, encounterValues);
    console.log('Patient encounter created:', encounterResult.rows[0].encounter_id);
    
    await client.query('COMMIT');
    
    const response = {
      success: true,
      message: isNewInvoice ? 'Investigation order created with new invoice' : 'Investigation order added to existing invoice',
      data: {
        investigation_order: investigationOrder,
        patient_encounter: encounterResult.rows[0],
        service_consumed: serviceConsumedRecord,
        invoice: {
          invoice_id: invoice_id,
          invoice_number: invoice_number,
          is_new: isNewInvoice,
          total_amount: updateTotalResult.rows[0].total_amount,
          invoice_item_id: invoiceItemResult.rows[0].id
        }
      }
    };
    
    res.status(201).json(response);

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating investigation order:', error);
    
    let statusCode = 500;
    let errorMessage = 'Internal server error';
    
    if (error.code === '23503') {
      statusCode = 400;
      errorMessage = 'Invalid reference data';
    } else if (error.code === '23505') {
      statusCode = 409;
      errorMessage = 'Duplicate entry';
    }
    
    res.status(statusCode).json({
      success: false,
      message: errorMessage,
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};

// Get all investigation orders with optional filters
export const getAllInvestigationOrders = async (req, res) => {
  try {
    const {
      patient_id,
      casesheet_id,
      test_type,
      status,
      ordered_by,
      page = 1,
      limit = 10
    } = req.query;

    let baseQuery = `
      SELECT 
        io.*,
        p.first_name || ' ' || p.last_name as patient_name,
        e.first_name || ' ' || e.last_name as doctor_name
      FROM investigation_orders io
      LEFT JOIN patients p ON io.patient_id = p.patient_id
      LEFT JOIN employees e ON io.ordered_by = e.employee_id
      WHERE 1=1
    `;
    
    const queryParams = [];
    let paramCount = 0;

    // Add filters
    if (patient_id) {
      paramCount++;
      baseQuery += ` AND io.patient_id = $${paramCount}`;
      queryParams.push(patient_id);
    }

    if (casesheet_id) {
      paramCount++;
      baseQuery += ` AND io.casesheet_id = $${paramCount}`;
      queryParams.push(casesheet_id);
    }

    if (test_type) {
      paramCount++;
      baseQuery += ` AND io.test_type = $${paramCount}`;
      queryParams.push(test_type);
    }

    if (status) {
      paramCount++;
      baseQuery += ` AND io.status = $${paramCount}`;
      queryParams.push(status);
    }

    if (ordered_by) {
      paramCount++;
      baseQuery += ` AND io.ordered_by = $${paramCount}`;
      queryParams.push(ordered_by);
    }

    // Add ordering
    baseQuery += ` ORDER BY io.created_at DESC`;

    // Add pagination
    const offset = (page - 1) * limit;
    paramCount++;
    baseQuery += ` LIMIT $${paramCount}`;
    queryParams.push(limit);
    
    paramCount++;
    baseQuery += ` OFFSET $${paramCount}`;
    queryParams.push(offset);

    const result = await pool.query(baseQuery, queryParams);

    // Get total count for pagination
    let countQuery = `SELECT COUNT(*) FROM investigation_orders WHERE 1=1`;
    const countParams = [];
    let countParamCount = 0;

    if (patient_id) {
      countParamCount++;
      countQuery += ` AND patient_id = $${countParamCount}`;
      countParams.push(patient_id);
    }

    if (casesheet_id) {
      countParamCount++;
      countQuery += ` AND casesheet_id = $${countParamCount}`;
      countParams.push(casesheet_id);
    }

    if (test_type) {
      countParamCount++;
      countQuery += ` AND test_type = $${countParamCount}`;
      countParams.push(test_type);
    }

    if (status) {
      countParamCount++;
      countQuery += ` AND status = $${countParamCount}`;
      countParams.push(status);
    }

    const countResult = await pool.query(countQuery, countParams);
    const totalCount = parseInt(countResult.rows[0].count);
    const totalPages = Math.ceil(totalCount / limit);

    res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        currentPage: parseInt(page),
        totalPages,
        totalCount,
        hasNext: page < totalPages,
        hasPrev: page > 1
      }
    });

  } catch (error) {
    console.error('Error fetching investigation orders:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Get investigation order by ID
export const getInvestigationOrderById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT 
        io.*,
        p.first_name || ' ' || p.last_name as patient_name,
        p.patient_id,
        p.gender,
        p.date_of_birth,
        p.blood_group,
        e.first_name || ' ' || e.last_name as doctor_name,
        e.designation,
        cs.chief_complaint
      FROM investigation_orders io
      LEFT JOIN patients p ON io.patient_id = p.patient_id
      LEFT JOIN employees e ON io.ordered_by = e.employee_id
      LEFT JOIN casesheets cs ON io.casesheet_id = cs.casesheet_id
      WHERE io.order_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Investigation order not found'
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching investigation order:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Update investigation order
export const updateInvestigationOrder = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;
    const {
      test_type,
      test_name,
      priority,
      status,
      assigned_to,
      notes,
      result_text,
      result_file_url,
      completed_at
    } = req.body;

    // Check if investigation order exists
    const checkQuery = 'SELECT * FROM investigation_orders WHERE order_id = $1';
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Investigation order not found'
      });
    }

    // Build dynamic update query
    const updateFields = [];
    const values = [];
    let paramCount = 0;

    if (test_type !== undefined) {
      paramCount++;
      updateFields.push(`test_type = $${paramCount}`);
      values.push(test_type);
    }

    if (test_name !== undefined) {
      paramCount++;
      updateFields.push(`test_name = $${paramCount}`);
      values.push(test_name);
    }

    if (priority !== undefined) {
      paramCount++;
      updateFields.push(`priority = $${paramCount}`);
      values.push(priority);
    }

    if (status !== undefined) {
      paramCount++;
      updateFields.push(`status = $${paramCount}`);
      values.push(status);
    }

    if (assigned_to !== undefined) {
      paramCount++;
      updateFields.push(`assigned_to = $${paramCount}`);
      values.push(assigned_to);
    }

    if (notes !== undefined) {
      paramCount++;
      updateFields.push(`notes = $${paramCount}`);
      values.push(notes);
    }

    if (result_text !== undefined) {
      paramCount++;
      updateFields.push(`result_text = $${paramCount}`);
      values.push(result_text);
    }

    if (result_file_url !== undefined) {
      paramCount++;
      updateFields.push(`result_file_url = $${paramCount}`);
      values.push(result_file_url);
    }

    if (completed_at !== undefined) {
      paramCount++;
      updateFields.push(`completed_at = $${paramCount}`);
      values.push(completed_at);
    }

    if (updateFields.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'No fields to update'
      });
    }

    paramCount++;
    updateFields.push(`updated_at = CURRENT_TIMESTAMP`);
    values.push(id);

    const updateQuery = `
      UPDATE investigation_orders 
      SET ${updateFields.join(', ')}
      WHERE order_id = $${paramCount}
      RETURNING *
    `;

    const result = await client.query(updateQuery, values);
    
    await client.query('COMMIT');
    
    res.status(200).json({
      success: true,
      message: 'Investigation order updated successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating investigation order:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// Get investigation orders by patient ID
export const getInvestigationOrdersByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { status, test_type } = req.query;

    let query = `
      SELECT 
        io.*,
        e.first_name || ' ' || e.last_name as doctor_name,
        e.designation
      FROM investigation_orders io
      LEFT JOIN employees e ON io.ordered_by = e.employee_id
      WHERE io.patient_id = $1
    `;
    
    const queryParams = [patientId];
    let paramCount = 1;

    if (status) {
      paramCount++;
      query += ` AND io.status = $${paramCount}`;
      queryParams.push(status);
    }

    if (test_type) {
      paramCount++;
      query += ` AND io.test_type = $${paramCount}`;
      queryParams.push(test_type);
    }

    query += ` ORDER BY io.created_at DESC`;

    const result = await pool.query(query, queryParams);

    res.status(200).json({
      success: true,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching patient investigation orders:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

// Delete investigation order (soft delete - update status)
export const deleteInvestigationOrder = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const { id } = req.params;

    // Check if investigation order exists
    const checkQuery = 'SELECT * FROM investigation_orders WHERE order_id = $1';
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Investigation order not found'
      });
    }

    // Delete the investigation order completely
    const deleteQuery = `
      DELETE FROM investigation_orders 
      WHERE order_id = $1
      RETURNING *
    `;

    const result = await client.query(deleteQuery, [id]);
    
    await client.query('COMMIT');
    
    res.status(200).json({
      success: true,
      message: 'Investigation order deleted successfully',
      data: result.rows[0]
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting investigation order:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get investigation by casesheet id
export const getInvestigationByCasesheetId = async (req, res) => {
  try {
    const { casesheetId } = req.params;
    const { status, test_type } = req.query;

    let query = `
      SELECT 
        io.*,
        p.first_name || ' ' || p.last_name as patient_name,
        p.patient_id,
        e.first_name || ' ' || e.last_name as doctor_name,
        e.designation as doctor_designation
      FROM investigation_orders io
      LEFT JOIN patients p ON io.patient_id = p.patient_id
      LEFT JOIN employees e ON io.ordered_by = e.employee_id
      WHERE io.casesheet_id = $1
    `;
    
    const queryParams = [casesheetId];
    let paramCount = 1;
    if (status) {
      paramCount++;
      query += ` AND io.status = $${paramCount}`;
      queryParams.push(status);
    }
    if (test_type) {
      paramCount++;
      query += ` AND io.test_type = $${paramCount}`;
      queryParams.push(test_type);
    }
    query += ` ORDER BY io.created_at DESC`;

    const result = await pool.query(query, queryParams);
    res.status(200).json({
      success: true,
      data: result.rows
    });
  }
  catch (error) {
    console.error('Error fetching investigation orders by casesheet ID:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

//update a result
export const updateInvestigationResult = async (req, res) => {  
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    const { id } = req.params;
    const {
      result_text,
      result_file_url, // Get file URL from request body
      completed_at = new Date()
    } = req.body;

    // Handle file upload - if file exists in this request, use it
    let final_file_url = result_file_url; // Use the URL from body first
    if (req.file) {
      final_file_url = `/uploads/investigations/${req.file.filename}`;
    }

    console.log('File URL being saved:', final_file_url); // Debug log

    // Check if investigation order exists
    const checkQuery = 'SELECT * FROM investigation_orders WHERE order_id = $1';
    const checkResult = await client.query(checkQuery, [id]);
    
    if (checkResult.rows.length === 0) {
      await client.query('ROLLBACK');
      // Delete uploaded file if order doesn't exist
      if (req.file) {
        fs.unlink(req.file.path, (err) => {
          if (err) console.error('Error deleting file:', err);
        });
      }
      return res.status(404).json({
        success: false,
        message: 'Investigation order not found'
      });
    }

    // Handle result_text as JSON
    let finalResultText = result_text;
    
    // If it looks like JSON, try to validate it
    if (result_text && result_text.trim().startsWith('{')) {
      try {
        JSON.parse(result_text);
        // If it parses successfully, it's valid JSON
      } catch (e) {
        // If it's invalid JSON, convert to plain text
        console.warn('Invalid JSON detected, converting to text:', e.message);
        finalResultText = `Invalid JSON format: ${result_text.substring(0, 100)}...`;
      }
    }

    // Update the result fields - Fixed: Removed $3 from values array since status is hardcoded
    const updateQuery = `
      UPDATE investigation_orders
      SET result_text = $1,
          result_file_url = $2,
          status = 'completed',
          completed_at = $3,
          updated_at = CURRENT_TIMESTAMP
      WHERE order_id = $4
      RETURNING *
    `;
    const values = [finalResultText, final_file_url, completed_at, id];
    const result = await client.query(updateQuery, values);
    
    await client.query('COMMIT');
    
    res.status(200).json({
      success: true,
      message: 'Investigation result updated successfully',
      data: result.rows[0]
    });
  }
  catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating investigation result:', error);
    
    // Delete uploaded file if transaction fails
    if (req.file) {
      fs.unlink(req.file.path, (err) => {
        if (err) console.error('Error deleting file:', err);
      });
    }
    
    // More specific error handling
    if (error.code === '22P02') {
      return res.status(400).json({
        success: false,
        message: 'Invalid data format. Please check your input.',
        error: 'JSON parsing error'
      });
    }
    
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  } finally {
    client.release();
  }
};

//get investigation order by test_type and status
export const getInvestigationByTypeAndStatus = async (req, res) => {
  try {
    const { test_type, status, hospital_id, visit_id, patient_id } = req.query;
    
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }
    
    let query = `
      SELECT
        io.*,
        p.first_name || ' ' || p.last_name as patient_name,
        p.umr_no as patient_umr,
        p.gender as patient_gender,
        p.age as patient_age,
        e.first_name || ' ' || e.last_name as doctor_name,
        e.designation as doctor_designation,
        -- Invoice Details
        bi.id as invoice_id,
        bi.invoice_number,
        bi.invoice_date,
        bi.total_amount as invoice_total_amount,
        bi.is_paid as invoice_is_paid,
        bi.created_at as invoice_created_at,
        -- Invoice Items Details (aggregated)
        COALESCE(
          json_agg(
            json_build_object(
              'invoice_item_id', bii.id,
              'service_name', bii.service_name,
              'quantity', bii.quantity,
              'unit_price', bii.unit_price,
              'total_price', bii.total_price,
              'created_at', bii.created_at
            )
          ) FILTER (WHERE bii.id IS NOT NULL),
          '[]'
        ) as invoice_items,
        -- Visit Details
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint,
        ov.umr_no as visit_umr,
        -- Test Details
        mlt.test_name as master_test_name,
        mlt.category_id as test_category_id,
        tc.category_name as test_category_name,
        -- Lab Queue - SIMPLE JOIN
        lq.queue_id,
        lq.sequence_number,
        LPAD(lq.sequence_number::TEXT, 6, '0') as formatted_sequence_number,
        lq.status as lab_queue_status,
        lq.date as lab_queue_date
      FROM investigation_orders io
      
      LEFT JOIN patients p ON io.patient_id = p.patient_id
      LEFT JOIN employees e ON io.ordered_by = e.employee_id
      LEFT JOIN billing_invoice bi ON io.invoice_id = bi.invoice_number
      LEFT JOIN billing_invoice_items bii ON bi.id = bii.invoice_id
      LEFT JOIN opd_visits ov ON io.visit_id = ov.visit_id
      LEFT JOIN master_lab_tests mlt ON io.test_id = mlt.test_id
      LEFT JOIN test_category_master tc ON mlt.category_id = tc.category_id
      LEFT JOIN lab_queue lq ON bi.invoice_number = lq.invoice_id
      
      WHERE 1=1
    `;
    
    const queryParams = [];
    let paramCount = 0;
    
    paramCount++;
    query += ` AND io.hospital_id = $${paramCount}`;
    queryParams.push(hospital_id);
    
    const statusFilter = status || 'ordered';
    paramCount++;
    query += ` AND io.status = $${paramCount}`;
    queryParams.push(statusFilter);
    
    const testTypeFilter = test_type || 'lab';
    paramCount++;
    query += ` AND io.test_type = $${paramCount}`;
    queryParams.push(testTypeFilter);
    
    if (visit_id) {
      paramCount++;
      query += ` AND io.visit_id = $${paramCount}`;
      queryParams.push(visit_id);
    }
    
    if (patient_id) {
      paramCount++;
      query += ` AND io.patient_id = $${paramCount}`;
      queryParams.push(patient_id);
    }
    
    query += ` 
      GROUP BY 
        io.order_id, 
        p.first_name, p.last_name, p.umr_no, p.gender, p.age,
        e.first_name, e.last_name, e.designation,
        bi.id, bi.invoice_number, bi.invoice_date, bi.total_amount, bi.is_paid, bi.created_at,
        ov.visit_date, ov.visit_type, ov.cheif_complaint, ov.umr_no,
        mlt.test_name, mlt.category_id, tc.category_name,
        lq.queue_id, lq.sequence_number, lq.status, lq.date
      ORDER BY io.created_at DESC
    `;
    
    const result = await pool.query(query, queryParams);
    
    const processedData = result.rows.map(row => {
      let invoiceItems = row.invoice_items;
      if (typeof invoiceItems === 'string') {
        try {
          invoiceItems = JSON.parse(invoiceItems);
        } catch {
          invoiceItems = [];
        }
      }
      
      let labQueueInfo = null;
      if (row.queue_id) {
        labQueueInfo = {
          queue_id: row.queue_id,
          sequence_number: row.sequence_number,
          formatted_sequence: row.formatted_sequence_number,
          status: row.lab_queue_status,
          created_at: row.lab_queue_date
        };
      }
      
      return {
        ...row,
        invoice_items: invoiceItems,
        invoice_details: row.invoice_id ? {
          invoice_id: row.invoice_id,
          invoice_number: row.invoice_number,
          invoice_date: row.invoice_date,
          total_amount: parseFloat(row.invoice_total_amount || 0),
          is_paid: row.invoice_is_paid,
          created_at: row.invoice_created_at,
          items_count: Array.isArray(invoiceItems) ? invoiceItems.length : 0
        } : null,
        visit_details: row.visit_id ? {
          visit_id: row.visit_id,
          visit_date: row.visit_date,
          visit_type: row.visit_type,
          cheif_complaint: row.cheif_complaint,
          umr_no: row.visit_umr
        } : null,
        test_details: row.test_id ? {
          test_id: row.test_id,
          test_name: row.master_test_name,
          category_id: row.test_category_id,
          category_name: row.test_category_name
        } : null,
        patient_details: {
          patient_id: row.patient_id,
          patient_name: row.patient_name,
          umr_no: row.patient_umr,
          gender: row.patient_gender,
          age: row.patient_age
        },
        doctor_details: {
          doctor_id: row.ordered_by,
          doctor_name: row.doctor_name,
          designation: row.doctor_designation
        },
        lab_queue: labQueueInfo
      };
    });
    
    const summary = {
      total_orders: processedData.length,
      total_invoiced: processedData.filter(row => row.invoice_id).length,
      total_paid: processedData.filter(row => row.invoice_is_paid === true).length,
      total_unpaid: processedData.filter(row => row.invoice_is_paid === false && row.invoice_id).length,
      total_amount: processedData.reduce((sum, row) => sum + (parseFloat(row.invoice_total_amount) || 0), 0),
      by_status: {
        ordered: processedData.filter(row => row.status === 'ordered').length,
        in_progress: processedData.filter(row => row.status === 'in_progress').length,
        completed: processedData.filter(row => row.status === 'completed').length,
        cancelled: processedData.filter(row => row.status === 'cancelled').length
      },
      lab_queue: {
        total_with_lab_queue: processedData.filter(row => row.lab_queue).length,
        created: processedData.filter(row => row.lab_queue?.status === 'Created').length,
        completed: processedData.filter(row => row.lab_queue?.status === 'Completed').length,
        cancelled: processedData.filter(row => row.lab_queue?.status === 'Cancelled').length
      }
    };
    
    res.status(200).json({
      success: true,
      message: 'Investigation orders retrieved successfully',
      summary: summary,
      count: processedData.length,
      data: processedData
    });
    
  } catch (error) {
    console.error('Error fetching investigation orders:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

//get invesigation apart from lab type and satus is ordered
export const getInvestigationExcludingLabType = async (req, res) => {
  try {
    const query = `
      SELECT
        io.*,
        p.first_name || ' ' || p.last_name as patient_name,
        e.first_name || ' ' || e.last_name as doctor_name
      FROM investigation_orders io
      LEFT JOIN patients p ON io.patient_id = p.patient_id
      LEFT JOIN employees e ON io.ordered_by = e.employee_id
      WHERE io.test_type <> 'lab'
        AND io.status = 'ordered'
      ORDER BY io.created_at DESC
    `;
    const result = await pool.query(query);
    res.status(200).json({
      success: true,
      data: result.rows
    });
  }
  catch (error) {
    console.error('Error fetching investigation orders excluding lab type:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};

//get completed radiology investigations
export const getInvestigationRadio = async (req, res) => {
  try {
    const query = `
      SELECT
        io.*,
        p.first_name || ' ' || p.last_name as patient_name,
        e.first_name || ' ' || e.last_name as doctor_name
      FROM investigation_orders io
      LEFT JOIN patients p ON io.patient_id = p.patient_id
      LEFT JOIN employees e ON io.ordered_by = e.employee_id
      WHERE io.test_type <> 'lab'
        AND io.status = 'completed'
      ORDER BY io.created_at DESC
    `;
    const result = await pool.query(query);
    res.status(200).json({
      success: true,
      data: result.rows
    });
  }
  catch (error) {
    console.error('Error fetching investigation orders excluding lab type:', error);
    res.status(500).json({
      success: false,
      message: 'Internal server error',
      error: error.message
    });
  }
};
