import { tenant } from "../config/tenant.js";
import { bookedElsewhere } from "../services/doctorClash.js";
import { notifyAppointment } from "../services/appointmentNotify.js";
import pool from "../config/database.js";

// Get all appointments
export const getAllAppointments = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `
      SELECT 
        a.*, 
        e.first_name as doctor_first_name,
        e.last_name as doctor_last_name,
        e.specialization as doctor_specialization,
        e.designation as doctor_designation,
        e.department as doctor_department,
        e.photo_url as doctor_photo_url,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.photo_url as patient_photo_url,
        c.phone_number as patient_phone,
        c.email_id as patient_email,
        (SELECT o.amount::float FROM online_payments o WHERE o.appointment_id = a.appointment_id AND o.status IN ('paid', 'paid_needs_review') LIMIT 1) as fee_paid_online,
        (SELECT 'on ' || TO_CHAR(a.appointment_date, 'YYYY-MM-DD') || ' at ' || TO_CHAR(s.slot_start_time, 'HH24:MI:SS') FROM doctor_slots s WHERE s.slot_id = a.slot_id) as booked_for
      FROM appointments a
      LEFT JOIN employees e ON a.emp_id = e.employee_id
      LEFT JOIN patients p ON a.patient_id = p.patient_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE a.hospital_id = $1
        AND a.status IN ('scheduled', 'completed', 'cancelled')
      ORDER BY a.created_at DESC
    `;

    const result = await pool.query(query, [hospital_id]);

    // Format the data to include combined names and structured information
    const formattedData = result.rows.map((row) => ({
      appointment_id: row.appointment_id,
      booking_number: row.booking_number,
      emp_id: row.emp_id,
      patient_id: row.patient_id,
      slot_id: row.slot_id,
      slot_no: row.slot_no,
      status: row.status,
      notes: row.notes,
      fee_paid_online: row.fee_paid_online,
      booked_for: row.booked_for,
      created_at: row.created_at,
      updated_at: row.updated_at,

      // Doctor information
      doctor: {
        id: row.emp_id,
        first_name: row.doctor_first_name,
        last_name: row.doctor_last_name,
        full_name:
          `${row.doctor_first_name || ""} ${row.doctor_last_name || ""}`.trim(),
        specialization: row.doctor_specialization,
        photo_url: row.doctor_photo_url,
        department: row.doctor_department,
        designation: row.doctor_designation,
      },

      // Patient information
      patient: {
        id: row.patient_id,
        first_name: row.patient_first_name,
        last_name: row.patient_last_name,
        full_name:
          `${row.patient_first_name || ""} ${row.patient_last_name || ""}`.trim(),
        phone: row.patient_phone,
        email: row.patient_email,
        photo_url: row.patient_photo_url,
      },
    }));

    res.json({
      success: true,
      data: formattedData,
      total: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching appointments:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching appointments",
    });
  }
};

// Get appointment by ID
export const getAppointmentById = async (req, res) => {
  try {
    const { id } = req.params;

    const query = `
      SELECT a.*, 
             e.first_name as doctor_name,
             p.first_name as patient_name
      FROM appointments a
      LEFT JOIN employees e ON a.emp_id = e.employee_id
      LEFT JOIN patients p ON a.patient_id = p.patient_id
      WHERE a.appointment_id = $1
    `;

    const result = await pool.query(query, [id]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    res.json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error fetching appointment:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching appointment",
    });
  }
};

