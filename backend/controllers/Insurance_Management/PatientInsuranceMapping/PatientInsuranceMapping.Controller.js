import pool from "../../../config/database.js";

export const createPatientInsurance = async (req, res) => {
  const client = await pool.connect();
  console.log("Received request to create patient insurance with data:", req.body);

  try {
    await client.query("BEGIN");

    const {
      patient_id,
      insurance_id,
      plan_id,
      policy_number,
      policy_holder_name,
      policy_type,
      sum_insured,
      declared_balance,
      policy_start_date,
      policy_end_date,
      tpa_name,
      tpa_contact,
      tpa_email,
      tpa_phone,
      verification_status,
      created_by,
    } = req.body;

    const result = await client.query(
      `
      INSERT INTO patient_insurance_policy (
        patient_id,
        insurance_id,
        plan_id,
        policy_number,
        policy_holder_name,
        policy_type,
        sum_insured,
        declared_balance,
        policy_start_date,
        policy_end_date,
        tpa_name,
        tpa_contact_person,
        tpa_email,
        tpa_phone_number,
        verification_status,
        created_by
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16
      )
      RETURNING *
      `,
      [
        patient_id,
        insurance_id,
        plan_id,
        policy_number,
        policy_holder_name,
        policy_type,
        sum_insured,
        declared_balance ?? sum_insured, 
        policy_start_date,
        policy_end_date,
        tpa_name,
        tpa_contact,
        tpa_email,
        tpa_phone,
        verification_status || "PENDING",
        created_by,
      ]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Insurance policy created successfully",
      data: result.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");

    console.error("CREATE PATIENT INSURANCE ERROR:", err);

    if (err.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "This insurance plan is already mapped to the patient",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create patient insurance policy",
    });
  } finally {
    client.release();
  }
};

export const updatePatientInsurance = async (req, res) => {
  const { id } = req.params;

  try {
    const {
      policy_holder_name,
      policy_type,
      sum_insured,
      declared_balance,
      policy_start_date,
      policy_end_date,
      tpa_name,
      tpa_contact,
      tpa_email,
      tpa_phone,
      verification_status,
      updated_by,
    } = req.body;

    const result = await pool.query(
      `
      UPDATE patient_insurance_policy
      SET
        policy_holder_name = $1,
        policy_type = $2,
        sum_insured = $3,
        declared_balance = $4,
        policy_start_date = $5,
        policy_end_date = $6,
        tpa_name = $7,
        tpa_contact_person = $8,
        tpa_email = $9,
        tpa_phone_number = $10,
        verification_status = $11,
        updated_by = $12,
        updated_at = CURRENT_TIMESTAMP
      WHERE patient_insurance_id = $13
        AND is_active = TRUE
      RETURNING *
      `,
      [
        policy_holder_name,
        policy_type,
        sum_insured,
        declared_balance,
        policy_start_date,
        policy_end_date,
        tpa_name,
        tpa_contact,
        tpa_email,
        tpa_phone,
        verification_status,
        updated_by,
        id,
      ]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Insurance policy not found",
      });
    }

    res.json({
      success: true,
      message: "Insurance policy updated successfully",
      data: result.rows[0],
    });
  } catch (err) {
    console.error("UPDATE PATIENT INSURANCE ERROR:", err);

    res.status(500).json({
      success: false,
      message: "Failed to update insurance policy",
    });
  }
};

export const deletePatientInsurance = async (req, res) => {
  const { id } = req.params;

  const result = await pool.query(
    `
    UPDATE patient_insurance_policy
    SET is_active = FALSE,
        updated_at = CURRENT_TIMESTAMP
    WHERE patient_insurance_id = $1
    RETURNING *
    `,
    [id]
  );

  if (!result.rows.length) {
    return res.status(404).json({
      success: false,
      message: "Insurance policy not found",
    });
  }

  res.json({
    success: true,
    message: "Insurance policy deactivated successfully",
  });
};

export const getPoliciesByPatient = async (req, res) => {
  const { patientId } = req.params;

  try {
    const result = await pool.query(
      `
      SELECT
        pi.*,
        c.company_name,
        c.insurance_id,
        p.plan_name,
        p.insurance_id
      FROM patient_insurance_policy pi
      JOIN insurance_company_master c
        ON c.insurance_id = pi.insurance_id
      JOIN insurance_plan_master p
        ON p.plan_id = pi.plan_id
      WHERE pi.patient_id = $1
        AND pi.is_active = TRUE
      ORDER BY pi.created_at DESC
      `,
      [patientId]
    );

    res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    console.error("FETCH PATIENT POLICIES ERROR:", err);

    res.status(500).json({
      success: false,
      message: "Failed to fetch patient insurance policies",
    });
  }
};