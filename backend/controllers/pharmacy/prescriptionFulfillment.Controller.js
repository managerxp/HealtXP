import pool from "../../config/database.js";

// Get all prescription fulfillments
export const getAllPrescriptionFulfillments = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id is provided
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required as a query parameter"
      });
    }

    // Query to fetch fulfillments with their invoices and invoice items
    const query = `
      SELECT 
        pf.*,
        json_agg(DISTINCT jsonb_build_object(
          'invoice_id', pi.invoice_id,
          'invoice_number', pi.invoice_number,
          'total_amount', pi.total_amount,
          'is_paid', pi.is_paid,
          'payment_method', pi.payment_method,
          'payment_reference', pi.payment_reference,
          'created_at', pi.created_at,
          'items', (
            SELECT json_agg(jsonb_build_object(
              'invoice_item_id', pii.invoice_item_id,
              'item_id', pii.item_id,
              'uom_id', pii.uom_id,
              'pack_size', pii.pack_size,
              'quantity', pii.quantity,
              'rate', pii.rate,
              'total_amount', pii.total_amount,
              'item_name', im.item_name,
              'item_code', im.item_code,
              'uom_name', uom.uom_name
            ))
            FROM pharmacy_invoice_items pii
            LEFT JOIN items_master im ON pii.item_id = im.item_id
            LEFT JOIN uom_master uom ON pii.uom_id = uom.uom_id
            WHERE pii.invoice_id = pi.invoice_id
          )
        )) FILTER (WHERE pi.invoice_id IS NOT NULL) as invoices
      FROM prescription_fulfillment pf
      LEFT JOIN pharmacy_invoices pi ON pf.fulfillment_id = pi.fulfillment_id
      WHERE pf.hospital_id = $1
      GROUP BY pf.fulfillment_id
      ORDER BY pf.fulfillment_date DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    // Format the response data
    const formattedData = result.rows.map(row => {
      // Parse medications_dispensed if it's a string
      let medications = row.medications_dispensed;
      if (typeof medications === 'string') {
        try {
          medications = JSON.parse(medications);
        } catch (e) {
          medications = [];
        }
      }

      return {
        ...row,
        medications_dispensed: medications,
        // If there are no invoices, set invoices as empty array
        invoices: row.invoices || []
      };
    });

    // Calculate summary statistics
    let totalInvoices = 0;
    let totalPaid = 0;
    let totalUnpaid = 0;
    let totalAmount = 0;

    formattedData.forEach(fulfillment => {
      if (fulfillment.invoices && fulfillment.invoices.length > 0) {
        fulfillment.invoices.forEach(invoice => {
          totalInvoices++;
          if (invoice.is_paid) {
            totalPaid++;
          } else {
            totalUnpaid++;
          }
          totalAmount += parseFloat(invoice.total_amount || 0);
        });
      }
    });

    const summary = {
      total_fulfillments: formattedData.length,
      total_invoices: totalInvoices,
      total_paid_invoices: totalPaid,
      total_unpaid_invoices: totalUnpaid,
      total_amount: totalAmount,
      total_patients: new Set(formattedData.map(f => f.patient_id)).size
    };

    res.status(200).json({
      success: true,
      message: "Prescription fulfillments retrieved successfully",
      data: formattedData,
      count: formattedData.length,
      summary: summary
    });
  } catch (error) {
    console.error("Error fetching prescription fulfillments:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch prescription fulfillments",
      error: error.message,
    });
  }
};

// Get recent prescription fulfillments
export const getRecentPrescriptionFulfillments = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT 
        pf.fulfillment_id,
        pf.prescription_id,
        pf.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name
      FROM prescription_fulfillment pf
      JOIN patients p ON pf.patient_id = p.patient_id
      ORDER BY pf.fulfillment_date DESC
      LIMIT 20
    `);
        
    res.status(200).json({
      success: true,
      message: "Recent prescription fulfillments retrieved successfully",
      recentPrescriptionFulfillments: result.rows,
    });
  } catch (error) {
    console.error("Error fetching recent prescription fulfillments:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch recent prescription fulfillments",
      error: error.message,
    });
  }
};