// Create new appointment
export const createAppointment = async (req, res) => {
  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    const { emp_id, patient_id, slot_id, notes, hospital_id, date, services } = req.body;

    // The same doctor may work at another clinic: never book them in two places at once (checked before the slot is taken)
    const want = (await db.query("SELECT TO_CHAR(slot_date, 'YYYY-MM-DD') AS d, slot_start_time AS s, slot_end_time AS e FROM doctor_slots WHERE slot_id = $1", [slot_id])).rows[0];
    if (want && await tenant.exit(() => bookedElsewhere(pool, { empId: emp_id, hospitalId: hospital_id, date: want.d, start: want.s, end: want.e }))) {
      await db.query("ROLLBACK");
      return res.status(409).json({ success: false, message: "This doctor is already booked at another clinic at that time. Please choose another time." });
    }

    // Layer 1 — Atomic conditional lock.
    const lockResult = await db.query(
      `UPDATE doctor_slots
       SET status = 'Booked', reserved_until = NULL, reserved_by = NULL
       WHERE slot_id = $1
         AND (
           status = 'Available'
           OR (status = 'Reserved' AND reserved_by = $2)
           OR (status = 'Reserved' AND reserved_until < NOW())
         )
       RETURNING slot_id, slot_no, TO_CHAR(slot_date, 'YYYY-MM-DD') AS slot_date, slot_start_time, slot_end_time`,
      [slot_id, patient_id],
    );

    if (lockResult.rowCount === 0) {
      await db.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "This slot was just booked by someone else. Please select another time.",
      });
    }

    // Extract exact appointment date: prioritize the locked slot's date, or clean formatted date
    let appointmentDate = lockResult.rows[0].slot_date;
    if (!appointmentDate && date) {
      if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}/.test(date)) {
        appointmentDate = date.slice(0, 10);
      } else {
        const d = new Date(date);
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, "0");
        const day = String(d.getDate()).padStart(2, "0");
        appointmentDate = `${y}-${m}-${day}`;
      }
    }
    if (!appointmentDate) {
      const d = new Date();
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      const day = String(d.getDate()).padStart(2, "0");
      appointmentDate = `${y}-${m}-${day}`;
    }
    
    // Doctor queue number: use slot_no or compute next sequence for doctor on that date
    let doctorQueueNo = lockResult.rows[0].slot_no;
    if (!doctorQueueNo) {
      const docQueueResult = await db.query(
        `SELECT COALESCE(MAX(doctor_queue_no), 0) + 1 AS next_doc_queue
         FROM appointments
         WHERE hospital_id = $1
           AND emp_id = $2
           AND appointment_date = $3`,
        [hospital_id, emp_id, appointmentDate],
      );
      doctorQueueNo = docQueueResult.rows[0].next_doc_queue;
    }

    // Overall queue number for that hospital on that date
    const queueResult = await db.query(
      `SELECT COALESCE(MAX(overall_queue_no), 0) + 1 AS next_queue
       FROM appointments
       WHERE hospital_id = $1
         AND appointment_date = $2`,
      [hospital_id, appointmentDate],
    );
    const overallQueueNo = queueResult.rows[0].next_queue;

    // Insert appointment with doctor_queue_no and overallQueueNo
    const insertResult = await db.query(
      `INSERT INTO appointments (emp_id, patient_id, slot_id, notes, hospital_id, appointment_date,
       overall_queue_no, doctor_queue_no)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING appointment_id`,
      [emp_id, patient_id, slot_id, notes, hospital_id, appointmentDate, overallQueueNo, doctorQueueNo],
    );

    const appointmentId = insertResult.rows[0].appointment_id;
    const datePart = appointmentDate.replace(/-/g, "");
    const bookingNumber = `APT-${datePart}-${String(appointmentId).padStart(5, "0")}`;

    const result = await db.query(
      `UPDATE appointments SET booking_number = $1 WHERE appointment_id = $2 RETURNING *`,
      [bookingNumber, appointmentId],
    );

    // --- BILLING INVOICE CREATION ---
    let invoiceData = null;

    if (services && services.length > 0) {
      // Generate invoice number: INV-YYMMDD-SEQUENCE
      const today = new Date();
      const year = String(today.getFullYear()).slice(-2);
      const month = String(today.getMonth() + 1).padStart(2, '0');
      const day = String(today.getDate()).padStart(2, '0');
      const dateStr = `${year}${month}${day}`;

      // Get the sequence number for today
      const sequenceResult = await db.query(
        `SELECT COUNT(*) + 1 AS next_seq
         FROM billing_invoice
         WHERE DATE(invoice_date) = CURRENT_DATE AND hospital_id = $1`,
        [hospital_id]
      );
      const sequenceNo = String(sequenceResult.rows[0].next_seq).padStart(4, '0');
      const invoiceNumber = `INV-${dateStr}-${sequenceNo}`;

      // Get patient UMR number if available
      const patientInfo = await db.query(
        `SELECT umr_no FROM patients WHERE patient_id = $1`,
        [patient_id]
      );
      const umrNumber = patientInfo.rows[0]?.umr_no || null;

      // Calculate totals from services
      let totalAmount = 0;
      const serviceItems = [];

      for (const service of services) {
        const serviceDetails = await db.query(
          `SELECT service_name, price FROM service_item_mapping WHERE service_id = $1`,
          [service.service_id]
        );
        
        if (serviceDetails.rows.length > 0) {
          const unitPrice = parseFloat(serviceDetails.rows[0].price);
          const quantity = service.quantity || 1;
          const totalPrice = unitPrice * quantity;
          totalAmount += totalPrice;
          
          serviceItems.push({
            service_id: service.service_id,
            service_name: serviceDetails.rows[0].service_name,
            quantity: quantity,
            unit_price: unitPrice,
            total_price: totalPrice
          });
        }
      }

      if (serviceItems.length > 0) {
        // Create invoice
        const invoiceResult = await db.query(
          `INSERT INTO billing_invoice 
           (patient_id, hospital_id, visits_id, umr_number, invoice_number, 
            invoice_date, total_amount, final_amount, is_paid, created_by, created_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
           RETURNING id, invoice_number, total_amount, final_amount, is_paid`,
          [
            patient_id,
            hospital_id,
            null,
            umrNumber,
            invoiceNumber,
            new Date(),
            totalAmount,
            totalAmount,
            true,
            emp_id
          ]
        );

        const invoiceId = invoiceResult.rows[0].id;

        // Insert invoice items
        for (const item of serviceItems) {
          await db.query(
            `INSERT INTO billing_invoice_items 
             (invoice_id, service_id, service_name, quantity, unit_price, total_price)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [
              invoiceId,
              item.service_id,
              item.service_name,
              item.quantity,
              item.unit_price,
              item.total_price
            ]
          );
        }

        // Create payment record
        await db.query(
          `INSERT INTO billing_payments 
           (invoice_id, patient_id, visits_id, umr_no, hospital_id, 
            amount, payment_mode, is_clear, received_at)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, CURRENT_TIMESTAMP)
           RETURNING id`,
          [
            invoiceId,
            patient_id,
            null,
            umrNumber,
            hospital_id,
            totalAmount,
            ['upi', 'card'].includes(String(req.body.payment_mode || '').toLowerCase()) ? req.body.payment_mode.toLowerCase() : 'cash',
            true
          ]
        );

        invoiceData = {
          invoice_id: invoiceId,
          invoice_number: invoiceNumber,
          total_amount: totalAmount,
          is_paid: true,
          items_count: serviceItems.length
        };
      }
    }

    await db.query("COMMIT");
    notifyAppointment("confirmed", appointmentId); // after the booking is saved; not awaited

    res.status(201).json({
      success: true,
      message: "Appointment created successfully" + (invoiceData ? " with invoice" : ""),
      data: {
        appointment: result.rows[0],
        invoice: invoiceData
      },
    });
  } catch (error) {
    await db.query("ROLLBACK");
    console.error("Error creating appointment:", error);
    res.status(500).json({
      success: false,
      message: "Error creating appointment",
      error: error.message,
    });
  } finally {
    db.release();
  }
};

// Update appointment
export const updateAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const { emp_id, patient_id, slot_id, status, notes } = req.body;

    const query = `
      UPDATE appointments 
      SET emp_id = COALESCE($1, emp_id), patient_id = COALESCE($2, patient_id), slot_id = COALESCE($3, slot_id),
          status = COALESCE($4, status), notes = COALESCE($5, notes), updated_at = CURRENT_TIMESTAMP
      WHERE appointment_id = $6
      RETURNING *
    `;

    const result = await pool.query(query, [
      emp_id,
      patient_id,
      slot_id,
      status,
      notes,
      id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    res.json({
      success: true,
      message: "Appointment updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating appointment:", error);
    res.status(500).json({
      success: false,
      message: "Error updating appointment",
    });
  }
};

// Delete appointment
export const deleteAppointment = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      "DELETE FROM appointments WHERE appointment_id = $1 RETURNING *",
      [id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Appointment not found",
      });
    }

    res.json({
      success: true,
      message: "Appointment deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting appointment:", error);
    res.status(500).json({
      success: false,
      message: "Error deleting appointment",
    });
  }
};
// Get appointments by patient ID
export const getAppointmentsByPatientId = async (req, res) => {
  try {
    const { patientId } = req.params;
    const { hospital_id } = req.query;

    const query = `
      SELECT
        a.*,
        e.first_name as doctor_first_name,
        e.last_name as doctor_last_name,
        e.specialization as doctor_specialization,
        e.photo_url as doctor_photo_url,
        e.designation as doctor_designation,
        e.department as doctor_department,
        e.employee_id,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.photo_url as patient_photo_url,
        c.phone_number as patient_phone,
        c.email_id as patient_email,
        ds.slot_date,
        ds.slot_start_time,
        ds.slot_end_time
      FROM appointments a
      LEFT JOIN employees e ON a.emp_id = e.employee_id
      LEFT JOIN patients p ON a.patient_id = p.patient_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      LEFT JOIN doctor_slots ds ON a.slot_id = ds.slot_id
      WHERE a.patient_id = $1
        AND a.hospital_id = $2
      ORDER BY a.created_at DESC
    `;

    const result = await pool.query(query, [patientId, hospital_id]);

    const formattedData = result.rows.map((row) => ({
      appointment_id: row.appointment_id,
      booking_number: row.booking_number,
      emp_id: row.emp_id,
      patient_id: row.patient_id,
      slot_id: row.slot_id,
      status: row.status,
      notes: row.notes,
      fee_paid_online: row.fee_paid_online,
      booked_for: row.booked_for,
      created_at: row.created_at,
      updated_at: row.updated_at,

      doctor: {
        id: row.emp_id,
        first_name: row.doctor_first_name,
        last_name: row.doctor_last_name,
        full_name:
          `${row.doctor_first_name || ""} ${row.doctor_last_name || ""}`.trim(),
        specialization: row.doctor_specialization,
        designation: row.doctor_designation,
        department: row.doctor_department,
        photo_url: row.doctor_photo_url,
        employee_id: row.employee_id,
      },

      patient: {
        id: row.patient_id,
        first_name: row.patient_first_name,
        last_name: row.patient_last_name,
        full_name:
          `${row.patient_first_name || ""} ${row.patient_last_name || ""}`.trim(),
        phone: row.patient_phone,
        email: row.patient_email,
        photo_url: row.patient_photo_url,
      },

      slot_date: row.slot_date,
      slot_start_time: row.slot_start_time,
      slot_end_time: row.slot_end_time,
    }));

    res.json({
      success: true,
      data: formattedData,
    });
  } catch (error) {
    console.error("Error fetching patient appointments:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching patient appointments",
    });
  }
};
// Get appointments by employee ID
export const getAppointmentsByEmpId = async (req, res) => {
  try {
    const { empId } = req.params;

    const query = `
      SELECT 
        a.*, 
        e.first_name as doctor_first_name,
        e.last_name as doctor_last_name,
        e.specialization as doctor_specialization,
        e.photo_url as doctor_photo_url,
        e.designation as doctor_designation,
        e.department as doctor_department,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.photo_url as patient_photo_url,
        c.phone_number as patient_phone,
        c.email_id as patient_email,
        (SELECT o.amount::float FROM online_payments o WHERE o.appointment_id = a.appointment_id AND o.status IN ('paid', 'paid_needs_review') LIMIT 1) as fee_paid_online,
        (SELECT 'on ' || TO_CHAR(a.appointment_date, 'YYYY-MM-DD') || ' at ' || TO_CHAR(s.slot_start_time, 'HH24:MI:SS') FROM doctor_slots s WHERE s.slot_id = a.slot_id) as booked_for
      FROM appointments a
      LEFT JOIN employees e ON a.emp_id = e.employee_id
      LEFT JOIN patients p ON a.patient_id = p.patient_id
      LEFT JOIN communication c ON p.contact_id = c.contact_id
      WHERE a.emp_id = $1
      ORDER BY a.created_at DESC
    `;

    const result = await pool.query(query, [empId]);

    const formattedData = result.rows.map((row) => ({
      appointment_id: row.appointment_id,
      booking_number: row.booking_number,
      emp_id: row.emp_id,
      patient_id: row.patient_id,
      slot_id: row.slot_id,
      slot_no: row.slot_no,
      status: row.status,
      notes: row.notes,
      fee_paid_online: row.fee_paid_online,
      booked_for: row.booked_for,
      created_at: row.created_at,
      updated_at: row.updated_at,

      doctor: {
        id: row.emp_id,
        first_name: row.doctor_first_name,
        last_name: row.doctor_last_name,
        full_name:
          `${row.doctor_first_name || ""} ${row.doctor_last_name || ""}`.trim(),
        specialization: row.doctor_specialization,
        designation: row.doctor_designation,
        department: row.doctor_department,
        photo_url: row.doctor_photo_url,
      },

      patient: {
        id: row.patient_id,
        first_name: row.patient_first_name,
        last_name: row.patient_last_name,
        full_name:
          `${row.patient_first_name || ""} ${row.patient_last_name || ""}`.trim(),
        phone: row.patient_phone,
        email: row.patient_email,
        photo_url: row.patient_photo_url,
      },
    }));

    res.json({
      success: true,
      data: formattedData,
      count: formattedData.length,
    });
  } catch (error) {
    console.error("Error fetching employee appointments:", error);
    res.status(500).json({
      success: false,
      message: "Error fetching employee appointments",
    });
  }
};

export const getTodayAppointmentsCount = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const now = new Date();

    const startOfDay = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0,
    );

    const startOfTomorrow = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() + 1,
      0,
      0,
      0,
      0,
    );

    const result = await pool.query(
      `
      SELECT COUNT(*) AS count
      FROM appointments
      WHERE created_at >= $1
        AND created_at < $2
        AND hospital_id = $3
      `,
      [startOfDay, startOfTomorrow, hospital_id],
    );

    res.json({
      count: Number(result.rows[0].count),
    });
  } catch (error) {
    console.error(error);
    res
      .status(500)
      .json({ error: "Failed to fetch today's appointments count" });
  }
};

// cancel appointment
export const cancelAppointment = async (req, res) => {
  const { id } = req.params;
  const { cancellation_reason_type, cancellation_reason } = req.body || {};

  try {
    await pool.query("BEGIN");

    // Lock the appointment row
    const selectResult = await pool.query(
      "SELECT * FROM appointments WHERE appointment_id = $1 FOR UPDATE",
      [id],
    );

    if (selectResult.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const appointment = selectResult.rows[0];

    if (appointment.status === "cancelled") {
      await pool.query("ROLLBACK");
      return res
        .status(400)
        .json({ success: false, message: "Appointment already cancelled" });
    }

    // Build a cancellation note to store in remarks (preserve existing remarks)
    const noteParts = [];
    if (cancellation_reason_type)
      noteParts.push(`Type: ${cancellation_reason_type}`);
    if (cancellation_reason) noteParts.push(`Reason: ${cancellation_reason}`);
    noteParts.push(`Cancelled By: patient`);
    noteParts.push(`Cancelled At: ${new Date().toISOString()}`);
    const cancelNote = noteParts.join(" | ");

    const updatedRemarks = appointment.remarks
      ? `${appointment.remarks}\n${cancelNote}`
      : cancelNote;

    // Update appointment status and remarks
    const updateQuery = `
      UPDATE appointments
      SET status = 'cancelled', remarks = $1, updated_at = CURRENT_TIMESTAMP
      WHERE appointment_id = $2
      RETURNING *
    `;

    const updateResult = await pool.query(updateQuery, [updatedRemarks, id]);

    // Free the slot if there is one
    if (appointment.slot_id) {
      await pool.query(
        `UPDATE doctor_slots SET status = 'Available' WHERE slot_id = $1`,
        [appointment.slot_id],
      );
    }

    await pool.query("COMMIT");
    notifyAppointment("cancelled", id);

    res.json({
      success: true,
      message: "Appointment cancelled successfully",
      data: updateResult.rows[0],
    });
  } catch (error) {
    console.error("Error cancelling appointment:", error);
    try {
      await pool.query("ROLLBACK");
    } catch (e) {
      console.error("Rollback failed:", e);
    }
    res
      .status(500)
      .json({ success: false, message: "Error cancelling appointment" });
  }
};

export const rescheduleAppointment = async (req, res) => {
  const { id } = req.params;
  try {
    await pool.query("BEGIN");
    // Lock the appointment row
    const selectResult = await pool.query(
      "SELECT * FROM appointments WHERE appointment_id = $1 FOR UPDATE",
      [id],
    );

    if (selectResult.rows.length === 0) {
      await pool.query("ROLLBACK");
      return res
        .status(404)
        .json({ success: false, message: "Appointment not found" });
    }

    const appointment = selectResult.rows[0];

    if (appointment.status === "cancelled") {
      await pool.query("ROLLBACK");
      return res
        .status(400)
        .json({ success: false, message: "Appointment already cancelled" });
    }

    // Update appointment status and remarks
    const updateQuery = `
      UPDATE appointments
      SET status = 'rescheduled', updated_at = CURRENT_TIMESTAMP
      WHERE appointment_id = $1
      RETURNING *
    `;

    const updateResult = await pool.query(updateQuery, [id]);

    if (appointment.slot_id) {
      await pool.query(
        `UPDATE doctor_slots SET status = 'Available' WHERE slot_id = $1`,
        [appointment.slot_id],
      );
    }

    await pool.query("COMMIT");

    res.json({
      success: true,
      message: "Appointment rescheduled successfully",
      data: updateResult.rows[0],
    });
  } catch (error) {
    console.error("Error rescheduling appointment:", error);
    try {
      await pool.query("ROLLBACK");
    } catch (e) {
      console.error("Rollback failed:", e);
    }
    res
      .status(500)
      .json({ success: false, message: "Error rescheduling appointment" });
  }
};
