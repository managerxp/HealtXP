import pool from '../../config/database.js';
import {
  postPatientInvoiceVoucher,
  postPatientPaymentVoucher,
} from '../../services/accounting/accountingEngine.service.js';
import { validateAndLinkExternalSurgeryItems } from '../../services/SurgeryModule/otBillingIntegration.service.js';

// Get unpaid invoices with their items
export const getUnpaidInvoices = async (req, res) => {
  try {
    const { hospital_id, patient_id, admission_id, search } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    // Build the WHERE clause
    let whereConditions = ['bi.hospital_id = $1', 'bi.is_paid = false'];
    let values = [hospital_id];
    let paramIndex = 2;

    // Filter by patient_id if provided
    if (patient_id) {
      whereConditions.push(`bi.patient_id = $${paramIndex}`);
      values.push(patient_id);
      paramIndex++;
    }

    // Filter by admission_id if provided
    if (admission_id) {
      whereConditions.push(`bi.admission_id = $${paramIndex}`);
      values.push(admission_id);
      paramIndex++;
    }

    // Search by invoice_number, umr_number, or patient name
    if (search) {
      whereConditions.push(`
        (bi.invoice_number ILIKE $${paramIndex} OR 
         bi.umr_number ILIKE $${paramIndex} OR 
         p.first_name ILIKE $${paramIndex} OR 
         p.last_name ILIKE $${paramIndex})
      `);
      values.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    // Query to get invoices with items and discount details
    const query = `
      SELECT 
        bi.id as invoice_id,
        bi.patient_id,
        bi.hospital_id,
        bi.visits_id,
        bi.umr_number,
        bi.invoice_number,
        bi.invoice_date,
        bi.total_amount,
        bi.final_amount,
        bi.is_paid,
        bi.created_by,
        bi.created_at,
        bi.updated_by,
        bi.updated_at,
        -- Patient details
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        -- Visit details
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint,
        -- Created by employee
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name,
        CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
        -- Discount details
        dm.discount_code,
        dm.discount_name,
        dm.discount_type,
        dm.discount_value,
        dm.valid_from,
        dm.valid_to,
        -- Invoice Items (aggregated as JSON)
        COALESCE(
          json_agg(
            json_build_object(
              'item_id', bii.id,
              'service_id', bii.service_id,
              'service_name', bii.service_name,
              'quantity', bii.quantity,
              'unit_price', bii.unit_price,
              'total_price', bii.total_price,
              'created_at', bii.created_at
            )
          ) FILTER (WHERE bii.id IS NOT NULL),
          '[]'
        ) as invoice_items
      FROM billing_invoice bi
      INNER JOIN patients p ON bi.patient_id = p.patient_id
      LEFT JOIN opd_visits ov ON bi.visits_id = ov.visit_id
      LEFT JOIN employees e ON bi.created_by = e.employee_id
      LEFT JOIN billing_invoice_items bii ON bi.id = bii.invoice_id
      LEFT JOIN discount_master dm ON bi.discount_id = dm.discount_id
      WHERE ${whereClause}
      GROUP BY 
        bi.id, 
        p.first_name, p.last_name,
        ov.visit_date, ov.visit_type, ov.cheif_complaint,
        e.first_name, e.last_name,
        dm.discount_code, dm.discount_name, dm.discount_type, 
        dm.discount_value, dm.valid_from, dm.valid_to
      ORDER BY bi.created_at DESC
    `;

    const result = await pool.query(query, values);

    // Calculate summary statistics
    const summary = {
      total_invoices: result.rows.length,
      total_amount: result.rows.reduce((sum, row) => sum + parseFloat(row.total_amount || 0), 0),
      total_final_amount: result.rows.reduce((sum, row) => sum + parseFloat(row.final_amount || 0), 0),
      total_discount: result.rows.reduce((sum, row) => sum + parseFloat(row.discount_amount || 0), 0),
      total_items: result.rows.reduce((sum, row) => sum + (row.invoice_items ? row.invoice_items.length : 0), 0),
      unique_patients: new Set(result.rows.map(row => row.patient_id)).size
    };

    res.status(200).json({
      success: true,
      message: 'Unpaid invoices retrieved successfully',
      summary: summary,
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching unpaid invoices:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching unpaid invoices',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get paid invoices with their items
export const getPaidInvoices = async (req, res) => {
  try {
    const { hospital_id, patient_id, admission_id, search } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    // Build the WHERE clause
    let whereConditions = ['bi.hospital_id = $1', 'bi.is_paid = true'];
    let values = [hospital_id];
    let paramIndex = 2;

    // Filter by patient_id if provided
    if (patient_id) {
      whereConditions.push(`bi.patient_id = $${paramIndex}`);
      values.push(patient_id);
      paramIndex++;
    }

    // Filter by admission_id if provided
    if (admission_id) {
      whereConditions.push(`bi.admission_id = $${paramIndex}`);
      values.push(admission_id);
      paramIndex++;
    }

    // Search by invoice_number, umr_number, or patient name
    if (search) {
      whereConditions.push(`
        (bi.invoice_number ILIKE $${paramIndex} OR 
         bi.umr_number ILIKE $${paramIndex} OR 
         p.first_name ILIKE $${paramIndex} OR 
         p.last_name ILIKE $${paramIndex})
      `);
      values.push(`%${search}%`);
      paramIndex++;
    }

    const whereClause = whereConditions.join(' AND ');

    // Query to get invoices with items and discount details
    const query = `
      SELECT 
        bi.id as invoice_id,
        bi.patient_id,
        bi.hospital_id,
        bi.visits_id,
        bi.umr_number,
        bi.invoice_number,
        bi.invoice_date,
        bi.total_amount,
        bi.final_amount,
        bi.is_paid,
        bi.created_by,
        bi.created_at,
        bi.updated_by,
        bi.updated_at,
        -- Patient details
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        -- Visit details
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint,
        -- Created by employee
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name,
        CONCAT(e.first_name, ' ', e.last_name) as created_by_name,
        -- Discount details
        dm.discount_code,
        dm.discount_name,
        dm.discount_type,
        dm.discount_value,
        dm.valid_from,
        dm.valid_to,
        -- Invoice Items (aggregated as JSON)
        COALESCE(
          json_agg(
            json_build_object(
              'item_id', bii.id,
              'service_id', bii.service_id,
              'service_name', bii.service_name,
              'quantity', bii.quantity,
              'unit_price', bii.unit_price,
              'total_price', bii.total_price,
              'created_at', bii.created_at
            )
          ) FILTER (WHERE bii.id IS NOT NULL),
          '[]'
        ) as invoice_items
      FROM billing_invoice bi
      INNER JOIN patients p ON bi.patient_id = p.patient_id
      LEFT JOIN opd_visits ov ON bi.visits_id = ov.visit_id
      LEFT JOIN employees e ON bi.created_by = e.employee_id
      LEFT JOIN billing_invoice_items bii ON bi.id = bii.invoice_id
      LEFT JOIN discount_master dm ON bi.discount_id = dm.discount_id
      WHERE ${whereClause}
      GROUP BY 
        bi.id, 
        p.first_name, p.last_name,
        ov.visit_date, ov.visit_type, ov.cheif_complaint,
        e.first_name, e.last_name,
        dm.discount_code, dm.discount_name, dm.discount_type, 
        dm.discount_value, dm.valid_from, dm.valid_to
      ORDER BY bi.created_at DESC
    `;

    const result = await pool.query(query, values);

    // Calculate summary statistics
    const summary = {
      total_invoices: result.rows.length,
      total_amount: result.rows.reduce((sum, row) => sum + parseFloat(row.total_amount || 0), 0),
      total_final_amount: result.rows.reduce((sum, row) => sum + parseFloat(row.final_amount || 0), 0),
      total_discount: result.rows.reduce((sum, row) => sum + parseFloat(row.discount_amount || 0), 0),
      total_items: result.rows.reduce((sum, row) => sum + (row.invoice_items ? row.invoice_items.length : 0), 0),
      unique_patients: new Set(result.rows.map(row => row.patient_id)).size
    };

    res.status(200).json({
      success: true,
      message: 'Paid invoices retrieved successfully',
      summary: summary,
      count: result.rows.length,
      data: result.rows
    });

  } catch (error) {
    console.error('Error fetching paid invoices:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching paid invoices',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Helper to create radiology orders when radiology services are included in billing
const processRadiologyOrders = async ({
  client,
  radiologyItems,
  hospital_id,
  patient_id,
  casesheet_id,
  invoice_id,
  invoice_number,
  created_by
}) => {
  const radiologyOrders = [];
  if (!radiologyItems || radiologyItems.length === 0) return radiologyOrders;

  console.log(`Creating ${radiologyItems.length} radiology orders...`);
  console.log('Radiology items:', JSON.stringify(radiologyItems, null, 2));

  for (const radItem of radiologyItems) {
    try {
      let radiologyId = null;
      let radiologyName = radItem.service_name;

      console.log(`Processing radiology item: ${radItem.service_name}, service_ref_id: ${radItem.service_ref_id}`);

      // 1. Check by service_ref_id in radiology_master
      if (radItem.service_ref_id) {
        const radQuery = `
          SELECT radiology_id, radiology_name, modality
          FROM radiology_master
          WHERE radiology_id = $1 AND hospital_id = $2
        `;
        const radResult = await client.query(radQuery, [radItem.service_ref_id, hospital_id]);
        if (radResult.rows.length > 0) {
          radiologyId = radResult.rows[0].radiology_id;
          radiologyName = radResult.rows[0].radiology_name || radItem.service_name;
          console.log(`Found radiology by service_ref_id: radiology_id=${radiologyId}, radiology_name=${radiologyName}`);
        }
      }

      // 2. Check by service_id in radiology_master
      if (!radiologyId && radItem.service_id) {
        const radByServiceQuery = `
          SELECT radiology_id, radiology_name, modality
          FROM radiology_master
          WHERE service_id = $1 AND hospital_id = $2
          LIMIT 1
        `;
        const radByServiceResult = await client.query(radByServiceQuery, [radItem.service_id, hospital_id]);
        if (radByServiceResult.rows.length > 0) {
          radiologyId = radByServiceResult.rows[0].radiology_id;
          radiologyName = radByServiceResult.rows[0].radiology_name || radItem.service_name;
          console.log(`Found radiology by service_id: radiology_id=${radiologyId}, radiology_name=${radiologyName}`);
        }
      }

      // 3. Fallback: Check by name in radiology_master
      if (!radiologyId) {
        const radByNameQuery = `
          SELECT radiology_id, radiology_name, modality
          FROM radiology_master
          WHERE LOWER(radiology_name) = LOWER($1) AND hospital_id = $2
          LIMIT 1
        `;
        const radByNameResult = await client.query(radByNameQuery, [radItem.service_name, hospital_id]);
        if (radByNameResult.rows.length > 0) {
          radiologyId = radByNameResult.rows[0].radiology_id;
          radiologyName = radByNameResult.rows[0].radiology_name || radItem.service_name;
          console.log(`Found radiology by name: radiology_id=${radiologyId}, radiology_name=${radiologyName}`);
        }
      }

      // 4. Fallback: If not found in radiology_master, auto-create a master record so order succeeds
      if (!radiologyId && radItem.service_id) {
        console.log(`Creating missing radiology_master entry for service ${radItem.service_name}...`);
        const createMasterQuery = `
          INSERT INTO radiology_master (
            hospital_id,
            service_id,
            modality,
            radiology_name,
            description,
            is_active,
            created_by
          ) VALUES ($1, $2, $3, $4, $5, TRUE, $6)
          RETURNING radiology_id, radiology_name
        `;
        const createMasterResult = await client.query(createMasterQuery, [
          hospital_id,
          radItem.service_id,
          'General',
          radItem.service_name,
          'Auto-created from billing service',
          created_by || null
        ]);
        radiologyId = createMasterResult.rows[0].radiology_id;
        radiologyName = createMasterResult.rows[0].radiology_name;
        await client.query(
          'UPDATE service_item_mapping SET service_ref_id = $1 WHERE service_id = $2',
          [radiologyId, radItem.service_id]
        );
      }

      if (!radiologyId) {
        console.warn(`Could not resolve radiology_id for item: ${radItem.service_name}`);
        continue;
      }

      // Resolve casesheet_id if provided and valid
      let resolvedCasesheetId = radItem.casesheet_id || casesheet_id || null;
      if (resolvedCasesheetId) {
        const csCheck = await client.query(
          'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1 AND hospital_id = $2',
          [resolvedCasesheetId, hospital_id]
        );
        if (csCheck.rows.length === 0) {
          resolvedCasesheetId = null;
        }
      }

      const notesText = radItem.notes || `Radiology order created from Invoice ${invoice_number}`;

      const radOrderQuery = `
        INSERT INTO radiology_orders (
          hospital_id,
          patient_id,
          casesheet_id,
          radiology_id,
          invoice_id,
          order_status,
          notes,
          created_by,
          ordered_date,
          updated_date
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
        RETURNING *
      `;

      const radOrderValues = [
        hospital_id,
        patient_id,
        resolvedCasesheetId,
        radiologyId,
        invoice_id,
        'ORDERED',
        notesText,
        created_by || null
      ];

      console.log('Inserting radiology order with values:', JSON.stringify(radOrderValues, null, 2));

      const radOrderResult = await client.query(radOrderQuery, radOrderValues);
      radiologyOrders.push(radOrderResult.rows[0]);

      console.log(`Radiology order created successfully for: ${radiologyName} (order_id: ${radOrderResult.rows[0].order_id})`);

    } catch (error) {
      console.error('Error creating radiology order for item:', error);
      console.error('Radiology item that failed:', JSON.stringify(radItem, null, 2));
    }
  }

  return radiologyOrders;
};

// create invoice 
export const addInvoice = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      patient_id,
      hospital_id,
      visits_id,
      admission_id, // IPD Admission ID
      casesheet_id,
      umr_number,
      invoice_date,
      items, // Array of items: [{ service_id, service_name, quantity, unit_price }]
      created_by,
      discount_id // New: Optional discount ID to apply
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
        message: 'At least one invoice item is required'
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
      'SELECT patient_id, first_name, last_name FROM patients WHERE patient_id = $1',
      [patient_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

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

    // If visits_id is provided, validate it exists and belongs to the patient
    if (visits_id) {
      const visitCheck = await client.query(
        'SELECT visit_id FROM opd_visits WHERE visit_id = $1 AND patient_id = $2',
        [visits_id, patient_id]
      );

      if (visitCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Visit not found or does not belong to this patient'
        });
      }
    }

    // If admission_id is provided, validate it exists and belongs to the patient
    if (admission_id) {
      const admCheck = await client.query(
        'SELECT admission_id FROM admissions WHERE admission_id = $1 AND patient_id = $2',
        [admission_id, patient_id]
      );

      if (admCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Admission not found or does not belong to this patient'
        });
      }
    }

    // Validate discount if provided
    let discountData = null;
    let discountAmount = 0;
    let finalAmount = 0;

    if (discount_id) {
      const discountCheck = await client.query(
        `SELECT 
          discount_id,
          discount_code,
          discount_name,
          discount_type,
          discount_value,
          valid_from,
          valid_to,
          is_active
        FROM discount_master 
        WHERE discount_id = $1 
          AND hospital_id = $2 
          AND is_active = true
          AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)`,
        [discount_id, hospital_id]
      );

      if (discountCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Invalid or expired discount. Please select a valid discount.'
        });
      }

      discountData = discountCheck.rows[0];
    }

    // Generate invoice number (format: INV-DDMMYY-SEQUENCE)
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const year = String(today.getFullYear()).slice(-2);
    const dateStr = day + month + year;
    
    const maxSequenceResult = await client.query(
      `SELECT MAX(CAST(SUBSTRING(invoice_number FROM '-(\\d{4})$') AS INTEGER)) as max_seq
       FROM billing_invoice 
       WHERE DATE(invoice_date) = CURRENT_DATE 
       AND hospital_id = $1
       AND invoice_number LIKE $2`,
      [hospital_id, `INV-${dateStr}-%`]
    );
    
    let sequence = 1;
    if (maxSequenceResult.rows[0].max_seq) {
      sequence = parseInt(maxSequenceResult.rows[0].max_seq) + 1;
    }
    
    const sequenceStr = String(sequence).padStart(4, '0');
    const invoice_number = `INV-${dateStr}-${sequenceStr}`;

    // Calculate total amount
    const total_amount = items.reduce((sum, item) => {
      const total = parseFloat(item.quantity) * parseFloat(item.unit_price);
      return sum + total;
    }, 0);

    // Calculate discount amount and final amount
    if (discountData) {
      if (discountData.discount_type === 'PERCENT') {
        discountAmount = (total_amount * parseFloat(discountData.discount_value)) / 100;
      } else if (discountData.discount_type === 'FLAT') {
        discountAmount = parseFloat(discountData.discount_value);
        // Ensure discount doesn't exceed total amount
        if (discountAmount > total_amount) {
          discountAmount = total_amount;
        }
      }
      finalAmount = total_amount - discountAmount;
    } else {
      finalAmount = total_amount;
    }

    // Insert invoice with discount fields
    const invoiceQuery = `
      INSERT INTO billing_invoice (
        patient_id,
        hospital_id,
        visits_id,
        admission_id,
        umr_number,
        invoice_number,
        invoice_date,
        total_amount,
        discount_id,
        final_amount,
        is_paid,
        created_by,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const invoiceValues = [
      patient_id,
      hospital_id,
      visits_id || null,
      admission_id || null,
      umr_number || null,
      invoice_number,
      invoice_date || new Date(),
      total_amount,
      discountData?.discount_id || null,
      finalAmount,
      false,
      created_by || null
    ];

    const invoiceResult = await client.query(invoiceQuery, invoiceValues);
    const newInvoice = invoiceResult.rows[0];

    // Insert invoice items and collect lab test and radiology items
    const labTestItems = [];
    const radiologyItems = [];
    const insertedItems = [];
    const surgeryLinkCandidates = [];

    // First, get all service details from service_item_mapping
    const serviceIds = items.map(item => item.service_id).filter(id => id);
    let serviceMappingData = {};
    
    if (serviceIds.length > 0) {
      const serviceQuery = `
        SELECT 
          service_id,
          service_name,
          service_type,
          service_ref_id,
          price
        FROM service_item_mapping 
        WHERE service_id = ANY($1) AND hospital_id = $2
      `;
      const serviceResult = await client.query(serviceQuery, [serviceIds, hospital_id]);
      
      serviceMappingData = serviceResult.rows.reduce((acc, row) => {
        acc[row.service_id] = {
          service_type: row.service_type,
          service_ref_id: row.service_ref_id,
          service_name: row.service_name,
          price: row.price
        };
        return acc;
      }, {});
      
      console.log('Service mapping data:', JSON.stringify(serviceMappingData, null, 2));
    }

    for (const item of items) {
      const total_price = parseFloat(item.quantity) * parseFloat(item.unit_price);
      
      const itemQuery = `
        INSERT INTO billing_invoice_items (
          invoice_id,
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
        newInvoice.id,
        item.service_id || null,
        item.service_name,
        parseInt(item.quantity),
        parseFloat(item.unit_price),
        total_price
      ];

      const itemResult = await client.query(itemQuery, itemValues);
      const insertedItem = itemResult.rows[0];
      insertedItems.push(insertedItem);
      if (item.schedule_id) {
        surgeryLinkCandidates.push({
          ...item,
          inserted_item_id: insertedItem.id,
          total_price,
        });
      }
      
      // Check if this is a lab test or radiology service
      const serviceInfo = item.service_id ? serviceMappingData[item.service_id] : null;
      const serviceType = serviceInfo?.service_type 
        ? serviceInfo.service_type.toLowerCase().trim() 
        : (item.service_type ? item.service_type.toLowerCase().trim() : '');
      
      console.log(`Processing item: ${item.service_name}, service_id: ${item.service_id}, service_type: ${serviceType}`);
      
      if (serviceType === 'labtest' || serviceType === 'lab' || serviceType === 'investigation') {
        labTestItems.push({
          ...item,
          service_ref_id: serviceInfo?.service_ref_id,
          service_type: serviceInfo?.service_type,
          invoice_item_id: insertedItem.id
        });
      } else if (serviceType === 'radiology') {
        radiologyItems.push({
          ...item,
          service_ref_id: serviceInfo?.service_ref_id,
          service_type: serviceInfo?.service_type || 'radiology',
          invoice_item_id: insertedItem.id
        });
      }
    }

    // Create investigation orders for lab tests
    if (surgeryLinkCandidates.length > 0) {
      await validateAndLinkExternalSurgeryItems(client, {
        hospitalId: hospital_id,
        patientId: patient_id,
        invoiceId: newInvoice.id,
        insertedItemsWithMeta: surgeryLinkCandidates,
        userId: created_by || null,
      });
    }

    const investigationOrders = [];
    if (labTestItems.length > 0) {
      console.log(`Creating ${labTestItems.length} investigation orders...`);
      console.log('Lab test items:', JSON.stringify(labTestItems, null, 2));
      
      for (const labItem of labTestItems) {
        try {
          // Get the test details from master_lab_tests table using service_ref_id
          let testId = null;
          let testName = labItem.service_name;
          let testParams = null;
          
          console.log(`Processing lab test: ${labItem.service_name}, service_ref_id: ${labItem.service_ref_id}`);
          
          if (labItem.service_ref_id) {
            const testQuery = `
              SELECT 
                test_id,
                test_name,
                parameters
              FROM master_lab_tests 
              WHERE test_id = $1 AND hospital_id = $2
            `;
            
            const testResult = await client.query(testQuery, [labItem.service_ref_id, hospital_id]);
            
            if (testResult.rows.length > 0) {
              testId = testResult.rows[0].test_id;
              testName = testResult.rows[0].test_name || labItem.service_name;
              testParams = testResult.rows[0].parameters;
              console.log(`Found test in master_lab_tests: test_id=${testId}, test_name=${testName}`);
            } else {
              console.log(`Test with ID ${labItem.service_ref_id} not found in master_lab_tests for hospital ${hospital_id}`);
              console.log('Available tests in master_lab_tests:', await client.query('SELECT test_id, test_name FROM master_lab_tests WHERE hospital_id = $1', [hospital_id]));
            }
          } else {
            console.log('No service_ref_id found for lab test. Checking if service exists in master_lab_tests by name...');
            
            // Try to find by name as fallback
            const testByNameQuery = `
              SELECT 
                test_id,
                test_name,
                parameters
              FROM master_lab_tests 
              WHERE LOWER(test_name) = LOWER($1) AND hospital_id = $2
              LIMIT 1
            `;
            
            const testByNameResult = await client.query(testByNameQuery, [labItem.service_name, hospital_id]);
            
            if (testByNameResult.rows.length > 0) {
              testId = testByNameResult.rows[0].test_id;
              testName = testByNameResult.rows[0].test_name;
              testParams = testByNameResult.rows[0].parameters;
              console.log(`Found test by name: test_id=${testId}, test_name=${testName}`);
            } else {
              console.log(`No test found with name: ${labItem.service_name}`);
            }
          }

          // Determine test type based on service type or test name
          let testType = 'lab';
          const serviceTypeLower = labItem.service_type?.toLowerCase() || '';
          const testNameLower = labItem.service_name?.toLowerCase() || '';
          
          if (serviceTypeLower.includes('xray') || testNameLower.includes('x-ray') || testNameLower.includes('xray')) {
            testType = 'xray';
          } else if (serviceTypeLower.includes('ct') || testNameLower.includes('ct scan') || testNameLower.includes('ct_scan')) {
            testType = 'ct_scan';
          } else if (serviceTypeLower.includes('mri') || testNameLower.includes('mri')) {
            testType = 'mri';
          } else if (serviceTypeLower.includes('ecg') || testNameLower.includes('ecg')) {
            testType = 'ecg';
          } else {
            testType = 'lab';
          }

          // Prepare notes as JSONB
          const notes = {
            service_id: labItem.service_id,
            service_name: labItem.service_name,
            service_type: labItem.service_type,
            service_ref_id: labItem.service_ref_id,
            quantity: labItem.quantity,
            unit_price: labItem.unit_price,
            invoice_item_id: labItem.invoice_item_id
          };

          // Insert investigation order
          const orderQuery = `
            INSERT INTO investigation_orders (
              hospital_id,
              test_id,
              patient_id,
              visit_id,
              invoice_id,
              umr_no,
              test_type,
              test_name,
              priority,
              status,
              ordered_by,
              notes,
              created_at,
              updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            RETURNING *
          `;

          const orderValues = [
            hospital_id,
            testId,
            patient_id,
            visits_id || null,
            invoice_number,
            umr_number || null,
            testType,
            testName,
            'routine', // default priority
            'ordered', // default status
            created_by || null,
            notes
          ];

          console.log('Inserting investigation order with values:', JSON.stringify(orderValues, null, 2));
          
          const orderResult = await client.query(orderQuery, orderValues);
          investigationOrders.push(orderResult.rows[0]);
          
          console.log(`Investigation order created successfully for: ${testName} (order_id: ${orderResult.rows[0].order_id})`);

        } catch (error) {
          console.error('Error creating investigation order for lab test:', error);
          console.error('Lab item that failed:', JSON.stringify(labItem, null, 2));
          // Continue with other tests even if one fails
        }
      }
    } else {
      console.log('No lab test items found to create investigation orders');
    }

    // Create radiology orders for radiology services
    const radiologyOrders = await processRadiologyOrders({
      client,
      radiologyItems,
      hospital_id,
      patient_id,
      casesheet_id,
      invoice_id: newInvoice.id,
      invoice_number,
      created_by
    });

    // Accounting Integration: Auto-post Sales Voucher inside transaction
    await postPatientInvoiceVoucher(client, {
      hospitalId: hospital_id,
      invoiceId: newInvoice.id,
      invoiceNumber: invoice_number,
      invoiceDate: newInvoice.invoice_date,
      patientId: patient_id,
      totalAmount: total_amount,
      finalAmount: finalAmount,
      items: insertedItems.map((it) => ({
        ...it,
        service_type: it.service_id ? serviceMappingData[it.service_id]?.service_type : it.service_name,
      })),
      createdBy: created_by || null,
    });

    // Commit transaction
    await client.query('COMMIT');

    // Fetch the complete invoice with items, investigation orders, and radiology orders
    const completeInvoice = {
      ...newInvoice,
      items: insertedItems,
      investigation_orders: investigationOrders,
      radiology_orders: radiologyOrders,
      discount: discountData // Include discount details in response
    };

    // Prepare success message
    let successMessage = 'Invoice created successfully';
    if (discountData) {
      successMessage += ` with discount ${discountData.discount_code} (${discountData.discount_value}${discountData.discount_type === 'PERCENT' ? '%' : ' flat'})`;
    }
    const orderDetails = [];
    if (investigationOrders.length > 0) orderDetails.push(`${investigationOrders.length} investigation order(s)`);
    if (radiologyOrders.length > 0) orderDetails.push(`${radiologyOrders.length} radiology order(s)`);
    if (orderDetails.length > 0) {
      successMessage += ` and ${orderDetails.join(' and ')}`;
    }

    return res.status(201).json({
      success: true,
      message: successMessage,
      data: completeInvoice,
      discount_applied: !!discountData,
      discount_details: discountData,
      investigation_count: investigationOrders.length,
      radiology_count: radiologyOrders.length,
      radiology_orders: radiologyOrders
    });

  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('Error creating invoice:', error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to create invoice',
      error: error.message
    });
  } finally {
    client.release();
  }
};