// Get all prescription fulfillment details
export const getPrescriptionFulfillmentDetails = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        pf.fulfillment_id,
        pf.prescription_id,
        pf.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.age,
        p.gender,
        p.blood_group,
        p.date_of_birth,
        
        pf.casesheet_id,
        cs.chief_complaint,
        cs.history_of_present_illness,
        cs.past_medical_history,
        cs.medications,
        cs.allergies,
        cs.nursing_notes,
        cs.medical_notes,
        cs.preferred_departments,
        cs.status as case_sheet_status,
        cs.created_at as case_sheet_created,
        
        pf.medications_dispensed,
        pf.verification_remarks,
        pf.fulfilled_by,
        CONCAT(e.first_name, ' ', e.last_name) AS fulfilled_by_name,
        e.designation as fulfilled_by_designation,
        e.specialization as fulfilled_by_specialization,
        
        pf.fulfillment_date,
        pf.created_at,
        
        pr.prescription_date,
        pr.diagnosis,
        pr.notes as prescription_notes,
        pr.prescribed_by,
        CONCAT(emp.first_name, ' ', emp.last_name) AS prescribed_by_name,
        emp.designation as prescribed_by_designation
        
      FROM prescription_fulfillment pf
      
      JOIN patients p ON pf.patient_id = p.patient_id
      LEFT JOIN casesheets cs ON pf.casesheet_id = cs.casesheet_id
      LEFT JOIN prescriptions pr ON pf.prescription_id = pr.prescription_id
      LEFT JOIN employees e ON pf.fulfilled_by = e.employee_id
      LEFT JOIN employees emp ON pr.prescribed_by = emp.employee_id
      
      ORDER BY pf.fulfillment_date DESC
    `);

    res.status(200).json({
      success: true,
      message: "Prescription fulfillment details retrieved successfully",
      prescriptionFulfillmentDetails: result.rows,
    });
  } catch (error) {
    console.error("Error fetching prescription fulfillment details:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch prescription fulfillment details",
      error: error.message,
    });
  }
};

// Get fulfillment by prescription ID
export const getFulfillmentByPrescriptionId = async (req, res) => {
  const { prescription_id } = req.params;
  try {
    const result = await pool.query(`
      SELECT
        pf.fulfillment_id,
        pf.prescription_id,
        pf.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.date_of_birth,
        
        pf.casesheet_id,
        pf.medications_dispensed,
        pf.verification_remarks,
        pf.fulfilled_by,
        CONCAT(e.first_name, ' ', e.last_name) AS fulfilled_by_name,
        e.designation as fulfilled_by_designation,
        
        pf.fulfillment_date,
        pf.created_at,
        
        pr.prescription_date
        
      FROM prescription_fulfillment pf
      JOIN patients p ON pf.patient_id = p.patient_id
      JOIN prescriptions pr ON pf.prescription_id = pr.prescription_id
      LEFT JOIN employees e ON pf.fulfilled_by = e.employee_id
      
      WHERE pf.prescription_id = $1
    `, [prescription_id]);
    
    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No fulfillment found for the given prescription ID",
      });
    }
    
    res.status(200).json({
      success: true,
      message: "Prescription fulfillment retrieved successfully",
      prescriptionFulfillment: result.rows[0],
    });
  } catch (error) {
    console.error("Error fetching prescription fulfillment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch prescription fulfillment",
      error: error.message,
    });
  }
};

// Create new prescription fulfillment
export const createPrescriptionFulfillment = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      prescription_id,
      patient_id,
      casesheet_id,
      medications_dispensed,
      verification_remarks,
      fulfilled_by,
      hospital_id,
      store_id  // Added store_id - required for invoice
    } = req.body;

    console.log('Received medications_dispensed:', medications_dispensed);

    // Validate required fields
    if (!prescription_id || !patient_id || !medications_dispensed || !hospital_id || !store_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "prescription_id, patient_id, hospital_id, store_id, and medications_dispensed are required"
      });
    }

    // Parse medications_dispensed if it's a string
    let medicationsData = medications_dispensed;
    if (typeof medications_dispensed === 'string') {
      try {
        medicationsData = JSON.parse(medications_dispensed);
      } catch (parseError) {
        console.error('JSON Parse Error:', parseError);
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: "Invalid JSON format for medications_dispensed",
          error: parseError.message
        });
      }
    }

    // Validate medicationsData is an array
    if (!Array.isArray(medicationsData)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "medications_dispensed must be an array",
      });
    }

    // Validate medicationsData is not empty
    if (medicationsData.length === 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "medications_dispensed cannot be empty",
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
        message: "Hospital not found"
      });
    }

    // Validate patient exists
    const patientCheck = await client.query(
      'SELECT patient_id FROM patients WHERE patient_id = $1',
      [patient_id]
    );
    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Patient not found"
      });
    }

    // Validate store exists
    const storeCheck = await client.query(
      'SELECT store_id FROM store_master WHERE store_id = $1 AND hospital_id = $2',
      [store_id, hospital_id]
    );
    if (storeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "Store not found for this hospital"
      });
    }

    // Validate prescription exists if provided
    if (prescription_id) {
      const prescriptionCheck = await client.query(
        'SELECT prescription_id FROM prescriptions WHERE prescription_id = $1',
        [prescription_id]
      );
      if (prescriptionCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Prescription not found"
        });
      }
    }

    // Validate casesheet exists if provided
    if (casesheet_id) {
      const casesheetCheck = await client.query(
        'SELECT casesheet_id FROM casesheets WHERE casesheet_id = $1',
        [casesheet_id]
      );
      if (casesheetCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Casesheet not found"
        });
      }
    }

    // Validate employee exists if provided
    if (fulfilled_by) {
      const employeeCheck = await client.query(
        'SELECT employee_id FROM employees WHERE employee_id = $1',
        [fulfilled_by]
      );
      if (employeeCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: "Employee not found"
        });
      }
    }

    // Clean and validate each medication object
    const cleanedMedications = medicationsData.map(med => ({
      drug_name: med.drug_name || '',
      dosage: med.dosage || '',
      quantity_prescribed: parseInt(med.quantity_prescribed) || 0,
      quantity_dispensed: parseInt(med.quantity_dispensed) || 0,
      item_id: med.item_id || null,
      item_name: med.item_name || '',
      batch_number: med.batch_number || '',
      store_id: med.store_id || store_id,
      store_name: med.store_name || '',
      frequency: med.frequency || '',
      food_timing: med.food_timing || '',
      instructions: med.instructions || '',
      unit_price: parseFloat(med.unit_price) || 0,
      total_price: parseFloat(med.total_price) || 0,
      expiry_date: med.expiry_date || null,
      uom_id: med.uom_id || null,
      pack_size: med.pack_size || '',
      rate: parseFloat(med.unit_price) || 0
    }));

    console.log('Cleaned medications:', cleanedMedications);

    // Convert array of objects to JSON string for PostgreSQL
    const medicationsJson = JSON.stringify(cleanedMedications);
    
    // Calculate totals
    const totalMedications = cleanedMedications.length;
    const totalQuantityDispensed = cleanedMedications.reduce((sum, med) => sum + (med.quantity_dispensed || 0), 0);
    const totalAmount = cleanedMedications.reduce((sum, med) => sum + (med.total_price || 0), 0);

    // Get patient details for encounter record
    let patientDetails = { patient_id: patient_id };
    try {
      const patientQuery = await client.query(
        `SELECT first_name, last_name FROM patients WHERE patient_id = $1`,
        [patient_id]
      );
      
      if (patientQuery.rows.length > 0) {
        const patient = patientQuery.rows[0];
        patientDetails.patient_name = `${patient.first_name} ${patient.last_name}`;
      }
    } catch (err) {
      console.log('Could not fetch patient details:', err.message);
      // Continue without patient name - not critical
    }
    
    // Get fulfilled by employee details (optional)
    let fulfilledByDetails = { employee_id: fulfilled_by };
    try {
      if (fulfilled_by) {
        const employeeQuery = await client.query(
          `SELECT first_name, last_name FROM employees WHERE employee_id = $1`,
          [fulfilled_by]
        );
        if (employeeQuery.rows.length > 0) {
          const employee = employeeQuery.rows[0];
          fulfilledByDetails.employee_name = `${employee.first_name} ${employee.last_name}`;
        }
      }
    } catch (err) {
      console.log('Could not fetch employee details:', err.message);
      // Continue without employee name - not critical
    }

    // Insert prescription fulfillment with hospital_id
    const fulfillmentQuery = `
      INSERT INTO prescription_fulfillment 
      (hospital_id, prescription_id, patient_id, casesheet_id, medications_dispensed, verification_remarks, fulfilled_by)
      VALUES ($1, $2, $3, $4, $5::jsonb, $6, $7)
      RETURNING *
    `;

    const fulfillmentValues = [
      hospital_id,
      prescription_id,
      patient_id,
      casesheet_id || null,
      medicationsJson,
      verification_remarks || '',
      fulfilled_by || req.user?.id || null
    ];

    const result = await client.query(fulfillmentQuery, fulfillmentValues);
    const fulfillmentRecord = result.rows[0];

    // Generate invoice number
    const invoiceNumber = `INV-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    
    // Create pharmacy invoice
    const invoiceQuery = `
      INSERT INTO pharmacy_invoices (
        hospital_id,
        fulfillment_id,
        store_id,
        patient_id,
        casesheet_id,
        invoice_number,
        total_amount,
        is_paid,
        payment_method,
        payment_reference,
        created_by
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;

    const invoiceValues = [
      hospital_id,
      fulfillmentRecord.fulfillment_id,
      store_id,
      patient_id,
      casesheet_id || null,
      invoiceNumber,
      totalAmount,
      false, // is_paid is false by default
      null, // payment_method
      null, // payment_reference
      fulfilled_by || req.user?.id || null
    ];

    const invoiceResult = await client.query(invoiceQuery, invoiceValues);
    const invoiceRecord = invoiceResult.rows[0];

    // Create pharmacy invoice items
    const invoiceItemsQuery = `
      INSERT INTO pharmacy_invoice_items (
        invoice_id,
        item_id,
        uom_id,
        pack_size,
        quantity,
        rate,
        total_amount
      ) VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
    `;

    const invoiceItems = [];
    for (const med of cleanedMedications) {
      if (med.item_id && med.quantity_dispensed > 0) {
        const itemResult = await client.query(invoiceItemsQuery, [
          invoiceRecord.invoice_id,
          med.item_id,
          med.uom_id || null,
          med.pack_size || '',
          med.quantity_dispensed,
          med.rate || med.unit_price || 0,
          med.total_price || 0
        ]);
        invoiceItems.push(itemResult.rows[0]);
      }
    }

    // Create patient encounter record for prescription fulfillment with hospital_id
    const encounterQuery = `
      INSERT INTO patient_encounters (
        hospital_id,
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by
      ) VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    
    // Prepare encounter details for prescription fulfillment
    const encounterDetails = {
      action: 'prescription_fulfilled',
      fulfillment_id: fulfillmentRecord.fulfillment_id,
      invoice_id: invoiceRecord.invoice_id,
      invoice_number: invoiceRecord.invoice_number,
      prescription_info: {
        prescription_id: prescription_id
      },
      fulfillment_summary: {
        total_medications: totalMedications,
        total_quantity_dispensed: totalQuantityDispensed,
        total_amount: totalAmount,
        verification_remarks: verification_remarks || ''
      },
      invoice_info: {
        invoice_id: invoiceRecord.invoice_id,
        invoice_number: invoiceRecord.invoice_number,
        total_amount: totalAmount,
        is_paid: false,
        store_id: store_id
      },
      patient_info: patientDetails,
      personnel: {
        fulfilled_by: fulfilledByDetails.employee_id,
        fulfilled_by_name: fulfilledByDetails.employee_name || 'Not Specified'
      },
      timestamp: new Date().toISOString()
    };
    
    const encounterValues = [
      hospital_id,
      patient_id,
      casesheet_id || null,
      'drug_fulfillment',
      encounterDetails,
      fulfilled_by || req.user?.id || null
    ];
    
    const encounterResult = await client.query(encounterQuery, encounterValues);

    await client.query('COMMIT');
    
    res.status(201).json({
      success: true,
      message: "Prescription fulfillment created successfully with invoice",
      data: {
        prescription_fulfillment: fulfillmentRecord,
        invoice: invoiceRecord,
        invoice_items: invoiceItems,
        patient_encounter: encounterResult.rows[0]
      }
    });

  } catch (error) {
    // Don't call ROLLBACK if transaction is already aborted
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.log('Rollback error (likely already aborted):', rollbackError.message);
    }
    
    console.error("Error creating prescription fulfillment:", error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: "Invalid prescription, patient, casesheet ID, hospital ID, or store ID",
        error: error.detail
      });
    }
    
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: "Prescription already fulfilled or duplicate invoice number",
      });
    }

    if (error.code === '22P02') {
      return res.status(400).json({
        success: false,
        message: "Invalid JSON data format",
        error: error.detail,
        hint: "Make sure all JSON keys and values are properly formatted"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create prescription fulfillment",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};

// Edit/Update prescription fulfillment
export const updatePrescriptionFulfillment = async (req, res) => {
  const { fulfillment_id } = req.params;
  const {
    medications_dispensed,
    verification_remarks,
    fulfilled_by
  } = req.body;

  try {
    // Check if fulfillment exists
    const checkResult = await pool.query(`
      SELECT * FROM prescription_fulfillment WHERE fulfillment_id = $1
    `, [fulfillment_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Prescription fulfillment not found",
      });
    }

    // Parse medications_dispensed if it's a string
    let medicationsData = medications_dispensed;
    if (typeof medications_dispensed === 'string' && medications_dispensed) {
      try {
        medicationsData = JSON.parse(medications_dispensed);
      } catch (parseError) {
        return res.status(400).json({
          success: false,
          message: "Invalid JSON format for medications_dispensed",
        });
      }
    }

    const result = await pool.query(`
      UPDATE prescription_fulfillment 
      SET 
        medications_dispensed = COALESCE($1, medications_dispensed),
        verification_remarks = COALESCE($2, verification_remarks),
        fulfilled_by = COALESCE($3, fulfilled_by),
        fulfillment_date = CURRENT_TIMESTAMP
      WHERE fulfillment_id = $4
      RETURNING *
    `, [
      medicationsData,
      verification_remarks,
      fulfilled_by,
      fulfillment_id
    ]);

    res.status(200).json({
      success: true,
      message: "Prescription fulfillment updated successfully",
      prescriptionFulfillment: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating prescription fulfillment:", error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: "Invalid employee ID for fulfilled_by",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update prescription fulfillment",
      error: error.message,
    });
  }
};

// Delete prescription fulfillment
export const deletePrescriptionFulfillment = async (req, res) => {
  const { fulfillment_id } = req.params;

  try {
    // Check if fulfillment exists
    const checkResult = await pool.query(`
      SELECT * FROM prescription_fulfillment WHERE fulfillment_id = $1
    `, [fulfillment_id]);

    if (checkResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Prescription fulfillment not found",
      });
    }

    const result = await pool.query(`
      DELETE FROM prescription_fulfillment 
      WHERE fulfillment_id = $1 
      RETURNING *
    `, [fulfillment_id]);

    res.status(200).json({
      success: true,
      message: "Prescription fulfillment deleted successfully",
      deletedPrescriptionFulfillment: result.rows[0],
    });
  } catch (error) {
    console.error("Error deleting prescription fulfillment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete prescription fulfillment",
      error: error.message,
    });
  }
};

