import pool from '../../config/database.js';

// create a follow up
export const createFollowUpWithoutAppointment = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      patient_id,
      hospital_id,
      visit_id,
      notes = '',
      preferred_department_id = null
    } = req.body;

    console.log('=== Starting Follow-up Creation ===');
    console.log('Received payload:', JSON.stringify(req.body, null, 2));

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

    if (!visit_id) {
      return res.status(400).json({
        success: false,
        message: 'visit_id is required'
      });
    }

    if (!preferred_department_id) {
      return res.status(400).json({
        success: false,
        message: 'preferred_department_id is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate patient exists
    const patientCheck = await client.query(
      'SELECT patient_id, hospital_id, umr_no, first_name, last_name FROM patients WHERE patient_id = $1 AND hospital_id = $2',
      [patient_id, hospital_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    const patient = patientCheck.rows[0];
    const umr_no = patient.umr_no;

    // Validate visit exists
    const visitCheck = await client.query(
      'SELECT visit_id, patient_id, hospital_id FROM opd_visits WHERE visit_id = $1 AND patient_id = $2 AND hospital_id = $3',
      [visit_id, patient_id, hospital_id]
    );

    if (visitCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    // Get employee_id from preferred_departments table
    const preferredDeptCheck = await client.query(`
      SELECT preferred_department_id, department_name, employee_id 
      FROM preferred_departments 
      WHERE preferred_department_id = $1 AND hospital_id = $2 AND patient_id = $3
    `, [preferred_department_id, hospital_id, patient_id]);

    if (preferredDeptCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Preferred department not found'
      });
    }

    const employee_id = preferredDeptCheck.rows[0].employee_id;
    
    if (!employee_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'No employee assigned to this preferred department'
      });
    }

    console.log('Employee ID from preferred_departments:', employee_id);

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

    // 1. Create follow-up record FIRST
    const followUpResult = await client.query(`
      INSERT INTO follow_ups (
        hospital_id,
        patient_id,
        visit_id,
        employee_id,
        notes,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING follow_up_id
    `, [hospital_id, patient_id, visit_id, employee_id, notes]);

    const follow_up_id = followUpResult.rows[0].follow_up_id;
    console.log('✅ Follow-up record created with ID:', follow_up_id);

    // 2. Generate OPD Sequence Number based on employee_id (resets daily per employee)
    let seq_number = null;
    let seq_id = null;

    // Get the max sequence number for today for this employee
    // We use a subquery to find all preferred_department_ids for this employee
    const seqCountResult = await client.query(`
      SELECT COALESCE(MAX(sn.seq_number), 0) as max_seq
      FROM opd_seq_no sn
      INNER JOIN preferred_departments pd ON sn.preferred_department_id = pd.preferred_department_id
      WHERE sn.hospital_id = $1 
        AND pd.employee_id = $2
        AND DATE(sn.created_at) = CURRENT_DATE
    `, [hospital_id, employee_id]);

    const maxSeq = parseInt(seqCountResult.rows[0].max_seq);
    seq_number = maxSeq + 1;
    
    const seqFormatted = String(seq_number).padStart(5, '0');
    console.log(`Generated sequence number for employee ${employee_id}:`, seqFormatted);
    console.log(`This is sequence number ${seq_number} for today for this employee`);

    // Insert into opd_seq_no table with follow_up_id
    const seqResult = await client.query(`
      INSERT INTO opd_seq_no (
        hospital_id,
        patient_id,
        visit_id,
        follow_up_id,
        preferred_department_id,
        umr_no,
        seq_number,
        is_follow_up,
        created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP
      ) RETURNING seq_id
    `, [
      hospital_id,
      patient_id,
      visit_id,
      follow_up_id,
      preferred_department_id,
      umr_no,
      seq_number,
      true // is_follow_up = true
    ]);

    seq_id = seqResult.rows[0].seq_id;
    console.log('✅ Sequence stored with ID:', seq_id);
    console.log('   Sequence Number:', String(seq_number).padStart(5, '0'));
    console.log('   Employee ID:', employee_id);
    console.log('   Follow-up ID:', follow_up_id);
    console.log('   Preferred Department ID:', preferred_department_id);
    console.log('   Is Follow-up:', true);

    // Commit transaction
    await client.query('COMMIT');
    console.log('\n✅ Transaction committed successfully');

    // Fetch the complete follow-up data
    const completeData = await client.query(`
      SELECT 
        fu.follow_up_id,
        fu.hospital_id,
        fu.patient_id,
        fu.visit_id,
        fu.notes,
        fu.created_at,
        fu.updated_at,
        p.first_name,
        p.last_name,
        p.umr_no,
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint,
        ov.valid_date,
        ov.qr_code_value,
        ov.created_by as visit_created_by,
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name,
        sn.seq_number,
        sn.is_follow_up,
        pd.department_name,
        pd.employee_id as doctor_employee_id
      FROM follow_ups fu
      INNER JOIN patients p ON fu.patient_id = p.patient_id
      INNER JOIN opd_visits ov ON fu.visit_id = ov.visit_id
      LEFT JOIN employees e ON ov.created_by = e.employee_id
      LEFT JOIN opd_seq_no sn ON fu.follow_up_id = sn.follow_up_id
      LEFT JOIN preferred_departments pd ON ov.visit_id = pd.visit_id
      WHERE fu.follow_up_id = $1
    `, [follow_up_id]);

    res.status(201).json({
      success: true,
      message: 'Follow-up created successfully',
      data: {
        follow_up: completeData.rows[0],
        follow_up_id: follow_up_id,
        visit_id: visit_id,
        seq_number: String(seq_number).padStart(5, '0'),
        seq_id: seq_id,
        is_follow_up: true,
        preferred_department_id: preferred_department_id,
        employee_id: employee_id
      }
    });

  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('\n❌ Error creating follow-up:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error detail:', error.detail);
    console.error('❌ Error code:', error.code);
    
    res.status(500).json({
      success: false,
      message: 'Error creating follow-up',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// create follow up with invoice and appoinment
export const createFollowUp = async (req, res) => {
  const client = await pool.connect();
  
  try {
    const {
      patient_id,
      hospital_id,
      visit_id,
      appointment_id: requestedAppointmentId = null,
      notes = '',
      preferred_department_id = null,
      employee_id: requestedEmployeeId = null,
      department_name: requestedDepartmentName = null,
      slot_id = null,
      // Invoice related fields
      services = [], // Array of {service_id, service_name, quantity, unit_price}
      discount_id = null,
      payment_mode = 'cash', // or 'card', 'upi', etc.
      payment_reference = null
    } = req.body;

    console.log('=== Starting Follow-up Creation ===');
    console.log('Received payload:', JSON.stringify(req.body, null, 2));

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

    if (!visit_id) {
      return res.status(400).json({
        success: false,
        message: 'visit_id is required'
      });
    }

    // Begin transaction
    await client.query('BEGIN');

    // Validate patient exists
    const patientCheck = await client.query(
      'SELECT patient_id, hospital_id, umr_no, first_name, last_name FROM patients WHERE patient_id = $1 AND hospital_id = $2',
      [patient_id, hospital_id]
    );

    if (patientCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Patient not found'
      });
    }

    const patient = patientCheck.rows[0];
    const umr_no = patient.umr_no;

    // Validate visit exists
    const visitCheck = await client.query(
      'SELECT visit_id, patient_id, hospital_id FROM opd_visits WHERE visit_id = $1 AND patient_id = $2 AND hospital_id = $3',
      [visit_id, patient_id, hospital_id]
    );

    if (visitCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Visit not found'
      });
    }

    // 0. Check for pre-booked appointment for today
    let existingAppointment = null;
    let appointment_id = requestedAppointmentId ? parseInt(requestedAppointmentId) : null;

    if (appointment_id) {
      const apptRes = await client.query(`
        SELECT a.appointment_id, a.booking_number, a.emp_id, a.slot_id, a.doctor_queue_no, a.overall_queue_no,
               ds.slot_no, ds.status as slot_status
        FROM appointments a
        LEFT JOIN doctor_slots ds ON a.slot_id = ds.slot_id
        WHERE a.appointment_id = $1 AND a.hospital_id = $2
      `, [appointment_id, hospital_id]);
      if (apptRes.rows.length > 0) {
        existingAppointment = apptRes.rows[0];
      }
    } else {
      // Check if there is an existing scheduled appointment for this patient today
      const apptRes = await client.query(`
        SELECT a.appointment_id, a.booking_number, a.emp_id, a.slot_id, a.doctor_queue_no, a.overall_queue_no,
               ds.slot_no, ds.status as slot_status
        FROM appointments a
        LEFT JOIN doctor_slots ds ON a.slot_id = ds.slot_id
        WHERE a.patient_id = $1 AND a.hospital_id = $2 AND a.appointment_date = CURRENT_DATE AND a.status = 'scheduled'
        ORDER BY a.appointment_id DESC LIMIT 1
      `, [patient_id, hospital_id]);
      if (apptRes.rows.length > 0) {
        existingAppointment = apptRes.rows[0];
        appointment_id = existingAppointment.appointment_id;
      }
    }

    const isPrebooked = !!existingAppointment;

    // Determine employee_id and preferred_department_id
    let employee_id = requestedEmployeeId ? parseInt(requestedEmployeeId) : (existingAppointment?.emp_id || null);
    let preferred_department_id_to_use = preferred_department_id ? parseInt(preferred_department_id) : null;
    let department_name = requestedDepartmentName;

    // If preferred_department_id is passed and no employee_id is explicitly specified, find it
    if (preferred_department_id_to_use && !employee_id) {
      const preferredDeptCheck = await client.query(`
        SELECT preferred_department_id, department_name, employee_id 
        FROM preferred_departments 
        WHERE preferred_department_id = $1 AND hospital_id = $2 AND patient_id = $3
      `, [preferred_department_id_to_use, hospital_id, patient_id]);

      if (preferredDeptCheck.rows.length > 0) {
        employee_id = preferredDeptCheck.rows[0].employee_id;
        department_name = preferredDeptCheck.rows[0].department_name;
      }
    }

    // If an employee_id is given (same or different doctor):
    if (employee_id) {
      // Check if this doctor already has a preferred_departments entry for this visit/patient
      const existingPrefDept = await client.query(`
        SELECT preferred_department_id, department_name, employee_id 
        FROM preferred_departments 
        WHERE hospital_id = $1 AND patient_id = $2 AND visit_id = $3 AND employee_id = $4
        LIMIT 1
      `, [hospital_id, patient_id, visit_id, employee_id]);

      if (existingPrefDept.rows.length > 0) {
        preferred_department_id_to_use = existingPrefDept.rows[0].preferred_department_id;
        department_name = existingPrefDept.rows[0].department_name;
      } else {
        // Fetch doctor details to get their department if department_name is not provided
        if (!department_name) {
          const docResult = await client.query(`
            SELECT department, first_name, last_name FROM employees WHERE employee_id = $1 AND hospital_id = $2
          `, [employee_id, hospital_id]);
          if (docResult.rows.length > 0) {
            department_name = docResult.rows[0].department || 'General';
          } else {
            department_name = 'General';
          }
        }

        // Insert new record into preferred_departments
        const newPrefDept = await client.query(`
          INSERT INTO preferred_departments (
            hospital_id,
            patient_id,
            visit_id,
            umr_no,
            department_name,
            employee_id,
            created_at,
            updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
          ) RETURNING preferred_department_id
        `, [hospital_id, patient_id, visit_id, umr_no, department_name, employee_id]);

        preferred_department_id_to_use = newPrefDept.rows[0].preferred_department_id;
        console.log(`✅ Created new preferred_departments entry with ID: ${preferred_department_id_to_use} for doctor: ${employee_id}`);
      }
    }

    if (!employee_id) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: 'No doctor/employee assigned'
      });
    }

    console.log('Employee ID for follow-up:', employee_id);
    console.log('Preferred Department ID to use:', preferred_department_id_to_use);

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

    // 1. Create follow-up record FIRST
    const followUpResult = await client.query(`
      INSERT INTO follow_ups (
        hospital_id,
        patient_id,
        visit_id,
        employee_id,
        notes,
        created_at,
        updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      ) RETURNING follow_up_id
    `, [hospital_id, patient_id, visit_id, employee_id, notes]);

    const follow_up_id = followUpResult.rows[0].follow_up_id;
    console.log('✅ Follow-up record created with ID:', follow_up_id);

    // 2. Book Slot and Determine Sequence / Doctor Queue Number
    let target_slot_id = slot_id || existingAppointment?.slot_id;
    let slot_no = existingAppointment?.slot_no || null;
    let booking_number = existingAppointment?.booking_number || null;
    let doctor_queue_no = existingAppointment?.doctor_queue_no || existingAppointment?.slot_no || null;
    let overall_queue_no = existingAppointment?.overall_queue_no || null;

    if (isPrebooked) {
      // Pre-booked appointment case: Slot is already reserved/booked
      console.log(`✅ Using pre-booked appointment ID: ${existingAppointment.appointment_id}, slot_no: ${slot_no}`);
      if (target_slot_id) {
        await client.query(`
          UPDATE doctor_slots
          SET status = 'Booked', reserved_until = NULL, reserved_by = NULL
          WHERE slot_id = $1
        `, [target_slot_id]);
      }
      // Update appointment status to checked-in
      await client.query(`
        UPDATE appointments
        SET status = 'checked-in', remarks = 'checkin done', updated_at = CURRENT_TIMESTAMP
        WHERE appointment_id = $1
      `, [existingAppointment.appointment_id]);
      console.log(`✅ Updated existing appointment ${existingAppointment.appointment_id} status to checked-in`);
    } else {
      // Walk-in case: book selected slot
      if (target_slot_id) {
        const slotBookResult = await client.query(`
          UPDATE doctor_slots
          SET status = 'Booked', reserved_until = NULL, reserved_by = NULL
          WHERE slot_id = $1
          RETURNING slot_id, slot_no, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_start_time, slot_end_time
        `, [target_slot_id]);

        if (slotBookResult.rows.length > 0) {
          slot_no = slotBookResult.rows[0].slot_no;
          console.log(`✅ Booked slot ${target_slot_id} with slot_no:`, slot_no);
        }
      } else {
        const slotCheck = await client.query(`
          SELECT slot_id, slot_no FROM doctor_slots 
          WHERE employee_id = $1 AND DATE(slot_date) = CURRENT_DATE AND (status = 'Available' OR status = 'Reserved')
          ORDER BY slot_date ASC, slot_start_time ASC LIMIT 1
        `, [employee_id]);

        if (slotCheck.rows.length > 0) {
          target_slot_id = slotCheck.rows[0].slot_id;
          const slotBookResult = await client.query(`
            UPDATE doctor_slots
            SET status = 'Booked', reserved_until = NULL, reserved_by = NULL
            WHERE slot_id = $1
            RETURNING slot_id, slot_no
          `, [target_slot_id]);
          if (slotBookResult.rows.length > 0) {
            slot_no = slotBookResult.rows[0].slot_no;
            console.log(`✅ Booked slot ${target_slot_id} with slot_no:`, slot_no);
          }
        }
      }
    }

    // OPD Sequence Number based on booked slot_no (or fallback to max sequence + 1)
    let seq_number = slot_no || doctor_queue_no;
    let seq_id = null;

    if (!seq_number) {
      const seqCountResult = await client.query(`
        SELECT COALESCE(MAX(sn.seq_number), 0) as max_seq
        FROM opd_seq_no sn
        INNER JOIN preferred_departments pd ON sn.preferred_department_id = pd.preferred_department_id
        WHERE sn.hospital_id = $1 
          AND pd.employee_id = $2
          AND DATE(sn.created_at) = CURRENT_DATE
      `, [hospital_id, employee_id]);

      const maxSeq = parseInt(seqCountResult.rows[0].max_seq);
      seq_number = maxSeq + 1;
    }

    const seqFormatted = String(seq_number).padStart(5, '0');
    console.log(`Using sequence number for employee ${employee_id}:`, seqFormatted);

    // Insert into opd_seq_no table with follow_up_id
    const seqResult = await client.query(`
      INSERT INTO opd_seq_no (
        hospital_id,
        patient_id,
        visit_id,
        follow_up_id,
        preferred_department_id,
        umr_no,
        seq_number,
        is_follow_up,
        created_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP
      ) RETURNING seq_id
    `, [
      hospital_id,
      patient_id,
      visit_id,
      follow_up_id,
      preferred_department_id_to_use,
      umr_no,
      seq_number,
      true // is_follow_up = true
    ]);

    seq_id = seqResult.rows[0].seq_id;
    console.log('✅ Sequence stored with ID:', seq_id);
    console.log('   Sequence Number:', String(seq_number).padStart(5, '0'));
    console.log('   Employee ID:', employee_id);
    console.log('   Follow-up ID:', follow_up_id);
    console.log('   Preferred Department ID:', preferred_department_id_to_use);
    console.log('   Is Follow-up:', true);

    // 3. CREATE INVOICE (ONLY FOR WALK-INS, SKIP IF PRE-BOOKED APPOINTMENT)
    let invoice_id = null;
    let invoice_number = null;

    if (!isPrebooked && services && services.length > 0) {
      // Calculate total amount
      let total_amount = 0;
      services.forEach(service => {
        total_amount += parseFloat(service.quantity) * parseFloat(service.unit_price);
      });

      // Generate invoice number: INV-YYMMDD-XXXX
      const today = new Date();
      const year = today.getFullYear().toString().slice(-2); // 24
      const month = String(today.getMonth() + 1).padStart(2, '0'); // 08
      const day = String(today.getDate()).padStart(2, '0'); // 26
      const dateStr = `${year}${month}${day}`;

      // Get today's invoice count
      const invoiceCountResult = await client.query(`
        SELECT COUNT(*) as count 
        FROM billing_invoice 
        WHERE DATE(invoice_date) = CURRENT_DATE
      `);
      
      const todayCount = parseInt(invoiceCountResult.rows[0].count) + 1;
      const sequence = String(todayCount).padStart(4, '0');
      invoice_number = `INV-${dateStr}-${sequence}`;
      console.log('Generated Invoice Number:', invoice_number);

      // Calculate final amount (apply discount if any)
      let final_amount = total_amount;
      if (discount_id) {
        // Get discount details
        const discountResult = await client.query(
          'SELECT discount_percentage, discount_amount FROM discount_master WHERE discount_id = $1',
          [discount_id]
        );
        if (discountResult.rows.length > 0) {
          const discount = discountResult.rows[0];
          if (discount.discount_percentage) {
            final_amount = total_amount - (total_amount * discount.discount_percentage / 100);
          } else if (discount.discount_amount) {
            final_amount = total_amount - discount.discount_amount;
          }
        }
      }

      // Insert invoice
      const invoiceResult = await client.query(`
        INSERT INTO billing_invoice (
          patient_id,
          hospital_id,
          visits_id,
          umr_number,
          invoice_number,
          invoice_date,
          discount_id,
          total_amount,
          final_amount,
          is_paid,
          created_by,
          created_at,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, CURRENT_TIMESTAMP, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        ) RETURNING id
      `, [
        patient_id,
        hospital_id,
        visit_id,
        umr_no,
        invoice_number,
        discount_id,
        total_amount,
        final_amount,
        true, // is_paid = true (paid immediately)
        employee_id // created_by
      ]);

      invoice_id = invoiceResult.rows[0].id;
      console.log('✅ Invoice created with ID:', invoice_id);

      // Insert invoice items
      for (const service of services) {
        await client.query(`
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
          )
        `, [
          invoice_id,
          service.service_id,
          service.service_name,
          service.quantity,
          service.unit_price,
          parseFloat(service.quantity) * parseFloat(service.unit_price)
        ]);
      }
      console.log('✅ Invoice items created');

      // Insert payment record
      await client.query(`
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
        )
      `, [
        invoice_id,
        patient_id,
        visit_id,
        umr_no,
        hospital_id,
        final_amount,
        'INR',
        payment_mode,
        payment_reference,
        true, // is_clear = true (payment cleared)
        employee_id // received_by
      ]);
      console.log('✅ Payment record created');
    } else if (isPrebooked) {
      console.log('ℹ️ Pre-booked appointment: Skipped invoice and payment creation');
    }

    // 4. CREATE APPOINTMENT WITH CHECKED-IN STATUS (ONLY FOR WALK-INS)
    if (!isPrebooked && target_slot_id) {
      doctor_queue_no = slot_no; // Booked slot number is the doctor queue number

      if (!doctor_queue_no) {
        // Fallback to table count only if slot_no was not found
        const queueResult = await client.query(`
          SELECT COALESCE(MAX(doctor_queue_no), 0) as max_queue
          FROM appointments
          WHERE hospital_id = $1 AND emp_id = $2 AND appointment_date = CURRENT_DATE
        `, [hospital_id, employee_id]);

        doctor_queue_no = parseInt(queueResult.rows[0].max_queue) + 1;
      }

      // Get overall queue number (global for hospital)
      const overallQueueResult = await client.query(`
        SELECT COALESCE(MAX(overall_queue_no), 0) as max_queue
        FROM appointments
        WHERE hospital_id = $1 AND appointment_date = CURRENT_DATE
      `, [hospital_id]);

      overall_queue_no = parseInt(overallQueueResult.rows[0].max_queue) + 1;

      // Generate booking number: APT-YYYYMMDD-XXXXX
      const today = new Date();
      const yearFull = today.getFullYear();
      const monthFull = String(today.getMonth() + 1).padStart(2, '0');
      const dayFull = String(today.getDate()).padStart(2, '0');
      const dateStrFull = `${yearFull}${monthFull}${dayFull}`;
      const doctorQueueStr = String(doctor_queue_no).padStart(5, '0');
      booking_number = `APT-${dateStrFull}-${doctorQueueStr}`;
      console.log('Generated Booking Number:', booking_number);
      console.log('Using doctor_queue_no (booked slot_no):', doctor_queue_no);

      // Insert appointment with status 'checked-in' and remarks 'checkin done'
      const appointmentResult = await client.query(`
        INSERT INTO appointments (
          hospital_id,
          booking_number,
          emp_id,
          patient_id,
          slot_id,
          appointment_date,
          overall_queue_no,
          doctor_queue_no,
          status,
          notes,
          remarks,
          created_at,
          updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
        ) RETURNING appointment_id
      `, [
        hospital_id,
        booking_number,
        employee_id,
        patient_id,
        target_slot_id,
        new Date().toISOString().split('T')[0], // today's date
        overall_queue_no,
        doctor_queue_no,
        'checked-in', // Status set to checked-in
        notes || `Follow-up appointment for visit ${visit_id}`,
        'checkin done' // Remarks set to checkin done
      ]);

      appointment_id = appointmentResult.rows[0].appointment_id;
      console.log('✅ Appointment created with ID:', appointment_id);
      console.log('   Booking Number:', booking_number);
      console.log('   Doctor Queue No (slot_no):', doctor_queue_no);
      console.log('   Overall Queue No:', overall_queue_no);
      console.log('   Status: checked-in');
      console.log('   Remarks: checkin done');
    } else if (!isPrebooked) {
      console.log('⚠️ No available slot found for today, appointment not created');
    }

    // Commit transaction
    await client.query('COMMIT');
    console.log('\n✅ Transaction committed successfully');

    // Fetch the complete follow-up data
    const completeData = await client.query(`
      SELECT 
        fu.follow_up_id,
        fu.hospital_id,
        fu.patient_id,
        fu.visit_id,
        fu.notes,
        fu.created_at,
        fu.updated_at,
        p.first_name,
        p.last_name,
        p.umr_no,
        ov.visit_date,
        ov.visit_type,
        ov.cheif_complaint,
        ov.valid_date,
        ov.qr_code_value,
        ov.created_by as visit_created_by,
        e.first_name as created_by_first_name,
        e.last_name as created_by_last_name,
        sn.seq_number,
        sn.is_follow_up,
        pd.department_name,
        pd.employee_id as doctor_employee_id,
        doc.first_name as doctor_first_name,
        doc.last_name as doctor_last_name,
        CONCAT(doc.first_name, ' ', doc.last_name) as doctor_name
      FROM follow_ups fu
      INNER JOIN patients p ON fu.patient_id = p.patient_id
      INNER JOIN opd_visits ov ON fu.visit_id = ov.visit_id
      LEFT JOIN employees e ON ov.created_by = e.employee_id
      LEFT JOIN opd_seq_no sn ON fu.follow_up_id = sn.follow_up_id
      LEFT JOIN preferred_departments pd ON sn.preferred_department_id = pd.preferred_department_id
      LEFT JOIN employees doc ON pd.employee_id = doc.employee_id
      WHERE fu.follow_up_id = $1
    `, [follow_up_id]);

    // Prepare response
    const responseData = {
      follow_up: completeData.rows[0],
      follow_up_id: follow_up_id,
      visit_id: visit_id,
      seq_number: String(seq_number).padStart(5, '0'),
      seq_id: seq_id,
      is_follow_up: true,
      preferred_department_id: preferred_department_id_to_use,
      employee_id: employee_id
    };

    // Add invoice data if created
    if (invoice_id) {
      responseData.invoice = {
        invoice_id: invoice_id,
        invoice_number: invoice_number,
        is_paid: true
      };
    }

    // Add appointment data if created
    if (appointment_id) {
      responseData.appointment = {
        appointment_id: appointment_id,
        booking_number: booking_number,
        doctor_queue_no: doctor_queue_no,
        overall_queue_no: overall_queue_no,
        status: 'checked-in',
        remarks: 'checkin done'
      };
    }

    res.status(201).json({
      success: true,
      message: 'Follow-up created successfully with check-in',
      data: responseData
    });

  } catch (error) {
    // Rollback transaction on error
    await client.query('ROLLBACK');
    console.error('\n❌ Error creating follow-up:', error);
    console.error('❌ Error message:', error.message);
    console.error('❌ Error detail:', error.detail);
    console.error('❌ Error code:', error.code);
    
    res.status(500).json({
      success: false,
      message: 'Error creating follow-up',
      error: error.message,
      details: error.detail || null,
      code: error.code || null
    });
  } finally {
    client.release();
  }
};

