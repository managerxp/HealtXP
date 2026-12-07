import pool from "../../config/database.js";


// CREATE - Add new drug issue
export const createDrugIssue = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query("BEGIN");

    const { 
      fulfillment_id, 
      patient_id, 
      medicines_issued, 
      remarks, 
      issued_by, 
      hospital_id,
      payment_method,
      payment_reference,
      total_amount 
    } = req.body;

    // Validate required fields
    if (!fulfillment_id || !patient_id || !medicines_issued || !issued_by || !hospital_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Fulfillment ID, Patient ID, Hospital ID, Medicines Issued, and Issued By are required fields"
      });
    }

    // Validate payment details
    if (!payment_method) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Payment method is required"
      });
    }

    if (!payment_reference) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Payment reference is required"
      });
    }

    // 1. Get fulfillment details
    const fulfillmentQuery = `
      SELECT prescription_id, casesheet_id 
      FROM prescription_fulfillment 
      WHERE fulfillment_id = $1 AND hospital_id = $2
    `;
    const fulfillmentResult = await client.query(fulfillmentQuery, [fulfillment_id, hospital_id]);
    
    if (fulfillmentResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Prescription fulfillment not found for this hospital"
      });
    }

    const prescription_id = fulfillmentResult.rows[0].prescription_id;
    const casesheet_id = fulfillmentResult.rows[0].casesheet_id;

    // Get patient and issuer details
    let patientDetails = { patient_id: patient_id };
    let issuerDetails = { employee_id: issued_by };
    
    try {
      const patientQuery = await client.query(
        `SELECT first_name, last_name FROM patients WHERE patient_id = $1 AND hospital_id = $2`,
        [patient_id, hospital_id]
      );
      if (patientQuery.rows.length > 0) {
        const patient = patientQuery.rows[0];
        patientDetails.patient_name = `${patient.first_name} ${patient.last_name}`;
      }
    } catch (err) {
      console.log('Could not fetch patient details:', err.message);
    }
    
    try {
      const issuerQuery = await client.query(
        `SELECT first_name, last_name FROM employees WHERE employee_id = $1 AND hospital_id = $2`,
        [issued_by, hospital_id]
      );
      if (issuerQuery.rows.length > 0) {
        const issuer = issuerQuery.rows[0];
        issuerDetails.employee_name = `${issuer.first_name} ${issuer.last_name}`;
      }
    } catch (err) {
      console.log('Could not fetch issuer details:', err.message);
    }

    // 2. Validate each medicine
    for (const medicine of medicines_issued) {
      if (!medicine.item_id || !medicine.dispensed_quantity || !medicine.store_id || !medicine.batch_no) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "Each medicine must have item_id, dispensed_quantity, store_id, and batch_no"
        });
      }

      const stockCheckQuery = `
        SELECT stock_id, current_qty, opening_qty 
        FROM item_stock 
        WHERE item_id = $1 
          AND store_id = $2 
          AND batch_no = $3 
          AND hospital_id = $4
          AND current_qty >= $5
          AND is_active = true
      `;
      
      const stockResult = await client.query(stockCheckQuery, [
        medicine.item_id,
        medicine.store_id,
        medicine.batch_no,
        hospital_id,
        medicine.dispensed_quantity
      ]);

      if (stockResult.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Insufficient stock for item_id: ${medicine.item_id}, batch: ${medicine.batch_no}`
        });
      }
    }

    // 3. Insert drug issue record
    const drugIssueQuery = `
      INSERT INTO drug_issues 
      (hospital_id, fulfillment_id, patient_id, medicines_issued, remarks, issued_by)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    
    const drugIssueValues = [
      hospital_id,
      fulfillment_id, 
      patient_id, 
      JSON.stringify(medicines_issued), 
      remarks || null,
      issued_by
    ];
    
    const drugIssueResult = await client.query(drugIssueQuery, drugIssueValues);
    const issue_id = drugIssueResult.rows[0].issue_id;

    // 4. Update stock and create ledger entries
    const stockUpdates = [];
    let calculatedTotalAmount = 0;
    let storeId = null;
    
    for (const medicine of medicines_issued) {
      const currentStockQuery = `
        SELECT stock_id, current_qty, opening_qty 
        FROM item_stock 
        WHERE item_id = $1 
          AND store_id = $2 
          AND batch_no = $3
          AND hospital_id = $4
          AND is_active = true
        FOR UPDATE
      `;
      
      const currentStockResult = await client.query(currentStockQuery, [
        medicine.item_id,
        medicine.store_id,
        medicine.batch_no,
        hospital_id
      ]);

      if (currentStockResult.rows.length === 0) continue;

      const stockId = currentStockResult.rows[0].stock_id;
      const currentQty = parseFloat(currentStockResult.rows[0].current_qty);
      const openingQty = parseFloat(currentStockResult.rows[0].opening_qty);
      const dispensedQty = parseFloat(medicine.dispensed_quantity);
      const newCurrentQty = currentQty - dispensedQty;
      
      let newOpeningQty = openingQty;
      if (openingQty === 0) {
        newOpeningQty = currentQty + dispensedQty;
      }

      const updateStockQuery = `
        UPDATE item_stock 
        SET current_qty = $1,
            opening_qty = $2,
            last_issue_date = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE stock_id = $3
        RETURNING *
      `;
      
      await client.query(updateStockQuery, [newCurrentQty, newOpeningQty, stockId]);
      
      const rate = parseFloat(medicine.rate) || 0;
      const itemTotal = rate * dispensedQty;
      calculatedTotalAmount += itemTotal;
      storeId = medicine.store_id;

      stockUpdates.push({
        item_id: medicine.item_id,
        item_name: medicine.item_name || `Item #${medicine.item_id}`,
        batch_no: medicine.batch_no,
        dispensed_quantity: dispensedQty,
        before_qty: currentQty,
        after_qty: newCurrentQty,
        store_id: medicine.store_id,
        store_name: medicine.store_name || `Store #${medicine.store_id}`,
        rate: rate,
        item_total: itemTotal
      });

      const ledgerQuery = `
        INSERT INTO stock_ledger 
        (hospital_id, item_id, store_id, transaction_type, transaction_ref_no, 
         batch_no, expiry_date, rate, value,
         opening_qty, qty_received, qty_issued, closing_qty,
         remarks, transaction_date)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, CURRENT_TIMESTAMP)
      `;
      
      const value = rate * dispensedQty;
      
      await client.query(ledgerQuery, [
        hospital_id,
        medicine.item_id,
        medicine.store_id,
        'Medicine Issue',
        `DRUG-ISSUE-${issue_id}`,
        medicine.batch_no,
        medicine.expiry_date || null,
        rate,
        value,
        currentQty,
        0,
        dispensedQty,
        newCurrentQty,
        `Issued for drug issue ${issue_id}, Patient: ${patient_id}, Prescription: ${prescription_id}`
      ]);
    }

    const finalTotalAmount = total_amount || calculatedTotalAmount;

    // 5. UPDATE existing invoice - ONLY UPDATE, NO CREATE
    const invoiceUpdateQuery = `
      UPDATE pharmacy_invoices 
      SET 
        is_paid = true,
        payment_method = $1,
        payment_reference = $2,
        total_amount = $3
      WHERE 
        fulfillment_id = $4 
        AND hospital_id = $5
        AND is_paid = false
      RETURNING *
    `;
    
    const invoiceUpdateValues = [
      payment_method,
      payment_reference,
      finalTotalAmount,
      fulfillment_id,
      hospital_id
    ];
    
    const invoiceResult = await client.query(invoiceUpdateQuery, invoiceUpdateValues);
    
    // Check if invoice was found and updated
    if (invoiceResult.rows.length === 0) {
      // Check if invoice exists but is already paid
      const checkInvoiceQuery = `
        SELECT invoice_id, invoice_number, is_paid 
        FROM pharmacy_invoices 
        WHERE fulfillment_id = $1 AND hospital_id = $2
      `;
      const checkResult = await client.query(checkInvoiceQuery, [fulfillment_id, hospital_id]);
      
      if (checkResult.rows.length > 0) {
        if (checkResult.rows[0].is_paid) {
          await client.query("ROLLBACK");
          return res.status(400).json({
            success: false,
            message: "Invoice for this fulfillment is already paid"
          });
        }
      }
      
      // No invoice exists - return error (don't create)
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "No unpaid invoice found for this fulfillment. Please generate invoice first."
      });
    }

    const updatedInvoice = invoiceResult.rows[0];

    // 6. Update prescription
    const updatePrescriptionQuery = `
      UPDATE prescriptions 
      SET medicine_issued = true
      WHERE prescription_id = $1 AND hospital_id = $2
    `;
    await client.query(updatePrescriptionQuery, [prescription_id, hospital_id]);

    // 7. Update fulfillment
    const updateFulfillmentQuery = `
      UPDATE prescription_fulfillment 
      SET verification_remarks = COALESCE(verification_remarks || ' ', '') || 
                                 'Medicines issued via Drug Issue #' || $1 || 
                                 ' | Invoice #' || $2 || 
                                 ' | Payment: ' || $3 || 
                                 ' | Ref: ' || $4 ||
                                 ' on ' || TO_CHAR(CURRENT_TIMESTAMP, 'DD-Mon-YYYY HH24:MI')
      WHERE fulfillment_id = $5 AND hospital_id = $6
    `;
    
    await client.query(updateFulfillmentQuery, [
      issue_id, 
      updatedInvoice.invoice_number, 
      payment_method,
      payment_reference,
      fulfillment_id, 
      hospital_id
    ]);

    // 8. Create encounter record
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
    
    const totalMedicines = medicines_issued.length;
    const totalQuantity = medicines_issued.reduce((sum, med) => 
      sum + (parseFloat(med.dispensed_quantity) || 0), 0);
    
    const encounterDetails = {
      action: 'drug_issued_with_payment',
      issue_id: issue_id,
      invoice_info: {
        invoice_id: updatedInvoice.invoice_id,
        invoice_number: updatedInvoice.invoice_number,
        total_amount: finalTotalAmount,
        is_paid: true,
        payment_method: payment_method,
        payment_reference: payment_reference
      },
      fulfillment_info: {
        fulfillment_id: fulfillment_id,
        prescription_id: prescription_id
      },
      issue_summary: {
        total_medicines: totalMedicines,
        total_quantity: totalQuantity,
        total_value: finalTotalAmount,
        remarks: remarks || ''
      },
      patient_info: patientDetails,
      stock_updates: stockUpdates.slice(0, 5),
      personnel: {
        issued_by: issuerDetails.employee_id,
        issued_by_name: issuerDetails.employee_name || 'Not Specified'
      },
      timestamp: new Date().toISOString(),
      metadata: {
        has_more_stock_updates: stockUpdates.length > 5,
        total_stock_updates: stockUpdates.length
      }
    };
    
    await client.query(encounterQuery, [
      hospital_id,
      patient_id,
      casesheet_id || null,
      'drug_issued',
      encounterDetails,
      issued_by
    ]);

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Drug issue created successfully and invoice updated with payment",
      data: {
        drug_issue: drugIssueResult.rows[0],
        pharmacy_invoice: updatedInvoice,
        stock_updated: true,
        prescription_updated: true,
        payment_processed: true
      }
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating drug issue:", error);
    
    if (error.code === '23503') {
      if (error.constraint.includes('fulfillment_id')) {
        return res.status(400).json({
          success: false,
          message: "Invalid fulfillment ID - prescription fulfillment not found"
        });
      }
      if (error.constraint.includes('patient_id')) {
        return res.status(400).json({
          success: false,
          message: "Invalid patient ID - patient not found"
        });
      }
      if (error.constraint.includes('issued_by')) {
        return res.status(400).json({
          success: false,
          message: "Invalid issued by - employee not found"
        });
      }
    }
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// DISPLAY - Get all drug issues with optional filters
export const getAllDrugIssues = async (req, res) => {
  try {
    const { hospital_id, patient_id, fulfillment_id, start_date, end_date, issued_by } = req.query;
    
    // Validate required hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: "Hospital ID is required"
      });
    }
    
    let query = `
      SELECT 
        di.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as issued_by_first_name,
        e.last_name as issued_by_last_name,
        pf.prescription_id,
        pi.invoice_id,
        pi.invoice_number,
        pi.total_amount as invoice_total_amount,
        pi.is_paid,
        pi.payment_method,
        pi.payment_reference,
        pi.created_at as invoice_created_at,
        json_agg(
          json_build_object(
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
          )
        ) FILTER (WHERE pii.invoice_item_id IS NOT NULL) as invoice_items
      FROM drug_issues di
      LEFT JOIN patients p ON di.patient_id = p.patient_id AND di.hospital_id = p.hospital_id
      LEFT JOIN employees e ON di.issued_by = e.employee_id AND di.hospital_id = e.hospital_id
      LEFT JOIN prescription_fulfillment pf ON di.fulfillment_id = pf.fulfillment_id AND di.hospital_id = pf.hospital_id
      LEFT JOIN pharmacy_invoices pi ON di.fulfillment_id = pi.fulfillment_id AND di.hospital_id = pi.hospital_id
      LEFT JOIN pharmacy_invoice_items pii ON pi.invoice_id = pii.invoice_id
      LEFT JOIN items_master im ON pii.item_id = im.item_id
      LEFT JOIN uom_master uom ON pii.uom_id = uom.uom_id
      WHERE di.hospital_id = $1
    `;
    
    const values = [hospital_id];
    let paramCount = 2;

    // Add filters if provided
    if (patient_id) {
      query += ` AND di.patient_id = $${paramCount}`;
      values.push(patient_id);
      paramCount++;
    }
    
    if (fulfillment_id) {
      query += ` AND di.fulfillment_id = $${paramCount}`;
      values.push(fulfillment_id);
      paramCount++;
    }
    
    if (issued_by) {
      query += ` AND di.issued_by = $${paramCount}`;
      values.push(issued_by);
      paramCount++;
    }
    
    if (start_date) {
      query += ` AND di.issue_date >= $${paramCount}`;
      values.push(start_date);
      paramCount++;
    }
    
    if (end_date) {
      query += ` AND di.issue_date <= $${paramCount}`;
      values.push(end_date);
      paramCount++;
    }
    
    query += ` GROUP BY di.issue_id, p.first_name, p.last_name, e.first_name, e.last_name, pf.prescription_id, 
               pi.invoice_id, pi.invoice_number, pi.total_amount, pi.is_paid, pi.payment_method, 
               pi.payment_reference, pi.created_at`;
    query += ` ORDER BY di.issue_date DESC, di.created_at DESC`;
    
    const result = await pool.query(query, values);

    // Transform the data to structure it properly
    const formattedData = result.rows.map(row => {
      // Parse medicines_issued if it's a string
      let medicinesIssued = row.medicines_issued;
      if (typeof medicinesIssued === 'string') {
        try {
          medicinesIssued = JSON.parse(medicinesIssued);
        } catch (e) {
          medicinesIssued = [];
        }
      }

      return {
        issue_id: row.issue_id,
        hospital_id: row.hospital_id,
        fulfillment_id: row.fulfillment_id,
        patient_id: row.patient_id,
        patient_name: `${row.patient_first_name || ''} ${row.patient_last_name || ''}`.trim(),
        medicines_issued: medicinesIssued,
        remarks: row.remarks,
        issued_by: row.issued_by,
        issued_by_name: `${row.issued_by_first_name || ''} ${row.issued_by_last_name || ''}`.trim(),
        issue_date: row.issue_date,
        created_at: row.created_at,
        prescription_id: row.prescription_id,
        invoice: row.invoice_id ? {
          invoice_id: row.invoice_id,
          invoice_number: row.invoice_number,
          total_amount: parseFloat(row.invoice_total_amount) || 0,
          is_paid: row.is_paid,
          payment_method: row.payment_method,
          payment_reference: row.payment_reference,
          created_at: row.invoice_created_at,
          items: row.invoice_items || []
        } : null
      };
    });

    res.status(200).json({
      success: true,
      data: formattedData,
      count: formattedData.length,
      filters: {
        hospital_id,
        patient_id: patient_id || null,
        fulfillment_id: fulfillment_id || null,
        start_date: start_date || null,
        end_date: end_date || null,
        issued_by: issued_by || null
      }
    });

  } catch (error) {
    console.error("Error fetching drug issues:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// DISPLAY - Get single drug issue by ID
export const getDrugIssueById = async (req, res) => {
  try {
    const { id } = req.params;
    
    const query = `
      SELECT 
        di.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.date_of_birth,
        p.gender,
        e.first_name as issued_by_first_name,
        e.last_name as issued_by_last_name,
        e.role as issued_by_role,
        pf.prescription_id,
        pf.fulfillment_date,
        dr.diagnosis,
        dr.notes as prescription_notes
      FROM drug_issues di
      LEFT JOIN patients p ON di.patient_id = p.patient_id
      LEFT JOIN employees e ON di.issued_by = e.employee_id
      LEFT JOIN prescription_fulfillment pf ON di.fulfillment_id = pf.fulfillment_id
      LEFT JOIN doctor_records dr ON pf.prescription_id = dr.record_id
      WHERE di.issue_id = $1
    `;
    
    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Drug issue not found"
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0]
    });

  } catch (error) {
    console.error("Error fetching drug issue:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// EDIT - Update drug issue
export const updateDrugIssue = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query("BEGIN");

    const { id } = req.params;
    const { medicines_issued, remarks, issued_by } = req.body;

    // Check if drug issue exists
    const checkQuery = "SELECT * FROM drug_issues WHERE issue_id = $1";
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Drug issue not found"
      });
    }

    const query = `
      UPDATE drug_issues 
      SET medicines_issued = COALESCE($1, medicines_issued),
          remarks = COALESCE($2, remarks),
          issued_by = COALESCE($3, issued_by),
          issue_date = CURRENT_TIMESTAMP
      WHERE issue_id = $4
      RETURNING *
    `;
    
    // Parse medicines_issued if provided
    let medicinesData = medicines_issued;
    if (medicines_issued) {
      try {
        medicinesData = JSON.stringify(medicines_issued);
      } catch (error) {
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: "Invalid format for medicines_issued. Must be valid JSON."
        });
      }
    }
    
    const values = [
      medicines_issued ? medicines_issued : null,
      remarks || null,
      issued_by || null,
      id
    ];
    
    const result = await client.query(query, values);
    
    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Drug issue updated successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating drug issue:", error);
    
    // Check for foreign key violations
    if (error.code === '23503' && issued_by) {
      return res.status(400).json({
        success: false,
        message: "Invalid issued by - employee not found"
      });
    }
    
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// DELETE - Delete drug issue
export const deleteDrugIssue = async (req, res) => {
  const client = await pool.connect();
  
  try {
    await client.query("BEGIN");

    const { id } = req.params;

    // Check if drug issue exists
    const checkQuery = "SELECT * FROM drug_issues WHERE issue_id = $1";
    const checkResult = await client.query(checkQuery, [id]);

    if (checkResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Drug issue not found"
      });
    }

    // Delete drug issue
    const deleteQuery = "DELETE FROM drug_issues WHERE issue_id = $1 RETURNING *";
    const result = await client.query(deleteQuery, [id]);
    
    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Drug issue deleted successfully",
      data: result.rows[0]
    });

  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error deleting drug issue:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  } finally {
    client.release();
  }
};

