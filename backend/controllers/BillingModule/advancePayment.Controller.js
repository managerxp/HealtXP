import pool from "../../config/database.js";

//create advance payment record
export const createAdvancePayment = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id } = req.query;
  try {
    await client.query("BEGIN");

    const {
      patient_id,
      casesheet_id,
      advance_amount,
      currency,
      payment_mode,
      payment_reference,
      received_by,
      remarks,
    } = req.body;

    // Validate required fields
    if (!patient_id || !advance_amount) {
      await client.query("ROLLBACK");
      return res
        .status(400)
        .json({ success: false, message: "Missing required fields" });
    }

    // Create advance payment record
    const paymentResult = await client.query(
      `INSERT INTO advance_payments (
        patient_id, 
        casesheet_id, 
        amount, 
        currency, 
        payment_mode, 
        payment_reference, 
        received_by, 
        remarks,
        hospital_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING advance_payment_id, patient_id, casesheet_id, amount, currency, payment_mode, payment_reference, received_by, received_at, remarks`,
      hospital_id,
      [
        patient_id,
        casesheet_id || null,
        advance_amount,
        currency || "INR",
        payment_mode,
        payment_reference || null,
        received_by,
        remarks || null,
        hospital_id,
      ],
    );

    // Create payment record in payments table with type 'advance'
    await client.query(
      `INSERT INTO payments (
        patient_id, 
        casesheet_id, 
        amount, 
        currency, 
        payment_mode, 
        payment_type, 
        payment_reference, 
        received_by, 
        remarks,
        hospital_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
      [
        patient_id,
        casesheet_id || null,
        advance_amount,
        currency || "INR",
        payment_mode,
        "advance",
        payment_reference || null,
        received_by,
        remarks || null,
        hospital_id,
      ],
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Advance payment created successfully",
      data: {
        advance_payment: paymentResult.rows[0],
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating advance payment:", error);
    res
      .status(500)
      .json({
        success: false,
        message: "Error creating advance payment",
        error: error.message,
      });
  } finally {
    client.release();
  }
};

//display all advance payments
export const getAdvancePayments = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const result = await pool.query(
      `SELECT 
        advance_payment_id,
        patient_id,
        casesheet_id,
        amount,
        currency,
        payment_mode,
        payment_reference,
        received_by,
        received_at,
        remarks
      FROM advance_payments
      WHERE hospital_id = $1
      ORDER BY received_at DESC`,
      [hospital_id],
    );

    res.status(200).json({
      success: true,
      message: "Advance payments retrieved successfully",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching advance payments:", error);
    res
      .status(500)
      .json({
        success: false,
        message: "Error fetching advance payments",
        error: error.message,
      });
  }
};

//display advance payments by patient
export const getAdvancePaymentsByPatient = async (req, res) => {
  try {
    const { patient_id } = req.params;
    const { hospital_id } = req.query;
    if (!patient_id) {
      return res
        .status(400)
        .json({ success: false, message: "Patient ID is required" });
    }

    const result = await pool.query(
      `SELECT 
        advance_payment_id,
        patient_id,
        casesheet_id,
        amount,
        currency,
        payment_mode,
        payment_reference,
        received_by,
        received_at,
        remarks
      FROM advance_payments
      WHERE patient_id = $1
        AND hospital_id = $2
      ORDER BY received_at DESC`,
      [patient_id, hospital_id],
    );

    res.status(200).json({
      success: true,
      message: "Advance payments retrieved successfully",
      data: result.rows,
      count: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching advance payments:", error);
    res
      .status(500)
      .json({
        success: false,
        message: "Error fetching advance payments",
        error: error.message,
      });
  }
};