//create invoice with payment
export const addInvoiceWithPayment = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      patient_id,
      hospital_id,
      visits_id,
      admission_id, // IPD Admission ID
      casesheet_id,
      umr_number,
      invoice_date,
      items, // Array of items: [{ service_id, service_name, quantity, unit_price }]
      created_by,
      payment_mode, // Add payment mode to create payment
      payment_reference, // Optional payment reference
      currency = 'INR',
      discount_id // New: Optional discount ID to apply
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
        message: 'At least one invoice item is required'
      });
    }

    // Validate payment mode if invoice should be marked as paid
    if (payment_mode && !payment_mode.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Payment mode is required when marking invoice as paid'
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
      'SELECT patient_id, first_name, last_name FROM patients WHERE patient_id = $1',
      [patient_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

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

    // If visits_id is provided, validate it exists and belongs to the patient
    if (visits_id) {
      const visitCheck = await client.query(
        'SELECT visit_id FROM opd_visits WHERE visit_id = $1 AND patient_id = $2',
        [visits_id, patient_id]
      );

      if (visitCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Visit not found or does not belong to this patient'
        });
      }
    }

    // If admission_id is provided, validate it exists and belongs to the patient
    if (admission_id) {
      const admCheck = await client.query(
        'SELECT admission_id FROM admissions WHERE admission_id = $1 AND patient_id = $2',
        [admission_id, patient_id]
      );

      if (admCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Admission not found or does not belong to this patient'
        });
      }
    }

    // Validate discount if provided
    let discountData = null;
    let discountAmount = 0;
    let finalAmount = 0;

    if (discount_id) {
      const discountCheck = await client.query(
        `SELECT 
          discount_id,
          discount_code,
          discount_name,
          discount_type,
          discount_value,
          valid_from,
          valid_to,
          is_active
        FROM discount_master 
        WHERE discount_id = $1 
          AND hospital_id = $2 
          AND is_active = true
          AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)`,
        [discount_id, hospital_id]
      );

      if (discountCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: 'Invalid or expired discount. Please select a valid discount.'
        });
      }

      discountData = discountCheck.rows[0];
    }

    // Generate invoice number (format: INV-DDMMYY-SEQUENCE)
    const today = new Date();
    const day = String(today.getDate()).padStart(2, '0');
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const year = String(today.getFullYear()).slice(-2);
    const dateStr = day + month + year;
    
    const maxSequenceResult = await client.query(
      `SELECT MAX(CAST(SUBSTRING(invoice_number FROM '-(\\d{4})$') AS INTEGER)) as max_seq
       FROM billing_invoice 
       WHERE DATE(invoice_date) = CURRENT_DATE 
       AND hospital_id = $1
       AND invoice_number LIKE $2`,
      [hospital_id, `INV-${dateStr}-%`]
    );
    
    let sequence = 1;
    if (maxSequenceResult.rows[0].max_seq) {
      sequence = parseInt(maxSequenceResult.rows[0].max_seq) + 1;
    }
    
    const sequenceStr = String(sequence).padStart(4, '0');
    const invoice_number = `INV-${dateStr}-${sequenceStr}`;

    // Calculate total amount
    const total_amount = items.reduce((sum, item) => {
      const total = parseFloat(item.quantity) * parseFloat(item.unit_price);
      return sum + total;
    }, 0);

    // Calculate discount amount and final amount
    if (discountData) {
      if (discountData.discount_type === 'PERCENT') {
        discountAmount = (total_amount * parseFloat(discountData.discount_value)) / 100;
      } else if (discountData.discount_type === 'FLAT') {
        discountAmount = parseFloat(discountData.discount_value);
        if (discountAmount > total_amount) {
          discountAmount = total_amount;
        }
      }
      finalAmount = total_amount - discountAmount;
    } else {
      finalAmount = total_amount;
    }

    // Determine if invoice should be marked as paid
    const isPaid = !!payment_mode;

    // Insert invoice with discount fields
    const invoiceQuery = `
      INSERT INTO billing_invoice (
        patient_id,
        hospital_id,
        visits_id,
        admission_id,
        umr_number,
        invoice_number,
        invoice_date,
        total_amount,
        discount_id,
        final_amount,
        is_paid,
        created_by,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const invoiceValues = [
      patient_id,
      hospital_id,
      visits_id || null,
      admission_id || null,
      umr_number || null,
      invoice_number,
      invoice_date || new Date(),
      total_amount,
      discountData?.discount_id || null,
      finalAmount,
      isPaid,
      created_by || null
    ];

    const invoiceResult = await client.query(invoiceQuery, invoiceValues);
    const newInvoice = invoiceResult.rows[0];

    // First, get all service details from service_item_mapping
    const serviceIds = items.map(item => item.service_id).filter(id => id);
    let serviceMappingData = {};
    
    if (serviceIds.length > 0) {
      const serviceQuery = `
        SELECT 
          service_id,
          service_name,
          service_type,
          service_ref_id,
          price
        FROM service_item_mapping 
        WHERE service_id = ANY($1) AND hospital_id = $2
      `;
      const serviceResult = await client.query(serviceQuery, [serviceIds, hospital_id]);
      
      serviceMappingData = serviceResult.rows.reduce((acc, row) => {
        acc[row.service_id] = {
          service_type: row.service_type,
          service_ref_id: row.service_ref_id,
          service_name: row.service_name,
          price: row.price
        };
        return acc;
      }, {});
      
      console.log('Service mapping data:', JSON.stringify(serviceMappingData, null, 2));
    }

    // Insert invoice items and collect lab test and radiology items
    const labTestItems = [];
    const radiologyItems = [];
    const insertedItems = [];
    const surgeryLinkCandidates = [];

    for (const item of items) {
      const total_price = parseFloat(item.quantity) * parseFloat(item.unit_price);
      
      const itemQuery = `
        INSERT INTO billing_invoice_items (
          invoice_id,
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
        newInvoice.id,
        item.service_id || null,
        item.service_name,
        parseInt(item.quantity),
        parseFloat(item.unit_price),
        total_price
      ];

      const itemResult = await client.query(itemQuery, itemValues);
      const insertedItem = itemResult.rows[0];
      insertedItems.push(insertedItem);
      if (item.schedule_id) {
        surgeryLinkCandidates.push({
          ...item,
          inserted_item_id: insertedItem.id,
          total_price,
        });
      }
      
      // Check if this is a lab test or radiology service
      const serviceInfo = item.service_id ? serviceMappingData[item.service_id] : null;
      const serviceType = serviceInfo?.service_type 
        ? serviceInfo.service_type.toLowerCase().trim() 
        : (item.service_type ? item.service_type.toLowerCase().trim() : '');
      
      console.log(`Processing item: ${item.service_name}, service_id: ${item.service_id}, service_type: ${serviceType}`);
      
      if (serviceType === 'labtest' || serviceType === 'lab' || serviceType === 'investigation') {
        labTestItems.push({
          ...item,
          service_ref_id: serviceInfo?.service_ref_id,
          service_type: serviceInfo?.service_type,
          invoice_item_id: insertedItem.id
        });
      } else if (serviceType === 'radiology') {
        radiologyItems.push({
          ...item,
          service_ref_id: serviceInfo?.service_ref_id,
          service_type: serviceInfo?.service_type || 'radiology',
          invoice_item_id: insertedItem.id
        });
      }
    }

    // Create investigation orders for lab tests
    if (surgeryLinkCandidates.length > 0) {
      await validateAndLinkExternalSurgeryItems(client, {
        hospitalId: hospital_id,
        patientId: patient_id,
        invoiceId: newInvoice.id,
        insertedItemsWithMeta: surgeryLinkCandidates,
        userId: created_by || null,
      });
    }

    const investigationOrders = [];
    let labQueueEntries = [];
    
    if (labTestItems.length > 0) {
      console.log(`Creating ${labTestItems.length} investigation orders...`);
      console.log('Lab test items:', JSON.stringify(labTestItems, null, 2));
      
      // GET MAX SEQUENCE FOR TODAY FOR LAB QUEUE
      const todayStr = new Date().toISOString().split('T')[0];
      const maxSeqQuery = `
        SELECT COALESCE(MAX(sequence_number), 0) as max_seq
        FROM lab_queue
        WHERE hospital_id = $1 
          AND DATE(date AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Kolkata') = $2
      `;
      const maxSeqResult = await client.query(maxSeqQuery, [hospital_id, todayStr]);
      let currentMaxSeq = maxSeqResult.rows[0].max_seq || 0;
      
      for (const labItem of labTestItems) {
        try {
          let testId = null;
          let testName = labItem.service_name;
          let testParams = null;
          
          console.log(`Processing lab test: ${labItem.service_name}, service_ref_id: ${labItem.service_ref_id}`);
          
          if (labItem.service_ref_id) {
            const testQuery = `
              SELECT 
                test_id,
                test_name,
                parameters
              FROM master_lab_tests 
              WHERE test_id = $1 AND hospital_id = $2
            `;
            
            const testResult = await client.query(testQuery, [labItem.service_ref_id, hospital_id]);
            
            if (testResult.rows.length > 0) {
              testId = testResult.rows[0].test_id;
              testName = testResult.rows[0].test_name || labItem.service_name;
              testParams = testResult.rows[0].parameters;
              console.log(`Found test in master_lab_tests: test_id=${testId}, test_name=${testName}`);
            } else {
              console.log(`Test with ID ${labItem.service_ref_id} not found in master_lab_tests for hospital ${hospital_id}`);
            }
          } else {
            console.log('No service_ref_id found for lab test. Trying to find by name...');
            
            const testByNameQuery = `
              SELECT 
                test_id,
                test_name,
                parameters
              FROM master_lab_tests 
              WHERE LOWER(test_name) = LOWER($1) AND hospital_id = $2
              LIMIT 1
            `;
            
            const testByNameResult = await client.query(testByNameQuery, [labItem.service_name, hospital_id]);
            
            if (testByNameResult.rows.length > 0) {
              testId = testByNameResult.rows[0].test_id;
              testName = testByNameResult.rows[0].test_name;
              testParams = testByNameResult.rows[0].parameters;
              console.log(`Found test by name: test_id=${testId}, test_name=${testName}`);
            } else {
              console.log(`No test found with name: ${labItem.service_name}`);
            }
          }

          // Determine test type
          let testType = 'lab';
          const serviceTypeLower = labItem.service_type?.toLowerCase() || '';
          const testNameLower = labItem.service_name?.toLowerCase() || '';
          
          if (serviceTypeLower.includes('xray') || testNameLower.includes('x-ray') || testNameLower.includes('xray')) {
            testType = 'xray';
          } else if (serviceTypeLower.includes('ct') || testNameLower.includes('ct scan') || testNameLower.includes('ct_scan')) {
            testType = 'ct_scan';
          } else if (serviceTypeLower.includes('mri') || testNameLower.includes('mri')) {
            testType = 'mri';
          } else if (serviceTypeLower.includes('ecg') || testNameLower.includes('ecg')) {
            testType = 'ecg';
          } else {
            testType = 'lab';
          }

          // Prepare notes as JSONB
          const notes = {
            service_id: labItem.service_id,
            service_name: labItem.service_name,
            service_type: labItem.service_type,
            service_ref_id: labItem.service_ref_id,
            quantity: labItem.quantity,
            unit_price: labItem.unit_price,
            invoice_item_id: labItem.invoice_item_id
          };

          // Insert investigation order
          const orderQuery = `
            INSERT INTO investigation_orders (
              hospital_id,
              test_id,
              patient_id,
              visit_id,
              invoice_id,
              umr_no,
              test_type,
              test_name,
              priority,
              status,
              ordered_by,
              notes,
              created_at,
              updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
            RETURNING *
          `;

          const orderValues = [
            hospital_id,
            testId,
            patient_id,
            visits_id || null,
            invoice_number,
            umr_number || null,
            testType,
            testName,
            'routine',
            'ordered',
            created_by || null,
            notes
          ];

          console.log('Inserting investigation order with values:', JSON.stringify(orderValues, null, 2));
          
          const orderResult = await client.query(orderQuery, orderValues);
          investigationOrders.push(orderResult.rows[0]);
          
          console.log(`Investigation order created successfully for: ${testName} (order_id: ${orderResult.rows[0].order_id})`);

          // CREATE LAB QUEUE ENTRY FOR THIS LAB TEST
          // Only if payment mode exists (invoice is paid)
          if (payment_mode) {
            currentMaxSeq += 1;
            const formattedSequence = String(currentMaxSeq).padStart(6, '0');
            
            const labQueueQuery = `
              INSERT INTO lab_queue (
                hospital_id,
                patient_id,
                invoice_id,
                date,
                created_by,
                sequence_number,
                status,
                updated_at
              ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP, $4, $5, 'Created', CURRENT_TIMESTAMP)
              RETURNING *
            `;
            
            const labQueueValues = [
              hospital_id,
              patient_id,
              invoice_number,
              created_by || null,
              currentMaxSeq
            ];
            
            const labQueueResult = await client.query(labQueueQuery, labQueueValues);
            const labEntry = labQueueResult.rows[0];
            labEntry.service_name = labItem.service_name;
            labEntry.service_id = labItem.service_id || null;
            labEntry.quantity = labItem.quantity || 1;
            labEntry.formatted_sequence = formattedSequence;
            labQueueEntries.push(labEntry);
            
            console.log(`Lab queue entry created: ${formattedSequence} for ${labItem.service_name}`);
          }

        } catch (error) {
          console.error('Error creating investigation order for lab test:', error);
          console.error('Lab item that failed:', JSON.stringify(labItem, null, 2));
        }
      }
    } else {
      console.log('No lab test items found to create investigation orders');
    }

    // If payment_mode is provided, create a payment record using final amount
    let paymentRecord = null;
    if (payment_mode) {
      const paymentQuery = `
        INSERT INTO billing_payments (
          invoice_id,
          patient_id,
          visits_id,
          umr_no,
          hospital_id,
          amount,
          currency,
          payment_mode,
          bank_account_id,
          payment_reference,
          is_clear,
          received_by,
          received_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP)
        RETURNING *
      `;

      const paymentValues = [
        newInvoice.id,
        patient_id,
        visits_id || null,
        umr_number || null,
        hospital_id,
        finalAmount,
        currency,
        payment_mode,
        req.body.bank_account_id || null,
        payment_reference || null,
        true,
        created_by || null
      ];

      const paymentResult = await client.query(paymentQuery, paymentValues);
      paymentRecord = paymentResult.rows[0];
    }

    // Create radiology orders for radiology services
    const radiologyOrders = await processRadiologyOrders({
      client,
      radiologyItems,
      hospital_id,
      patient_id,
      casesheet_id,
      invoice_id: newInvoice.id,
      invoice_number,
      created_by
    });

    // Accounting Integration: Auto-post Sales Voucher inside transaction
    await postPatientInvoiceVoucher(client, {
      hospitalId: hospital_id,
      invoiceId: newInvoice.id,
      invoiceNumber: invoice_number,
      invoiceDate: newInvoice.invoice_date,
      patientId: patient_id,
      totalAmount: total_amount,
      finalAmount: finalAmount,
      items: insertedItems.map((it) => ({
        ...it,
        service_type: it.service_id ? serviceMappingData[it.service_id]?.service_type : it.service_name,
      })),
      createdBy: created_by || null,
    });

    if (paymentRecord) {
      await postPatientPaymentVoucher(client, {
        hospitalId: hospital_id,
        paymentId: paymentRecord.id,
        invoiceNumber: invoice_number,
        patientId: patient_id,
        amount: finalAmount,
        paymentMode: payment_mode,
        bankAccountId: req.body.bank_account_id || null,
        paymentReference: payment_reference || null,
        paymentDate: paymentRecord.received_at,
        createdBy: created_by || null,
      });
    }

    // Commit transaction
    await client.query('COMMIT');

    // Fetch the complete invoice with items, payment, investigation and radiology orders
    const completeInvoice = {
      ...newInvoice,
      items: insertedItems,
      payment: paymentRecord,
      investigation_orders: investigationOrders,
      radiology_orders: radiologyOrders,
      discount: discountData,
      lab_queue_entries: labQueueEntries
    };

    // Prepare success message
    let successMessage = payment_mode 
      ? `Invoice created with payment`
      : `Invoice created successfully`;
    
    const orderDetails = [];
    if (investigationOrders.length > 0) orderDetails.push(`${investigationOrders.length} investigation order(s)`);
    if (radiologyOrders.length > 0) orderDetails.push(`${radiologyOrders.length} radiology order(s)`);
    if (orderDetails.length > 0) {
      successMessage += ` and ${orderDetails.join(' and ')}`;
    }
    
    if (discountData) {
      successMessage += ` with discount ${discountData.discount_code} (${discountData.discount_value}${discountData.discount_type === 'PERCENT' ? '%' : ' flat'})`;
    }
    
    if (labQueueEntries.length > 0) {
      successMessage += ` and ${labQueueEntries.length} lab queue entry(s)`;
    }

    return res.status(201).json({
      success: true,
      message: successMessage,
      data: completeInvoice,
      discount_applied: !!discountData,
      discount_details: discountData,
      investigation_count: investigationOrders.length,
      radiology_count: radiologyOrders.length,
      radiology_orders: radiologyOrders,
      lab_queue_count: labQueueEntries.length,
      lab_queue_entries: labQueueEntries
    });

  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('Error creating invoice with payment:', error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to create invoice with payment',
      error: error.message
    });
  } finally {
    client.release();
  }
};

