import pool from '../../config/database.js'; 
import { normalizeTenders } from '../../utils/tenders.js';

// Function 1: Create OPD Check-in
export const createOpdCheckIn = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { 
      patient_id, 
      notes = '',
      chief_complaint = '',
      department_name = '',
      employee_id = null,
      hospital_id,
      total_amount = 0,
      is_paid = false,
      payment_mode = null,
      payment_reference = null,
      currency = 'INR',
      invoice_items = [],
      appointment_id = null, // New field: appointment ID from the appointment
      slot_id = null // Slot ID if a doctor slot was selected
    } = req.body;

    console.log('=== Starting OPD Check-in ===');
    console.log('Received payload:', JSON.stringify(req.body, null, 2));

    // Validate hospital_id is provided
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    // Validate patient exists and belongs to the hospital
    const patientCheck = await client.query(
      'SELECT patient_id, hospital_id, umr_no FROM patients WHERE patient_id = $1 AND hospital_id = $2',
      [patient_id, hospital_id]
    );

    if (patientCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found or does not belong to this hospital'
      });
    }

    const umr_no = patientCheck.rows[0].umr_no;

    // Start transaction
    await client.query('BEGIN');

    // Get today's date for generating visit ID
    const today = new Date();
    const year = today.getFullYear().toString().slice(-2);
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const datePrefix = `${year}${month}${day}`;

    // Get count of visits for today to generate sequential number
    const countResult = await client.query(`
      SELECT COUNT(*) as visit_count 
      FROM opd_visits 
      WHERE DATE(visit_date) = CURRENT_DATE AND hospital_id = $1
    `, [hospital_id]);

    // Start from 001 if no visits today, otherwise increment
    const visitCount = parseInt(countResult.rows[0].visit_count) + 1;
    const sequentialNumber = String(visitCount).padStart(3, '0');
    const visit_id = `${datePrefix}-${hospital_id}-${sequentialNumber}`;

    console.log('Generated visit_id:', visit_id);

    // Calculate valid_date (7 days from today)
    const valid_date = new Date(today);
    valid_date.setDate(valid_date.getDate() + 7);
    console.log('Valid date:', valid_date);

    // QR code value is just the visit_id - plain text, no JSON
    const qr_code_value = visit_id;

    // Resolve department and effective OP flow mode (hospital default + per-doctor override)
    let resolvedDepartment = department_name || '';
    const hospFlowRes = await client.query(
      `SELECT COALESCE(default_op_flow_mode, 'nurse_then_doctor') AS default_op_flow_mode
       FROM hospital_info WHERE hospital_id = $1`,
      [hospital_id]
    );
    const hospitalDefaultFlow = hospFlowRes.rows[0]?.default_op_flow_mode || 'nurse_then_doctor';

    let doctorFlowOverride = 'hospital_default';
    let resolvedDoctorInfo = null;
    if (employee_id) {
      const docRes = await client.query(
        `SELECT employee_id, first_name, last_name, department, COALESCE(op_flow_mode, 'hospital_default') AS op_flow_mode
         FROM employees WHERE employee_id = $1 AND hospital_id = $2`,
        [employee_id, hospital_id]
      );
      if (docRes.rows.length > 0) {
        resolvedDoctorInfo = docRes.rows[0];
        doctorFlowOverride = docRes.rows[0].op_flow_mode || 'hospital_default';
        if (!resolvedDepartment && docRes.rows[0].department) {
          resolvedDepartment = docRes.rows[0].department;
        }
      }
    }

    const effectiveFlowMode =
      doctorFlowOverride && doctorFlowOverride !== 'hospital_default'
        ? doctorFlowOverride
        : hospitalDefaultFlow;

    const initialQueueStage =
      effectiveFlowMode === 'direct_to_doctor' ? 'doctor_queue' : 'nurse_queue';

    let nurse_queue_no = null;
    let doctor_queue_no = null;

    if (initialQueueStage === 'nurse_queue') {
      const nurseSeqResult = await client.query(`
        SELECT COALESCE(MAX(ov.nurse_queue_no), 0) AS max_nurse_seq
        FROM opd_visits ov
        LEFT JOIN preferred_departments pd ON ov.visit_id = pd.visit_id AND pd.hospital_id = ov.hospital_id
        WHERE ov.hospital_id = $1
          AND DATE(ov.visit_date) = CURRENT_DATE
          AND ($2::int IS NULL OR pd.employee_id = $2::int)
      `, [hospital_id, employee_id || null]);
      nurse_queue_no = parseInt(nurseSeqResult.rows[0].max_nurse_seq, 10) + 1;
    } else {
      const docSeqResult = await client.query(`
        SELECT GREATEST(
          COALESCE((
            SELECT MAX(ov.doctor_queue_no)
            FROM opd_visits ov
            LEFT JOIN preferred_departments pd ON ov.visit_id = pd.visit_id AND pd.hospital_id = ov.hospital_id
            WHERE ov.hospital_id = $1
              AND DATE(ov.visit_date) = CURRENT_DATE
              AND ($2::int IS NULL OR pd.employee_id = $2::int)
          ), 0),
          COALESCE((
            SELECT MAX(sn.seq_number)
            FROM opd_seq_no sn
            INNER JOIN preferred_departments pd ON sn.preferred_department_id = pd.preferred_department_id
            WHERE sn.hospital_id = $1
              AND DATE(sn.created_at) = CURRENT_DATE
              AND ($2::int IS NULL OR pd.employee_id = $2::int)
          ), 0)
        ) AS max_doc_seq
      `, [hospital_id, employee_id || null]);
      doctor_queue_no = parseInt(docSeqResult.rows[0].max_doc_seq, 10) + 1;
    }

    // 1. Create OPD visit with generated visit_id, hospital_id, qr_code_value, valid_date, and OP queue fields
    await client.query(`
      INSERT INTO opd_visits (
        visit_id,
        patient_id,
        hospital_id,
        umr_no,
        visit_date,
        visit_type,
        cheif_complaint,
        pre_diagnosis,
        diagnosis,
        nurse_notes,
        doctor_notes,
        qr_code_value,
        valid_date,
        flow_mode,
        queue_stage,
        nurse_queue_no,
        doctor_queue_no,
        created_by,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, CURRENT_TIMESTAMP, 'new', $5, NULL, NULL, NULL, NULL, $6, $7, $8, $9, $10, $11, $12, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
    `, [
      visit_id,
      patient_id,
      hospital_id,
      umr_no,
      chief_complaint,
      qr_code_value,
      valid_date,
      effectiveFlowMode,
      initialQueueStage,
      nurse_queue_no,
      doctor_queue_no,
      employee_id
    ]);

    console.log('OPD visit created successfully', { effectiveFlowMode, initialQueueStage, nurse_queue_no, doctor_queue_no });

    // 2. Create preferred department entry
    let preferred_department_id = null;
    if (resolvedDepartment || employee_id) {
      const preferredDeptResult = await client.query(`
        INSERT INTO preferred_departments (
          hospital_id,
          patient_id,
          visit_id,
          casesheet_id,
          umr_no,
          department_name,
          employee_id,
          created_at,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        ) RETURNING preferred_department_id
      `, [
        hospital_id,
        patient_id,
        visit_id,
        null,
        umr_no,
        resolvedDepartment || 'General',
        employee_id
      ]);

      preferred_department_id = preferredDeptResult.rows[0].preferred_department_id;
    }

    // 3. Create check-in with type 'OPD'
    const checkInResult = await client.query(`
      INSERT INTO check_ins (
        patient_id,
        case_sheet_id,
        notes,
        check_in_type,
        check_in_time,
        created_at,
        updated_at
      ) VALUES (
        $1, NULL, $2, 'OPD', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `, [patient_id, notes]);

    console.log('Check-in created successfully');

    // 4. Queue sequence storage:
    // If direct_to_doctor, store doctor_queue_no immediately in opd_seq_no;
    // If nurse_then_doctor, doctor queue is generated later when nurse completes vitals & examination.
    let appointmentData = null;
    let seq_number = initialQueueStage === 'doctor_queue' ? doctor_queue_no : nurse_queue_no;
    let seq_id = null;

    if (initialQueueStage === 'doctor_queue' && doctor_queue_no) {
      const seqResult = await client.query(`
        INSERT INTO opd_seq_no (
          hospital_id,
          patient_id,
          visit_id,
          preferred_department_id,
          umr_no,
          seq_number,
          is_follow_up,
          created_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP
        ) RETURNING seq_id
      `, [
        hospital_id,
        patient_id,
        visit_id,
        preferred_department_id,
        umr_no,
        doctor_queue_no,
        false
      ]);
      seq_id = seqResult.rows[0].seq_id;
    }

    // 5. Generate invoice number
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
    const invoice_number = `INV-${invYear}${invMonth}${invDay}-${invoiceSeq}`;

    console.log('Generated invoice_number:', invoice_number);

    // 6. Create billing invoice
    const billingResult = await client.query(`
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
      ) RETURNING id, is_paid, invoice_number, total_amount
    `, [patient_id, hospital_id, visit_id, umr_no, invoice_number, total_amount, is_paid, employee_id, employee_id]);

    const invoice_id = billingResult.rows[0].id;
    console.log('   Invoice created with ID:', invoice_id);
    console.log('   Invoice Number:', billingResult.rows[0].invoice_number);
    console.log('   Total Amount:', billingResult.rows[0].total_amount);
    console.log('   Is Paid:', billingResult.rows[0].is_paid);

    // 7. Create billing invoice items
    let invoice_items_created = [];
    if (invoice_items && invoice_items.length > 0) {
      console.log('Creating', invoice_items.length, 'invoice items');
      for (const item of invoice_items) {
        const { service_id, service_name, quantity, unit_price } = item;
        const total_price = quantity * unit_price;
        
        const itemResult = await client.query(`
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
        `, [invoice_id, service_id, service_name, quantity, unit_price, total_price]);
        
        invoice_items_created.push({
          id: itemResult.rows[0].id,
          service_id,
          service_name,
          quantity,
          unit_price,
          total_price
        });
      }
      console.log('✅ Invoice items created:', invoice_items_created.length);
    }

    // 8. Create payment ONLY if payment_mode is provided from frontend
    let payment_id = null;
    const tenders = normalizeTenders(req.body, total_amount);
    const payment_ids = [];
    if (tenders.length) {
      console.log('\n=== Creating Payment for Invoice ===');
      console.log('Invoice ID:', invoice_id);
      console.log('Invoice Number:', invoice_number);
      console.log('Payment Mode:', payment_mode);
      console.log('Amount:', total_amount);
      
      try {
        for (const tender of tenders) {
        const paymentResult = await client.query(`
          INSERT INTO billing_payments (
            invoice_id,
            patient_id,
            visits_id,
            umr_no,
            hospital_id,
            amount,
            currency,
            payment_mode,
            payment_reference,
            is_clear,
            received_by,
            received_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CURRENT_TIMESTAMP
          ) RETURNING id, amount, payment_mode, is_clear
        `, [
          invoice_id,
          patient_id,
          visit_id,
          umr_no,
          hospital_id,
          tender.amount,
          currency,
          tender.mode,
          tender.reference || payment_reference || null,
          true,
          employee_id
        ]);

        payment_ids.push(paymentResult.rows[0].id);
        payment_id = payment_id || paymentResult.rows[0].id;
        }
        console.log('✅ Payment created successfully for Invoice:', invoice_id);
        console.log('   Payment ID:', payment_id);

        await client.query(`
          UPDATE billing_invoice 
          SET is_paid = true, updated_at = CURRENT_TIMESTAMP, updated_by = $1
          WHERE id = $2
          RETURNING id, is_paid, invoice_number
        `, [employee_id, invoice_id]);

        console.log('✅ Invoice marked as PAID');
        
      } catch (paymentError) {
        console.error('❌ Payment creation failed:', paymentError.message);
        console.error('Payment Error Details:', paymentError.detail);
        console.error('Payment Error Code:', paymentError.code);
        throw paymentError;
      }
    } else {
      console.log('No payment mode provided - Invoice remains UNPAID');
    }

    // Commit transaction
    await client.query('COMMIT');
    console.log('\n✅ Transaction committed successfully');

    // Verify final state
    const finalInvoice = await client.query(
      'SELECT id, invoice_number, total_amount, is_paid FROM billing_invoice WHERE id = $1',
      [invoice_id]
    );
    console.log('\n=== Final Verification ===');
    console.log('Invoice:', finalInvoice.rows[0]);

    if (payment_id) {
      const finalPayment = await client.query(
        'SELECT id, invoice_id, amount, payment_mode, is_clear FROM billing_payments WHERE id = $1',
        [payment_id]
      );
      console.log('Payment:', finalPayment.rows[0]);
    }

    res.status(201).json({
      success: true,
      message: 'OPD check-in created successfully',
      data: {
        check_in: checkInResult.rows[0],
        visit_id: visit_id,
        qr_code_value: qr_code_value,
        valid_date: valid_date,
        preferred_department_id: preferred_department_id,
        flow_mode: effectiveFlowMode,
        queue_stage: initialQueueStage,
        nurse_queue_no: nurse_queue_no,
        doctor_queue_no: doctor_queue_no,
        doctor: resolvedDoctorInfo
          ? {
              emp_id: resolvedDoctorInfo.employee_id,
              name: `Dr. ${resolvedDoctorInfo.first_name} ${resolvedDoctorInfo.last_name}`.trim(),
              department: resolvedDepartment,
            }
          : null,
        seq_number: seq_number ? String(seq_number).padStart(5, '0') : null,
        seq_id: seq_id,
        appointment: appointmentData ? {
          appointment_id: appointmentData.appointment_id,
          booking_number: appointmentData.booking_number,
          doctor_queue_no: appointmentData.doctor_queue_no,
          status: 'checked_in'
        } : null,
        invoice: {
          id: invoice_id,
          number: invoice_number,
          total_amount: total_amount,
          is_paid: tenders.length ? true : is_paid
        },
        payment: payment_id ? {
          id: payment_id,
          amount: total_amount,
          mode: tenders.map((t) => t.mode).join(' + '),
          is_clear: true
        } : null,
        hospital_id: hospital_id,
        visit_sequence: visitCount,
        invoice_items: invoice_items_created
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\n❌ Error creating OPD check-in:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error detail:', error.detail);
    console.error('❌ Error code:', error.code);
    
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.statusCode ? error.message : 'Error creating OPD check-in',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

export const createOpdCheckInWithoutPayment = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const { 
      patient_id, 
      notes = '',
      chief_complaint = '',
      department_name = '',
      employee_id = null,
      hospital_id,
      appointment_id = null // Required: Appointment ID for check-in
    } = req.body;

    console.log('=== Starting OPD Check-in with Appointment ===');
    console.log('Received payload:', JSON.stringify(req.body, null, 2));

    // Validate required fields
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required'
      });
    }

    if (!appointment_id) {
      return res.status(400).json({
        success: false,
        message: 'Appointment ID is required for check-in'
      });
    }

    // Validate patient exists and belongs to the hospital
    const patientCheck = await client.query(
      'SELECT patient_id, hospital_id, umr_no, first_name, last_name FROM patients WHERE patient_id = $1 AND hospital_id = $2',
      [patient_id, hospital_id]
    );

    if (patientCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Patient not found or does not belong to this hospital'
      });
    }

    const umr_no = patientCheck.rows[0].umr_no;
    const patientName = `${patientCheck.rows[0].first_name} ${patientCheck.rows[0].last_name}`.trim();

    // Start transaction
    await client.query('BEGIN');

    // 1. Fetch and validate appointment
    const appointmentResult = await client.query(`
      SELECT 
        a.appointment_id,
        a.booking_number,
        a.emp_id,
        a.patient_id,
        a.slot_id,
        a.appointment_date,
        a.overall_queue_no,
        a.doctor_queue_no,
        a.status,
        a.notes AS appointment_notes,
        ds.slot_start_time,
        ds.slot_end_time,
        ds.slot_no,
        e.first_name AS doctor_first_name,
        e.last_name AS doctor_last_name,
        e.designation,
        e.specialization
      FROM appointments a
      LEFT JOIN doctor_slots ds ON a.slot_id = ds.slot_id
      LEFT JOIN employees e ON a.emp_id = e.employee_id
      WHERE a.appointment_id = $1 
        AND a.patient_id = $2
        AND a.hospital_id = $3
        AND a.status = 'scheduled'
    `, [appointment_id, patient_id, hospital_id]);

    if (appointmentResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Appointment not found, already checked in, or cancelled'
      });
    }

    const appointment = appointmentResult.rows[0];
    console.log('✅ Found valid appointment:', appointment);

    // 2. Use doctor_queue_no as the sequence number
    const seq_number = appointment.doctor_queue_no;
    console.log(`Using doctor_queue_no as sequence number: ${seq_number}`);

    // 3. Get today's date for generating visit ID
    const today = new Date();
    const year = today.getFullYear().toString().slice(-2);
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const datePrefix = `${year}${month}${day}`;

    // Get count of visits for today to generate sequential number
    const countResult = await client.query(`
      SELECT COUNT(*) as visit_count 
      FROM opd_visits 
      WHERE DATE(visit_date) = CURRENT_DATE AND hospital_id = $1
    `, [hospital_id]);

    const visitCount = parseInt(countResult.rows[0].visit_count) + 1;
    const sequentialNumber = String(visitCount).padStart(3, '0');
    const visit_id = `${datePrefix}-${hospital_id}-${sequentialNumber}`;

    console.log('Generated visit_id:', visit_id);

    // 4. Calculate valid_date (7 days from today)
    const valid_date = new Date(today);
    valid_date.setDate(valid_date.getDate() + 7);
    console.log('Valid date:', valid_date);

    // QR code value is just the visit_id - plain text, no JSON
    const qr_code_value = visit_id;

    // 5. Create OPD visit with generated visit_id
    const visitResult = await client.query(`
      INSERT INTO opd_visits (
        visit_id,
        patient_id,
        hospital_id,
        umr_no,
        visit_date,
        visit_type,
        cheif_complaint,
        pre_diagnosis,
        diagnosis,
        nurse_notes,
        doctor_notes,
        qr_code_value,
        valid_date,
        created_by,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, CURRENT_TIMESTAMP, 'new', $5, NULL, NULL, NULL, NULL, $6, $7, $8, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING visit_id, created_at
    `, [visit_id, patient_id, hospital_id, umr_no, chief_complaint, qr_code_value, valid_date, employee_id]);

    console.log('✅ OPD visit created successfully');
    console.log('   Visit ID:', visit_id);
    console.log('   QR Code Value:', qr_code_value);
    console.log('   Valid Date:', valid_date);

    // 6. Create preferred department entry
    let preferred_department_id = null;
    if (department_name) {
      const preferredDeptResult = await client.query(`
        INSERT INTO preferred_departments (
          hospital_id,
          patient_id,
          visit_id,
          casesheet_id,
          umr_no,
          department_name,
          employee_id,
          created_at,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        ) RETURNING preferred_department_id
      `, [
        hospital_id,     
        patient_id,       
        visit_id,         
        null,             
        umr_no,           
        department_name,  
        employee_id || appointment.emp_id // Use provided employee_id or from appointment
      ]);
      
      preferred_department_id = preferredDeptResult.rows[0].preferred_department_id;
      console.log('✅ Preferred department created with ID:', preferred_department_id);
      console.log('   Department:', department_name);
    }

    // 7. Create check-in with type 'OPD'
    const checkInResult = await client.query(`
      INSERT INTO check_ins (
        patient_id,
        case_sheet_id,
        notes,
        check_in_type,
        check_in_time,
        appointment_id,
        created_at,
        updated_at
      ) VALUES (
        $1, NULL, $2, 'OPD', CURRENT_TIMESTAMP, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING *
    `, [patient_id, notes, appointment_id]);

    console.log('✅ Check-in created successfully');

    // 8. Store sequence number in opd_seq_no table (using doctor_queue_no)
    const seqResult = await client.query(`
      INSERT INTO opd_seq_no (
        hospital_id,
        patient_id,
        visit_id,
        preferred_department_id,
        umr_no,
        seq_number,
        is_follow_up,
        created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP
      ) RETURNING seq_id
    `, [
      hospital_id,
      patient_id,
      visit_id,
      preferred_department_id,
      umr_no,
      seq_number,
      false
    ]);

    const seq_id = seqResult.rows[0].seq_id;
    console.log('✅ Sequence stored with ID:', seq_id);
    console.log('   Sequence Number (from appointment):', String(seq_number).padStart(5, '0'));
    console.log('   Appointment ID:', appointment_id);

    // 9. Update appointment status to 'checked_in'
    const updateAppointmentResult = await client.query(`
      UPDATE appointments 
      SET status = 'checked_in', 
          updated_at = CURRENT_TIMESTAMP,
          remarks = COALESCE(remarks || '', '') || ' | Checked in at ' || CURRENT_TIMESTAMP
      WHERE appointment_id = $1
      RETURNING appointment_id, status, booking_number
    `, [appointment_id]);

    console.log('✅ Appointment status updated to checked_in');
    console.log('   Booking Number:', updateAppointmentResult.rows[0].booking_number);

    // Commit transaction
    await client.query('COMMIT');
    console.log('\n✅ Transaction committed successfully');

    // Prepare response with sequence number formatted
    const seqFormatted = String(seq_number).padStart(5, '0');

    res.status(201).json({
      success: true,
      message: 'OPD check-in created successfully from appointment',
      data: {
        check_in: checkInResult.rows[0],
        visit: {
          visit_id: visit_id,
          qr_code_value: qr_code_value,
          valid_date: valid_date,
          created_at: visitResult.rows[0].created_at
        },
        appointment: {
          appointment_id: appointment.appointment_id,
          booking_number: appointment.booking_number,
          status: 'checked_in',
          doctor_queue_no: seq_number,
          slot_no: appointment.slot_no,
          slot_time: `${appointment.slot_start_time} - ${appointment.slot_end_time}`
        },
        doctor: {
          emp_id: appointment.emp_id,
          name: `${appointment.doctor_first_name} ${appointment.doctor_last_name}`.trim(),
          designation: appointment.designation,
          specialization: appointment.specialization
        },
        preferred_department_id: preferred_department_id,
        seq_number: seqFormatted,
        seq_id: seq_id,
        patient: {
          patient_id: patient_id,
          name: patientName,
          umr_no: umr_no
        },
        hospital_id: hospital_id,
        visit_sequence: visitCount
      }
    });

  } catch (error) {
    await client.query('ROLLBACK');
    console.error('\n❌ Error creating OPD check-in:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error detail:', error.detail);
    console.error('❌ Error code:', error.code);
    
    res.status(500).json({
      success: false,
      message: 'Error creating OPD check-in',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// Function 2: Display OPD Check-ins
export const getOpdCheckIns = async (req, res) => {
  try {
    const { patient_id, start_date, end_date, limit = 50, offset = 0 } = req.query;

    let query = `
      SELECT 
        ci.check_in_id,
        ci.check_in_time,
        ci.notes,
        ci.check_in_type,
        ci.patient_id,
        ci.case_sheet_id,
        ci.appointment_id,
        p.first_name,
        p.last_name,
        (SELECT phone_number FROM communication WHERE contact_id = p.contact_id) AS phone,
        (SELECT email_id FROM communication WHERE contact_id = p.contact_id) AS email,
        cs.chief_complaint,
        cs.daiagnosis as diagnosis,
        cs.observation,
        cs.status as case_status,
        cs.is_emergency,
        cs.is_opd,
        cs.is_ipd,
        ov.visit_id,
        ov.visit_type,
        ov.visit_status,
        ov.visit_date
      FROM check_ins ci
      JOIN patients p ON ci.patient_id = p.patient_id
      LEFT JOIN casesheets cs ON ci.case_sheet_id = cs.casesheet_id
      LEFT JOIN opd_visits ov ON cs.casesheet_id = ov.case_sheet_id
      WHERE ci.check_in_type = 'OPD'
    `;

    const queryParams = [];
    let paramIndex = 1;

    // Add filters if provided
    if (patient_id) {
      query += ` AND ci.patient_id = $${paramIndex}`;
      queryParams.push(patient_id);
      paramIndex++;
    }

    if (start_date) {
      query += ` AND ci.check_in_time >= $${paramIndex}`;
      queryParams.push(start_date);
      paramIndex++;
    }

    if (end_date) {
      query += ` AND ci.check_in_time <= $${paramIndex}`;
      queryParams.push(end_date);
      paramIndex++;
    }

    // Add ordering and pagination
    query += ` ORDER BY ci.check_in_time DESC LIMIT $${paramIndex} OFFSET $${paramIndex + 1}`;
    queryParams.push(limit, offset);

    const result = await pool.query(query, queryParams);

    // Get total count for pagination
    let countQuery = `
      SELECT COUNT(*) as total 
      FROM check_ins ci
      WHERE ci.check_in_type = 'OPD'
    `;

    const countParams = [];
    let countIndex = 1;

    if (patient_id) {
      countQuery += ` AND ci.patient_id = $${countIndex}`;
      countParams.push(patient_id);
      countIndex++;
    }

    if (start_date) {
      countQuery += ` AND ci.check_in_time >= $${countIndex}`;
      countParams.push(start_date);
      countIndex++;
    }

    if (end_date) {
      countQuery += ` AND ci.check_in_time <= $${countIndex}`;
      countParams.push(end_date);
      countIndex++;
    }

    const countResult = await pool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].total);

    res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        total,
        limit: parseInt(limit),
        offset: parseInt(offset),
        pages: Math.ceil(total / limit)
      }
    });

  } catch (error) {
    console.error('Error fetching OPD check-ins:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching OPD check-ins',
      error: error.message
    });
  }
};