// DISPLAY - Get drug issues by patient ID
export const getDrugIssuesByPatientId = async (req, res) => {
  try {
    const { patient_id } = req.params;
    
    const query = `
      SELECT 
        di.*,
        e.first_name as issued_by_first_name,
        e.last_name as issued_by_last_name,
        dr.diagnosis,
        dr.record_date as prescription_date
      FROM drug_issues di
      LEFT JOIN employees e ON di.issued_by = e.employee_id
      LEFT JOIN prescription_fulfillment pf ON di.fulfillment_id = pf.fulfillment_id
      LEFT JOIN doctor_records dr ON pf.prescription_id = dr.record_id
      WHERE di.patient_id = $1
      ORDER BY di.issue_date DESC
    `;
    
    const result = await pool.query(query, [patient_id]);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Error fetching drug issues by patient:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// DISPLAY - Get drug issues by fulfillment ID
export const getDrugIssuesByFulfillmentId = async (req, res) => {
  try {
    const { fulfillment_id } = req.params;
    
    const query = `
      SELECT 
        di.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as issued_by_first_name,
        e.last_name as issued_by_last_name
      FROM drug_issues di
      LEFT JOIN patients p ON di.patient_id = p.patient_id
      LEFT JOIN employees e ON di.issued_by = e.employee_id
      WHERE di.fulfillment_id = $1
      ORDER BY di.issue_date DESC
    `;
    
    const result = await pool.query(query, [fulfillment_id]);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Error fetching drug issues by fulfillment:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};

// DISPLAY - Get drug issues summary by date range
export const getDrugIssuesSummary = async (req, res) => {
  try {
    const { start_date, end_date } = req.query;
    
    let query = `
      SELECT 
        DATE(issue_date) as issue_day,
        COUNT(*) as total_issues,
        COUNT(DISTINCT patient_id) as unique_patients,
        COUNT(DISTINCT issued_by) as unique_issuers
      FROM drug_issues
      WHERE 1=1
    `;
    
    const values = [];
    let paramCount = 1;
    
    if (start_date) {
      query += ` AND issue_date >= $${paramCount}`;
      values.push(start_date);
      paramCount++;
    }
    
    if (end_date) {
      query += ` AND issue_date <= $${paramCount}`;
      values.push(end_date);
      paramCount++;
    }
    
    query += ` GROUP BY DATE(issue_date) ORDER BY issue_day DESC`;
    
    const result = await pool.query(query, values);

    res.status(200).json({
      success: true,
      data: result.rows,
      count: result.rows.length
    });

  } catch (error) {
    console.error("Error fetching drug issues summary:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
};