// update invoice discount
export const updateInvoiceDiscount = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { invoice_id } = req.params;
    const { discount_id, updated_by } = req.body;
    const hasDiscountId = discount_id !== undefined && discount_id !== null && discount_id !== '';

    // Validate
    if (!invoice_id) {
      return res.status(400).json({
        success: false,
        message: 'invoice_id is required'
      });
    }

    const parsedInvoiceId = Number(invoice_id);
    if (!Number.isInteger(parsedInvoiceId) || parsedInvoiceId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'invoice_id must be a valid integer'
      });
    }

    await client.query('BEGIN');

    // Get invoice
    const invoiceResult = await client.query(
      'SELECT id, total_amount, is_paid FROM billing_invoice WHERE id = $1',
      [parsedInvoiceId]
    );
    
    if (invoiceResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    const invoice = invoiceResult.rows[0];

    if (invoice.is_paid) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Cannot update discount on a paid invoice'
      });
    }

    if (!hasDiscountId) {
      const clearedResult = await client.query(
        `UPDATE billing_invoice
         SET discount_id = NULL,
             final_amount = total_amount,
             updated_by = $1,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2
         RETURNING id, invoice_number, total_amount, final_amount, discount_id`,
        [updated_by || null, parsedInvoiceId]
      );

      await client.query('COMMIT');

      return res.status(200).json({
        success: true,
        message: 'Discount removed successfully',
        data: {
          id: clearedResult.rows[0].id,
          invoice_number: clearedResult.rows[0].invoice_number,
          total_amount: parseFloat(clearedResult.rows[0].total_amount).toFixed(2),
          final_amount: parseFloat(clearedResult.rows[0].final_amount).toFixed(2),
          discount_id: clearedResult.rows[0].discount_id
        }
      });
    }

    const parsedDiscountId = Number(discount_id);
    if (!Number.isInteger(parsedDiscountId) || parsedDiscountId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'discount_id must be a valid integer'
      });
    }

    // Get discount details from discount_master
    const discountResult = await client.query(
      'SELECT discount_id, discount_type, discount_value FROM discount_master WHERE discount_id = $1',
      [parsedDiscountId]
    );
    
    if (discountResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Discount not found'
      });
    }

    const discount = discountResult.rows[0];
    
    // Calculate final amount
    const totalAmount = parseFloat(invoice.total_amount);
    let finalAmount = totalAmount;
    
    if (discount.discount_type === 'PERCENT') {
      const discountAmount = (totalAmount * parseFloat(discount.discount_value)) / 100;
      finalAmount = totalAmount - discountAmount;
    }

    // Update invoice with discount_id and final_amount
    const result = await client.query(
      `UPDATE billing_invoice 
       SET discount_id = $1, 
           final_amount = $2, 
           updated_by = $3, 
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4
       RETURNING id, invoice_number, total_amount, final_amount, discount_id`,
      [parsedDiscountId, finalAmount, updated_by || null, parsedInvoiceId]
    );

    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: 'Discount applied successfully',
      data: {
        id: result.rows[0].id,
        invoice_number: result.rows[0].invoice_number,
        total_amount: parseFloat(result.rows[0].total_amount).toFixed(2),
        final_amount: parseFloat(result.rows[0].final_amount).toFixed(2),
        discount_id: result.rows[0].discount_id
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating invoice discount:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update discount',
      error: error.message
    });
  } finally {
    client.release();
  }
};

