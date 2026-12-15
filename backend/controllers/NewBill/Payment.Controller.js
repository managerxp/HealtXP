import pool from '../../config/database.js';
import {
  postPatientInvoiceVoucher,
  postPatientPaymentVoucher,
} from '../../services/accounting/accountingEngine.service.js';
import { normalizeTenders } from '../../utils/tenders.js';

// Create payment and update invoice
export const createPayment = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      invoice_id,
      patient_id,
      visits_id,
      umr_no,
      hospital_id,
      amount,
      currency = 'INR',
      payment_mode,
      payment_reference,
      received_by
    } = req.body;

    if (!invoice_id || (!payment_mode && !(Array.isArray(req.body.payments) && req.body.payments.length))) {
      return res.status(400).json({
        success: false,
        message: 'invoice_id and payment_mode are required'
      });
    }

    await client.query('BEGIN');

    const invoiceQueryParams = [invoice_id];
    let invoiceWhereClause = 'WHERE id = $1';

    if (hospital_id) {
      invoiceWhereClause += ' AND hospital_id = $2';
      invoiceQueryParams.push(hospital_id);
    }

    const invoiceCheck = await client.query(
      `SELECT id, invoice_number, total_amount, final_amount, is_paid, patient_id, hospital_id
       FROM billing_invoice
       ${invoiceWhereClause}`,
      invoiceQueryParams
    );

    if (invoiceCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Invoice not found'
      });
    }

    const invoice = invoiceCheck.rows[0];
    const resolvedPatientId = invoice.patient_id;
    const resolvedHospitalId = invoice.hospital_id;
    // Collect what the patient owes after any discount
    const resolvedAmount = invoice.final_amount != null ? invoice.final_amount : invoice.total_amount;

    if (invoice.is_paid === true) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Invoice is already paid'
      });
    }

    if (parseFloat(resolvedAmount) <= 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'Amount must be greater than 0'
      });
    }

    // CHECK IF INVOICE HAS LAB TEST SERVICES
    // Get all invoice items and check their service types
    const invoiceItemsQuery = `
      SELECT 
        bii.*,
        sim.service_type,
        sim.service_name as mapped_service_name
      FROM billing_invoice_items bii
      INNER JOIN service_item_mapping sim ON bii.service_id = sim.service_id
      WHERE bii.invoice_id = $1
    `;

    const invoiceItemsResult = await client.query(invoiceItemsQuery, [invoice_id]);
    const invoiceItems = invoiceItemsResult.rows;

    // Check if any service is a lab test
    const hasLabTest = invoiceItems.some(item => 
      item.service_type && item.service_type.toLowerCase() === 'labtest'
    );

    // Get lab test items if any
    const labTestItems = invoiceItems.filter(item => 
      item.service_type && item.service_type.toLowerCase() === 'labtest'
    );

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

    const tenders = normalizeTenders(req.body, resolvedAmount);
    const payments = [];
    for (const tender of tenders) {
      const paymentResult = await client.query(paymentQuery, [
        invoice_id,
        resolvedPatientId,
        visits_id || null,
        umr_no || null,
        resolvedHospitalId,
        tender.amount,
        currency,
        tender.mode,
        req.body.bank_account_id || null,
        tender.reference || payment_reference || null,
        true,
        received_by || null
      ]);
      payments.push(paymentResult.rows[0]);
    }
    const payment = payments[0];

    const updateInvoiceQuery = `
      UPDATE billing_invoice
      SET is_paid = true,
          updated_at = CURRENT_TIMESTAMP,
          updated_by = $1
      WHERE id = $2 AND hospital_id = $3
      RETURNING id, invoice_number, is_paid, updated_at
    `;

    const updateResult = await client.query(updateInvoiceQuery, [
      received_by || null,
      invoice_id,
      resolvedHospitalId
    ]);

    // Create lab queue entries if there are lab test services
    let labQueueEntries = [];
    if (hasLabTest && labTestItems.length > 0) {
      // Get the maximum sequence number for today
      const sequenceQuery = `
        SELECT MAX(sequence_number) as max_seq
        FROM lab_queue
        WHERE hospital_id = $1 
          AND DATE(date) = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
      `;
      
      const sequenceResult = await client.query(sequenceQuery, [resolvedHospitalId]);
      const maxSequence = sequenceResult.rows[0].max_seq || 0;
      
      // Create a lab queue entry for each lab test service
      for (let i = 0; i < labTestItems.length; i++) {
        const labItem = labTestItems[i];
        const nextSequence = maxSequence + i + 1; // Increment for each lab test item
        const formattedSequence = String(nextSequence).padStart(6, '0');
        
        // Insert into lab_queue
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
          resolvedHospitalId,
          resolvedPatientId,
          invoice.invoice_number,
          received_by || null,
          nextSequence
        ];
        
        const labQueueResult = await client.query(labQueueQuery, labQueueValues);
        const labEntry = labQueueResult.rows[0];
        labEntry.service_id = labItem.service_id;
        labEntry.service_name = labItem.service_name || labItem.mapped_service_name;
        labEntry.quantity = labItem.quantity || 1;
        labEntry.formatted_sequence = formattedSequence;
        labQueueEntries.push(labEntry);
      }
    }

    // Create encounter entry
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
      action: 'payment_received',
      invoice_id: invoice_id,
      invoice_number: invoice.invoice_number,
      payment_id: payment.id,
      amount: resolvedAmount,
      payment_mode: tenders.map((t) => t.mode).join(" + "),
      payment_reference: payment_reference || null,
      previous_status: 'unpaid',
      new_status: 'paid',
      timestamp: new Date().toISOString(),
      has_lab_tests: hasLabTest,
      lab_test_count: labTestItems.length,
      ...(labQueueEntries.length > 0 && {
        lab_queue_entries: labQueueEntries.map(entry => ({
          queue_id: entry.queue_id,
          sequence_number: entry.formatted_sequence,
          service_name: entry.service_name,
          status: entry.status
        }))
      })
    };

    await client.query(encounterQuery, [
      resolvedPatientId,
      null,
      'payment_received',
      encounterDetails,
      received_by || null,
      resolvedHospitalId
    ]);

    // Accounting Integration: Ensure Sales Voucher exists & Post Receipt Voucher
    for (const rec of payments) {
      await postPatientPaymentVoucher(client, {
        hospitalId: resolvedHospitalId,
        paymentId: rec.id,
        invoiceNumber: invoice.invoice_number,
        patientId: resolvedPatientId,
        amount: Number(rec.amount),
        paymentMode: rec.payment_mode,
        bankAccountId: req.body.bank_account_id || null,
        paymentReference: rec.payment_reference || null,
        paymentDate: rec.received_at,
        createdBy: received_by || null,
      });
    }

    await client.query('COMMIT');

    const getCompleteQuery = `
      SELECT
        bp.*,
        bi.invoice_number,
        bi.total_amount as invoice_total_amount,
        bi.is_paid as invoice_is_paid,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        e.first_name as received_by_first_name,
        e.last_name as received_by_last_name,
        CONCAT(e.first_name, ' ', e.last_name) as received_by_name
      FROM billing_payments bp
      INNER JOIN billing_invoice bi ON bp.invoice_id = bi.id
      INNER JOIN patients p ON bp.patient_id = p.patient_id
      LEFT JOIN employees e ON bp.received_by = e.employee_id
      WHERE bp.id = $1
    `;

    const completeResult = await client.query(getCompleteQuery, [payment.id]);

    // Prepare response
    const responseData = {
      payment: completeResult.rows[0],
      payments,
      invoice_updated: updateResult.rows[0],
      invoice_items: invoiceItems,
      has_lab_tests: hasLabTest
    };

    if (labQueueEntries.length > 0) {
      responseData.lab_queue = labQueueEntries.map(entry => ({
        queue_id: entry.queue_id,
        sequence_number: entry.sequence_number,
        formatted_sequence: entry.formatted_sequence,
        service_id: entry.service_id,
        service_name: entry.service_name,
        quantity: entry.quantity,
        status: entry.status,
        created_at: entry.date
      }));
    }

    res.status(201).json({
      success: true,
      message: hasLabTest 
        ? 'Payment created successfully. Invoice marked as paid. Lab queue entries added.' 
        : 'Payment created successfully. Invoice marked as paid.',
      data: responseData
    });
    
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating payment:', error);

    if (error.code === '23503') {
      return res.status(400).json({
        success: false,
        message: 'Foreign key constraint violation. Check if invoice, patient, or employee exists.'
      });
    }

    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : 'Error creating payment',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    client.release();
  }
};