// Get fulfillment by ID
export const getFulfillmentById = async (req, res) => {
  const { fulfillment_id } = req.params;
  
  try {
    // First, get the fulfillment details with patient and employee info
    const fulfillmentQuery = `
      SELECT
        pf.*,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        CONCAT(e.first_name, ' ', e.last_name) AS fulfilled_by_name,
        e.designation as fulfilled_by_designation
      FROM prescription_fulfillment pf
      JOIN patients p ON pf.patient_id = p.patient_id
      LEFT JOIN employees e ON pf.fulfilled_by = e.employee_id
      WHERE pf.fulfillment_id = $1
    `;
    
    const fulfillmentResult = await pool.query(fulfillmentQuery, [fulfillment_id]);
    
    if (fulfillmentResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "No fulfillment found for the given ID",
      });
    }
    
    const fulfillment = fulfillmentResult.rows[0];
    
    // Parse medications_dispensed if it's a string
    if (typeof fulfillment.medications_dispensed === 'string') {
      try {
        fulfillment.medications_dispensed = JSON.parse(fulfillment.medications_dispensed);
      } catch (e) {
        fulfillment.medications_dispensed = [];
      }
    }
    
    // Fetch invoice details for this fulfillment
    const invoiceQuery = `
      SELECT 
        pi.*,
        json_agg(jsonb_build_object(
          'invoice_item_id', pii.invoice_item_id,
          'item_id', pii.item_id,
          'item_name', im.item_name,
          'item_code', im.item_code,
          'uom_id', pii.uom_id,
          'uom_name', uom.uom_name,
          'pack_size', pii.pack_size,
          'quantity', pii.quantity,
          'rate', pii.rate,
          'total_amount', pii.total_amount
        )) as items
      FROM pharmacy_invoices pi
      LEFT JOIN pharmacy_invoice_items pii ON pi.invoice_id = pii.invoice_id
      LEFT JOIN items_master im ON pii.item_id = im.item_id
      LEFT JOIN uom_master uom ON pii.uom_id = uom.uom_id
      WHERE pi.fulfillment_id = $1
      GROUP BY pi.invoice_id
      ORDER BY pi.created_at DESC
    `;
    
    const invoiceResult = await pool.query(invoiceQuery, [fulfillment_id]);
    
    // Add invoices to the response
    fulfillment.invoices = invoiceResult.rows || [];
    
    // Calculate summary
    let totalAmount = 0;
    let totalPaid = 0;
    let totalUnpaid = 0;
    
    fulfillment.invoices.forEach(invoice => {
      totalAmount += parseFloat(invoice.total_amount || 0);
      if (invoice.is_paid) {
        totalPaid++;
      } else {
        totalUnpaid++;
      }
    });
    
    const summary = {
      total_invoices: fulfillment.invoices.length,
      total_amount: totalAmount,
      total_paid: totalPaid,
      total_unpaid: totalUnpaid,
      total_medications: fulfillment.medications_dispensed?.length || 0
    };
    
    res.status(200).json({
      success: true,
      message: "Prescription fulfillment retrieved successfully",
      data: {
        fulfillment: fulfillment,
        invoices: fulfillment.invoices,
        summary: summary
      }
    });
  } catch (error) {
    console.error("Error fetching prescription fulfillment:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch prescription fulfillment",
      error: error.message,
    });
  }
};