export const getInvoiceById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Invoice ID is required'
      });
    }

    const query = `
      SELECT 
        i.*,
        p.patient_name,
        p.first_name,
        p.last_name,
        e.employee_name as created_by_name,
        (
          SELECT json_agg(
            json_build_object(
              'id', item.id,
              'service_id', item.service_id,
              'service_name', item.service_name,
              'quantity', item.quantity,
              'unit_price', item.unit_price,
              'total_price', item.total_price
            )
          )
          FROM billing_invoice_items item
          WHERE item.invoice_id = i.id
        ) as invoice_items
      FROM billing_invoice i
      LEFT JOIN patients p ON i.patient_id = p.patient_id
      LEFT JOIN employees e ON i.created_by = e.employee_id
      WHERE i.id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    return res.status(200).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error('Error fetching invoice:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch invoice',
      error: error.message
    });
  }
};

// Get Summary of invoices for a hospital
export const getInvoiceStatistics = async (req, res) => {
  try {
    const { hospital_id, start_date, end_date } = req.query;

    // Validate hospital_id is required
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required'
      });
    }

    const client = await pool.connect();
    
    try {
      // Base conditions
      let conditions = ['hospital_id = $1'];
      let values = [hospital_id];
      let paramIndex = 2;

      // Date filter
      if (start_date && end_date) {
        conditions.push(`DATE(invoice_date) BETWEEN $${paramIndex} AND $${paramIndex + 1}`);
        values.push(start_date, end_date);
        paramIndex += 2;
      } else if (start_date) {
        conditions.push(`DATE(invoice_date) >= $${paramIndex}`);
        values.push(start_date);
        paramIndex++;
      } else if (end_date) {
        conditions.push(`DATE(invoice_date) <= $${paramIndex}`);
        values.push(end_date);
        paramIndex++;
      }

      const whereClause = conditions.join(' AND ');

      // 1. Invoice Summary Statistics
      const invoiceSummaryQuery = `
        SELECT 
          COUNT(*) as total_invoices,
          COUNT(CASE WHEN is_paid = true THEN 1 END) as paid_invoices,
          COUNT(CASE WHEN is_paid = false THEN 1 END) as unpaid_invoices,
          COALESCE(SUM(total_amount), 0) as total_billed_amount,
          COALESCE(SUM(CASE WHEN is_paid = true THEN final_amount ELSE 0 END), 0) as total_paid_amount,
          COALESCE(SUM(CASE WHEN is_paid = false THEN final_amount ELSE 0 END), 0) as total_unpaid_amount,
          COALESCE(AVG(total_amount), 0) as avg_invoice_amount,
          MIN(invoice_date) as first_invoice_date,
          MAX(invoice_date) as last_invoice_date
        FROM billing_invoice
        WHERE ${whereClause}
      `;

      const summaryResult = await client.query(invoiceSummaryQuery, values);
      const summary = summaryResult.rows[0];

      // 2. Payment Summary Statistics
      const paymentSummaryQuery = `
        SELECT 
          COUNT(*) as total_payments,
          COALESCE(SUM(amount), 0) as total_payment_amount,
          COALESCE(AVG(amount), 0) as avg_payment_amount,
          COUNT(DISTINCT patient_id) as unique_patients_paid,
          COUNT(DISTINCT invoice_id) as unique_invoices_paid,
          MIN(received_at) as first_payment_date,
          MAX(received_at) as last_payment_date
        FROM billing_payments
        WHERE hospital_id = $1
        ${start_date && end_date ? `AND DATE(received_at) BETWEEN $${paramIndex - 2} AND $${paramIndex - 1}` : ''}
        ${start_date && !end_date ? `AND DATE(received_at) >= $${paramIndex - 1}` : ''}
        ${end_date && !start_date ? `AND DATE(received_at) <= $${paramIndex - 1}` : ''}
      `;

      const paymentResult = await client.query(paymentSummaryQuery, values);
      const paymentSummary = paymentResult.rows[0];

      // 3. Payment Mode Distribution
      const paymentModeQuery = `
        SELECT 
          payment_mode,
          COUNT(*) as count,
          COALESCE(SUM(amount), 0) as total_amount
        FROM billing_payments
        WHERE hospital_id = $1
        ${start_date && end_date ? `AND DATE(received_at) BETWEEN $${paramIndex - 2} AND $${paramIndex - 1}` : ''}
        ${start_date && !end_date ? `AND DATE(received_at) >= $${paramIndex - 1}` : ''}
        ${end_date && !start_date ? `AND DATE(received_at) <= $${paramIndex - 1}` : ''}
        GROUP BY payment_mode
        ORDER BY total_amount DESC
      `;

      const paymentModeResult = await client.query(paymentModeQuery, values);
      
      // Format payment modes for easy consumption
      const paymentModes = paymentModeResult.rows.reduce((acc, row) => {
        acc[row.payment_mode] = {
          count: parseInt(row.count),
          total_amount: parseFloat(row.total_amount)
        };
        return acc;
      }, {});

      // 4. Monthly/Period Trends
      const trendsQuery = `
        WITH date_series AS (
          SELECT 
            DATE_TRUNC('month', generate_series(
              COALESCE(MIN(invoice_date), CURRENT_DATE - INTERVAL '6 months'),
              COALESCE(MAX(invoice_date), CURRENT_DATE),
              '1 month'
            )) as month
          FROM billing_invoice
          WHERE hospital_id = $1
          ${start_date && end_date ? `AND DATE(invoice_date) BETWEEN $${paramIndex - 2} AND $${paramIndex - 1}` : ''}
          ${start_date && !end_date ? `AND DATE(invoice_date) >= $${paramIndex - 1}` : ''}
          ${end_date && !start_date ? `AND DATE(invoice_date) <= $${paramIndex - 1}` : ''}
        )
        SELECT 
          ds.month,
          COUNT(DISTINCT bi.id) as invoices_count,
          COUNT(DISTINCT CASE WHEN bi.is_paid = true THEN bi.id END) as paid_count,
          COALESCE(SUM(bi.total_amount), 0) as total_amount,
          COALESCE(SUM(CASE WHEN bi.is_paid = true THEN bi.final_amount ELSE 0 END), 0) as paid_amount,
          COALESCE(COUNT(DISTINCT bi.patient_id), 0) as unique_patients
        FROM date_series ds
        LEFT JOIN billing_invoice bi ON 
          DATE_TRUNC('month', bi.invoice_date) = ds.month 
          AND bi.hospital_id = $1
          ${start_date && end_date ? `AND DATE(bi.invoice_date) BETWEEN $${paramIndex - 2} AND $${paramIndex - 1}` : ''}
          ${start_date && !end_date ? `AND DATE(bi.invoice_date) >= $${paramIndex - 1}` : ''}
          ${end_date && !start_date ? `AND DATE(bi.invoice_date) <= $${paramIndex - 1}` : ''}
        GROUP BY ds.month
        ORDER BY ds.month DESC
        LIMIT 12
      `;

      const trendsResult = await client.query(trendsQuery, values);
      
      // Format trends for frontend
      const trends = trendsResult.rows.map(row => ({
        month: row.month,
        invoices_count: parseInt(row.invoices_count),
        paid_count: parseInt(row.paid_count),
        total_amount: parseFloat(row.total_amount),
        paid_amount: parseFloat(row.paid_amount),
        unique_patients: parseInt(row.unique_patients)
      }));

      // 5. Top Patients by Amount
      const topPatientsQuery = `
        SELECT 
          p.patient_id,
          p.first_name,
          p.last_name,
          p.umr_no,
          COUNT(bi.id) as invoice_count,
          COALESCE(SUM(bi.total_amount), 0) as total_billed,
          COALESCE(SUM(CASE WHEN bi.is_paid = true THEN bi.final_amount ELSE 0 END), 0) as total_paid,
          COALESCE(SUM(CASE WHEN bi.is_paid = false THEN bi.final_amount ELSE 0 END), 0) as total_unpaid
        FROM patients p
        INNER JOIN billing_invoice bi ON p.patient_id = bi.patient_id
        WHERE bi.hospital_id = $1
        ${start_date && end_date ? `AND DATE(bi.invoice_date) BETWEEN $${paramIndex - 2} AND $${paramIndex - 1}` : ''}
        ${start_date && !end_date ? `AND DATE(bi.invoice_date) >= $${paramIndex - 1}` : ''}
        ${end_date && !start_date ? `AND DATE(bi.invoice_date) <= $${paramIndex - 1}` : ''}
        GROUP BY p.patient_id, p.first_name, p.last_name, p.umr_no
        ORDER BY total_billed DESC
        LIMIT 10
      `;

      const topPatientsResult = await client.query(
        topPatientsQuery, 
        values.slice(0, start_date || end_date ? values.length : 1)
      );

      // 6. Daily Summary (Last 30 days)
      const dailySummaryQuery = `
        SELECT 
          DATE(invoice_date) as date,
          COUNT(*) as invoices_count,
          COALESCE(SUM(total_amount), 0) as total_amount,
          COALESCE(SUM(CASE WHEN is_paid = true THEN final_amount ELSE 0 END), 0) as paid_amount,
          COALESCE(SUM(CASE WHEN is_paid = false THEN final_amount ELSE 0 END), 0) as unpaid_amount
        FROM billing_invoice
        WHERE hospital_id = $1
          AND invoice_date >= CURRENT_DATE - INTERVAL '30 days'
        GROUP BY DATE(invoice_date)
        ORDER BY date DESC
      `;

      const dailySummaryResult = await client.query(dailySummaryQuery, [hospital_id]);

      // 7. Discount Usage Statistics
      const discountStatsQuery = `
        SELECT 
          dm.discount_id,
          dm.discount_code,
          dm.discount_name,
          dm.discount_type,
          dm.discount_value,
          COUNT(bi.id) as usage_count
        FROM discount_master dm
        LEFT JOIN billing_invoice bi ON dm.discount_id = bi.discount_id AND bi.hospital_id = $1
        WHERE dm.hospital_id = $1 AND dm.is_active = true
        ${start_date && end_date ? `AND DATE(bi.invoice_date) BETWEEN $${paramIndex - 2} AND $${paramIndex - 1}` : ''}
        ${start_date && !end_date ? `AND DATE(bi.invoice_date) >= $${paramIndex - 1}` : ''}
        ${end_date && !start_date ? `AND DATE(bi.invoice_date) <= $${paramIndex - 1}` : ''}
        GROUP BY dm.discount_id, dm.discount_code, dm.discount_name, dm.discount_type, dm.discount_value
        ORDER BY usage_count DESC
      `;

      const discountStatsResult = await client.query(
        discountStatsQuery,
        values.slice(0, start_date || end_date ? values.length : 1)
      );

      // 8. Aging Analysis removed: no longer returning age buckets

      // 9. Overall Collection Efficiency
      const collectionEfficiencyQuery = `
        SELECT 
          COALESCE(SUM(bi.final_amount), 0) as total_due,
          COALESCE(SUM(bp.amount), 0) as total_collected,
          CASE 
            WHEN COALESCE(SUM(bi.final_amount), 0) = 0 THEN 0
            ELSE ROUND((COALESCE(SUM(bp.amount), 0) / COALESCE(SUM(bi.final_amount), 0)) * 100, 2)
          END as collection_percentage
        FROM billing_invoice bi
        LEFT JOIN billing_payments bp ON bi.id = bp.invoice_id
        WHERE bi.hospital_id = $1
          AND bi.is_paid = true
      `;

      const collectionResult = await client.query(collectionEfficiencyQuery, [hospital_id]);

      // Prepare final response
      const statistics = {
        // Summary metrics
        summary: {
          total_invoices: parseInt(summary.total_invoices || 0),
          paid_invoices: parseInt(summary.paid_invoices || 0),
          unpaid_invoices: parseInt(summary.unpaid_invoices || 0),
          total_billed_amount: parseFloat(summary.total_billed_amount || 0),
          total_paid_amount: parseFloat(summary.total_paid_amount || 0),
          total_unpaid_amount: parseFloat(summary.total_unpaid_amount || 0),
          avg_invoice_amount: parseFloat(summary.avg_invoice_amount || 0),
          collection_efficiency: parseFloat(collectionResult.rows[0]?.collection_percentage || 0),
          first_invoice_date: summary.first_invoice_date,
          last_invoice_date: summary.last_invoice_date,
          // Payment summary
          total_payments: parseInt(paymentSummary.total_payments || 0),
          total_payment_amount: parseFloat(paymentSummary.total_payment_amount || 0),
          avg_payment_amount: parseFloat(paymentSummary.avg_payment_amount || 0),
          unique_patients_paid: parseInt(paymentSummary.unique_patients_paid || 0),
          unique_invoices_paid: parseInt(paymentSummary.unique_invoices_paid || 0),
          first_payment_date: paymentSummary.first_payment_date,
          last_payment_date: paymentSummary.last_payment_date
        },

        // Payment mode distribution
        payment_modes: paymentModes,

        // Monthly trends (last 12 months)
        trends: trends,

        // Top patients
        top_patients: topPatientsResult.rows.map(row => ({
          patient_id: row.patient_id,
          name: `${row.first_name} ${row.last_name}`,
          umr_no: row.umr_no,
          invoice_count: parseInt(row.invoice_count),
          total_billed: parseFloat(row.total_billed),
          total_paid: parseFloat(row.total_paid),
          total_unpaid: parseFloat(row.total_unpaid)
        })),

        // Daily summary (last 30 days)
        daily_summary: dailySummaryResult.rows.map(row => ({
          date: row.date,
          invoices_count: parseInt(row.invoices_count),
          total_amount: parseFloat(row.total_amount),
          paid_amount: parseFloat(row.paid_amount),
          unpaid_amount: parseFloat(row.unpaid_amount)
        })),

        // Discount statistics
        discount_stats: discountStatsResult.rows.map(row => ({
          discount_id: row.discount_id,
          discount_code: row.discount_code,
          discount_name: row.discount_name,
          discount_type: row.discount_type,
          discount_value: parseFloat(row.discount_value),
          usage_count: parseInt(row.usage_count || 0),
          total_discount_given: parseFloat(row.total_discount_given || 0)
        })),

        // Aging analysis: removed
      };

      res.status(200).json({
        success: true,
        message: 'Invoice statistics retrieved successfully',
        data: statistics,
        filters: {
          hospital_id,
          start_date: start_date || null,
          end_date: end_date || null
        }
      });

    } catch (error) {
      console.error('Error fetching invoice statistics:', error);
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error in getInvoiceStatistics:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching invoice statistics',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};

// Get comprehensive Admission-Wise Billing Statement (Interim / Final)
export const getAdmissionBillingStatement = async (req, res) => {
  try {
    const { admission_id } = req.params;
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);

    // 1. Fetch admission and patient info
    const admRes = await pool.query(
      `SELECT 
         a.admission_id, a.admission_number, a.admission_time, a.discharge_time, a.status as admission_status,
         a.admission_type, a.diagnosis,
         p.patient_id, p.umr_no, p.first_name, p.last_name, p.gender, p.age,
         b.bed_number, w.ward_name, r.room_name,
         CONCAT(e.first_name, ' ', e.last_name) as doctor_name
       FROM admissions a
       JOIN patients p ON p.patient_id = a.patient_id
       LEFT JOIN beds b ON b.bed_id = a.bed_id
       LEFT JOIN rooms r ON r.room_code = b.room_code
       LEFT JOIN wards w ON w.ward_code = b.ward_code OR w.ward_code = r.ward_code
       LEFT JOIN employees e ON e.employee_id = a.doctor_id
       WHERE a.admission_id = $1 AND a.hospital_id = $2`,
      [admission_id, hospital_id]
    );

    if (admRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Admission record not found' });
    }
    const admission = admRes.rows[0];

    // 2. Fetch all invoices linked to this admission (or patient stay)
    const invoicesRes = await pool.query(
      `SELECT 
         bi.*,
         dm.discount_code, dm.discount_name, dm.discount_type, dm.discount_value,
         COALESCE(
           json_agg(
             json_build_object(
               'item_id', bii.id,
               'service_id', bii.service_id,
               'service_name', bii.service_name,
               'quantity', bii.quantity,
               'unit_price', bii.unit_price,
               'total_price', bii.total_price
             )
           ) FILTER (WHERE bii.id IS NOT NULL),
           '[]'
         ) as invoice_items
       FROM billing_invoice bi
       LEFT JOIN billing_invoice_items bii ON bii.invoice_id = bi.id
       LEFT JOIN discount_master dm ON bi.discount_id = dm.discount_id
       WHERE (bi.admission_id = $1 OR (bi.patient_id = $2 AND bi.created_at >= $3))
         AND bi.hospital_id = $4
       GROUP BY bi.id, dm.discount_id
       ORDER BY bi.created_at ASC`,
      [admission_id, admission.patient_id, admission.admission_time, hospital_id]
    );

    // 3. Fetch all advance payments / deposits linked to this admission
    const depositsRes = await pool.query(
      `SELECT ap.*, CONCAT(e.first_name, ' ', e.last_name) as received_by_name
       FROM advance_payments ap
       LEFT JOIN employees e ON e.employee_id = ap.received_by
       WHERE (ap.admission_id = $1 OR (ap.patient_id = $2 AND ap.received_at >= $3))
         AND ap.hospital_id = $4
       ORDER BY ap.received_at ASC`,
      [admission_id, admission.patient_id, admission.admission_time, hospital_id]
    );

    // 4. Financial Calculations
    let grossCharges = 0;
    let totalDiscount = 0;
    let netInvoiced = 0;
    let paidOnInvoices = 0;

    for (const inv of invoicesRes.rows) {
      const gross = parseFloat(inv.total_amount || 0);
      const net = parseFloat(inv.final_amount || inv.total_amount || 0);
      grossCharges += gross;
      totalDiscount += Math.max(0, gross - net);
      netInvoiced += net;
      if (inv.is_paid) {
        paidOnInvoices += net;
      }
    }

    let totalDeposits = 0;
    for (const dep of depositsRes.rows) {
      if (dep.is_clear) {
        totalDeposits += parseFloat(dep.amount || 0);
      }
    }

    // Balance calculation:
    // Total cost = netInvoiced
    // Total credits = paidOnInvoices (if paid at billing counter) + totalDeposits (if not already applied)
    const netOutstanding = Math.max(0, netInvoiced - (paidOnInvoices + totalDeposits));
    const refundDue = (paidOnInvoices + totalDeposits) > netInvoiced ? (paidOnInvoices + totalDeposits) - netInvoiced : 0;

    return res.status(200).json({
      success: true,
      data: {
        admission,
        invoices: invoicesRes.rows,
        advance_payments: depositsRes.rows,
        statement_summary: {
          gross_charges: grossCharges,
          total_discount: totalDiscount,
          net_invoiced: netInvoiced,
          paid_on_invoices: paidOnInvoices,
          total_deposits: totalDeposits,
          net_outstanding: netOutstanding,
          refund_due: refundDue,
          is_settled: netOutstanding === 0,
        }
      }
    });

  } catch (error) {
    console.error('Error fetching admission billing statement:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch admission billing statement',
      error: error.message
    });
  }
};