// display today's follow-ups
export const getTodayFollowUps = async (req, res) => {
  try {
    const { hospital_id, employee_id } = req.query;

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
      let conditions = ['fu.hospital_id = $1', 'DATE(fu.created_at) = CURRENT_DATE'];
      let values = [hospital_id];
      let paramIndex = 2;

      // Filter by employee_id if provided (from preferred_departments)
      if (employee_id) {
        conditions.push(`pd.employee_id = $${paramIndex}`);
        values.push(employee_id);
        paramIndex++;
      }

      const whereClause = conditions.join(' AND ');

      // Get today's follow-ups with complete details
      const query = `
        SELECT 
          fu.follow_up_id,
          fu.hospital_id,
          fu.patient_id,
          fu.visit_id,
          fu.notes,
          fu.created_at,
          fu.updated_at,
          -- Patient details
          p.first_name as patient_first_name,
          p.last_name as patient_last_name,
          CONCAT(p.first_name, ' ', p.last_name) as patient_name,
          p.umr_no,
          p.age,
          p.gender,
          -- Visit details
          ov.visit_date,
          ov.visit_type,
          ov.cheif_complaint,
          ov.valid_date,
          ov.qr_code_value,
          -- Preferred department details
          pd.preferred_department_id,
          pd.department_name,
          pd.employee_id as doctor_employee_id,
          -- Employee/Doctor details
          e.first_name as doctor_first_name,
          e.last_name as doctor_last_name,
          CONCAT(e.first_name, ' ', e.last_name) as doctor_name,
          -- Sequence number
          sn.seq_number,
          sn.is_follow_up,
          sn.created_at as seq_created_at
        FROM follow_ups fu
        INNER JOIN patients p ON fu.patient_id = p.patient_id
        INNER JOIN opd_visits ov ON fu.visit_id = ov.visit_id
        LEFT JOIN opd_seq_no sn ON fu.follow_up_id = sn.follow_up_id
        LEFT JOIN preferred_departments pd ON sn.preferred_department_id = pd.preferred_department_id
        LEFT JOIN employees e ON pd.employee_id = e.employee_id
        WHERE ${whereClause}
        ORDER BY fu.created_at DESC
      `;

      const result = await client.query(query, values);

      // Calculate summary statistics
      const summary = {
        total_follow_ups: result.rows.length,
        unique_patients: new Set(result.rows.map(row => row.patient_id)).size,
        unique_doctors: new Set(result.rows.map(row => row.doctor_employee_id).filter(id => id)).size,
        departments: [...new Set(result.rows.map(row => row.department_name).filter(dept => dept))]
      };

      // Format the response data
      const formattedData = result.rows.map(row => ({
        ...row,
        seq_number: row.seq_number ? String(row.seq_number).padStart(5, '0') : null,
        created_at_formatted: row.created_at ? new Date(row.created_at).toLocaleString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }) : null,
        visit_date_formatted: row.visit_date ? new Date(row.visit_date).toLocaleString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }) : null,
        valid_date_formatted: row.valid_date ? new Date(row.valid_date).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric'
        }) : null
      }));

      res.status(200).json({
        success: true,
        message: 'Today\'s follow-ups retrieved successfully',
        summary: summary,
        count: result.rows.length,
        data: formattedData
      });

    } catch (error) {
      console.error('Error fetching today\'s follow-ups:', error);
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('Error in getTodayFollowUps:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching today\'s follow-ups',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
};