//create mar fullfillment
export const createMarFulfillment = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query('BEGIN');
    
    const {
      mar_id,
      patient_id,
      casesheet_id,
      medications_dispensed,
      verification_remarks,
      fulfilled_by
    } = req.body;

    console.log('Received medications_dispensed:', medications_dispensed);

    // Validate required fields
    if (!mar_id || !patient_id || !medications_dispensed) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "mar_id, patient_id, and medications_dispensed are required"
      });
    }

    // Parse medications_dispensed if it's a string
    let medicationsData = medications_dispensed;
    if (typeof medications_dispensed === 'string') {
      try {
        medicationsData = JSON.parse(medications_dispensed);
      } catch (parseError) {
        console.error('JSON Parse Error:', parseError);
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: "Invalid JSON format for medications_dispensed",
          error: parseError.message
        });
      }
    }

    // Validate medicationsData is an array
    if (!Array.isArray(medicationsData)) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: "medications_dispensed must be an array",
      });
    }

    // Clean and validate each medication object
    const cleanedMedications = medicationsData.map(med => ({
      drug_name: med.drug_name || '',
      dosage: med.dosage || '',
      quantity_prescribed: parseInt(med.quantity_prescribed) || 0,
      quantity_dispensed: parseInt(med.quantity_dispensed) || 0,
      item_id: med.item_id || null,
      item_name: med.item_name || '',
      batch_number: med.batch_number || '',
      store_id: med.store_id || null,
      store_name: med.store_name || '',
      frequency: med.frequency || '',
      food_timing: med.food_timing || '',
      instructions: med.instructions || '',
      unit_price: parseFloat(med.unit_price) || 0,
      total_price: parseFloat(med.total_price) || 0,
      expiry_date: med.expiry_date || null
    }));

    console.log('Cleaned medications:', cleanedMedications);

    // Convert array of objects to JSON string for PostgreSQL
    const medicationsJson = JSON.stringify(cleanedMedications);
    
    // Get patient details for encounter record
    let patientDetails = { patient_id: patient_id };
    try {
      const patientQuery = await client.query(
        `SELECT first_name, last_name FROM patients WHERE patient_id = $1`,
        [patient_id]
      );
      
      if (patientQuery.rows.length > 0) {
        const patient = patientQuery.rows[0];
        patientDetails.patient_name = `${patient.first_name} ${patient.last_name}`;
      }
    } catch (err) {
      console.log('Could not fetch patient details:', err.message);
      // Continue without patient name - not critical
    }
    
    // Get fulfilled by employee details (optional)
    let fulfilledByDetails = { employee_id: fulfilled_by };
    try {
      if (fulfilled_by) {
        const employeeQuery = await client.query(
          `SELECT first_name, last_name FROM employees WHERE employee_id = $1`,
          [fulfilled_by]
        );
        if (employeeQuery.rows.length > 0) {
          const employee = employeeQuery.rows[0];
          fulfilledByDetails.employee_name = `${employee.first_name} ${employee.last_name}`;
        }
      }
    } catch (err) {
      console.log('Could not fetch employee details:', err.message);
      // Continue without employee name - not critical
    }

    // Insert prescription fulfillment
    const fulfillmentQuery = `
      INSERT INTO prescription_fulfillment 
      (mar_id, patient_id, casesheet_id, medications_dispensed, verification_remarks, fulfilled_by)
      VALUES ($1, $2, $3, $4::jsonb, $5, $6)
      RETURNING *
    `;

    const fulfillmentValues = [
      mar_id,
      patient_id,
      casesheet_id || null,
      medicationsJson,
      verification_remarks || '',
      fulfilled_by || req.user?.id || null
    ];

    const result = await client.query(fulfillmentQuery, fulfillmentValues);
    const fulfillmentRecord = result.rows[0];

    // Update MAR record to mark as fulfilled
    const updateMarQuery = `
      UPDATE medication_administration_record 
      SET is_fullfilled = true 
      WHERE mar_id = $1
      RETURNING *
    `;
    
    const marUpdateResult = await client.query(updateMarQuery, [mar_id]);
    
    if (marUpdateResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: "MAR record not found"
      });
    }

    console.log('MAR record updated:', marUpdateResult.rows[0]);

    // Create patient encounter record for prescription fulfillment
    const encounterQuery = `
      INSERT INTO patient_encounters (
        patient_id,
        casesheet_id,
        encounter_type,
        encounter_details,
        created_by
      ) VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    
    // Calculate totals
    const totalMedications = cleanedMedications.length;
    const totalQuantityDispensed = cleanedMedications.reduce((sum, med) => sum + (med.quantity_dispensed || 0), 0);
    const totalPrice = cleanedMedications.reduce((sum, med) => sum + (med.total_price || 0), 0);
    
    // Prepare encounter details for prescription fulfillment
    const encounterDetails = {
      action: 'prescription_fulfilled',
      fulfillment_id: fulfillmentRecord.fulfillment_id,
      prescription_info: {
        mar_id: mar_id
      },
      fulfillment_summary: {
        total_medications: totalMedications,
        total_quantity_dispensed: totalQuantityDispensed,
        total_price: totalPrice,
        verification_remarks: verification_remarks || ''
      },
      patient_info: patientDetails,
      personnel: {
        fulfilled_by: fulfilledByDetails.employee_id,
        fulfilled_by_name: fulfilledByDetails.employee_name || 'Not Specified'
      },
      timestamp: new Date().toISOString()
    };
    
    const encounterValues = [
      patient_id,
      casesheet_id || null,
      'drug_fulfillment',
      encounterDetails,
      fulfilled_by || req.user?.id || null
    ];
    
    const encounterResult = await client.query(encounterQuery, encounterValues);

    await client.query('COMMIT');
    
    res.status(201).json({
      success: true,
      message: "MAR fulfillment created successfully",
      data: {
        prescription_fulfillment: fulfillmentRecord,
        mar_record: marUpdateResult.rows[0],
        patient_encounter: encounterResult.rows[0]
      }
    });

  } catch (error) {
    // Don't call ROLLBACK if transaction is already aborted
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      console.log('Rollback error (likely already aborted):', rollbackError.message);
    }
    
    console.error("Error creating MAR fulfillment:", error);
    
    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: "Invalid MAR, patient, or casesheet ID",
      });
    }
    
    if (error.code === '23505') {
      return res.status(400).json({
        success: false,
        message: "MAR already fulfilled",
      });
    }

    if (error.code === '22P02') {
      return res.status(400).json({
        success: false,
        message: "Invalid JSON data format",
        error: error.detail,
        hint: "Make sure all JSON keys and values are properly formatted"
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create MAR fulfillment",
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};