// fetch payments
export const getPaymentsByHospital = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    // Validate hospital_id
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id is required as query parameter'
      });
    }

    // Parse and validate hospital_id is a number
    const hospitalId = parseInt(hospital_id);
    if (isNaN(hospitalId)) {
      return res.status(400).json({
        success: false,
        message: 'hospital_id must be a valid number'
      });
    }

    // Query to fetch payments with related data
    const query = `
      SELECT 
        p.id,
        p.invoice_id,
        p.patient_id,
        p.visits_id,
        p.umr_no,
        p.hospital_id,
        p.amount,
        p.currency,
        p.payment_mode,
        p.payment_reference,
        p.is_clear,
        p.received_by,
        p.received_at,
        -- Join with patients table for patient details
        pat.first_name AS patient_first_name,
        pat.last_name AS patient_last_name,
        -- Join with employees table for receiver details
        emp.first_name AS received_by_name,
        emp.last_name AS received_by_last_name,
        -- Join with billing_invoice for invoice details
        inv.invoice_number,
        inv.total_amount AS invoice_total,
        inv.invoice_date,
        inv.is_paid AS invoice_is_paid
      FROM billing_payments p
      LEFT JOIN patients pat ON p.patient_id = pat.patient_id
      LEFT JOIN employees emp ON p.received_by = emp.employee_id
      LEFT JOIN billing_invoice inv ON p.invoice_id = inv.id
      WHERE p.hospital_id = $1
      ORDER BY p.received_at DESC
    `;

    const result = await pool.query(query, [hospitalId]);

    // Calculate summary statistics
    const totalPayments = result.rows.length;
    const totalAmount = result.rows.reduce((sum, payment) => sum + parseFloat(payment.amount), 0);
    const clearedPayments = result.rows.filter(p => p.is_clear === true).length;
    const pendingClearance = result.rows.filter(p => p.is_clear === false).length;

    // Group payments by payment mode
    const paymentModes = {};
    result.rows.forEach(payment => {
      const mode = payment.payment_mode || 'other';
      if (!paymentModes[mode]) {
        paymentModes[mode] = {
          count: 0,
          total: 0
        };
      }
      paymentModes[mode].count++;
      paymentModes[mode].total += parseFloat(payment.amount);
    });

    return res.status(200).json({
      success: true,
      data: result.rows,
      summary: {
        total_payments: totalPayments,
        total_amount: parseFloat(totalAmount.toFixed(2)),
        cleared_payments: clearedPayments,
        pending_clearance: pendingClearance,
        payment_modes: paymentModes
      }
    });

  } catch (error) {
    console.error('Error fetching payments:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch payments',
      error: error.message
    });
  }
};