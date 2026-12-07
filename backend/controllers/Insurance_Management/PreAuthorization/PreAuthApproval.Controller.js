import pool from "../../../config/database.js";

export const saveApproval = async (req, res) => {
  const {
    preauth_id,
    approved_amount,
    approval_reference_no,
    approval_date,
    validity_end_date,
    remarks,
  } = req.body;

  try {
    await pool.query("BEGIN");

    await pool.query(
      `INSERT INTO preauth_approval
       (preauth_id, approved_amount, approval_reference_no,
        approval_date, validity_end_date, remarks)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [
        preauth_id,
        approved_amount,
        approval_reference_no,
        approval_date,
        validity_end_date,
        remarks,
      ]
    );

    await pool.query(
      `UPDATE preauth_master
       SET status = 'APPROVED'
       WHERE preauth_id = $1`,
      [preauth_id]
    );

    await pool.query("COMMIT");

    res.json({ success: true, message: "Approval saved" });
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("APPROVAL ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to save approval" });
  }
};
export const getPatientsForPreauthApproval = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
       pm.*,


        p.patient_id,
        p.first_name,
        p.last_name,
        icm.company_name,
        ipm.plan_name

      FROM preauth_master pm
      INNER JOIN patients p
        ON p.patient_id = pm.patient_id
        INNER JOIN insurance_company_master icm
        ON icm.insurance_id = pm.insurance_id
        INNER JOIN insurance_plan_master ipm
        ON ipm.plan_id = pm.plan_id

      ORDER BY pm.created_at DESC
    `);

    res.json({
      success: true,
      data: result.rows
    });
  } catch (err) {
    console.error("GET PATIENTS FOR PREAUTH QUERY ERROR:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch preauth patients"
    });
  }
};

export const getPendingApprovalsByPatient = async (req, res) => {
  const { patientId } = req.params;
    try {
        const result = await pool.query(`
            SELECT
                pm.*,
                p.patient_id,
                p.first_name,
                p.last_name,
                icm.company_name,
                ipm.plan_name
            FROM preauth_master pm
            INNER JOIN patients p ON p.patient_id = pm.patient_id
            INNER JOIN insurance_company_master icm ON icm.insurance_id = pm.insurance_id
            INNER JOIN insurance_plan_master ipm ON ipm.plan_id = pm.plan_id
            WHERE pm.patient_id = $1 AND pm.status != 'APPROVED'
            ORDER BY pm.created_at DESC
        `, [patientId]);
        res.json({
            success: true,
            data: result.rows
        });
    } catch (err) {
        console.error("GET PREAUTH QUERIES BY PATIENT ERROR:", err);
        res.status(500).json({
            success: false,
            message: "Failed to fetch preauth queries by patient"
        });
    }
};

export const getApprovedPreAuthsByPatient = async (req, res) => {
  const { patientId } = req.params;
    try {
        const result = await pool.query(`
            SELECT
                pm.*,
                p.patient_id,
                p.first_name,
                p.last_name,
                icm.company_name,
                ipm.plan_name,
                pa.approval_id,
                pa.approved_amount,
                pa.approval_reference_no,
                pa.approval_date,
                pa.validity_end_date,
                pa.remarks
            FROM preauth_master pm
            INNER JOIN patients p ON p.patient_id = pm.patient_id
            INNER JOIN insurance_company_master icm ON icm.insurance_id = pm.insurance_id
            INNER JOIN insurance_plan_master ipm ON ipm.plan_id = pm.plan_id
            INNER JOIN preauth_approval pa ON pa.preauth_id = pm.preauth_id
            WHERE pm.patient_id = $1 AND pm.status = 'APPROVED'
            ORDER BY pm.created_at DESC
        `, [patientId]);
        res.json({
            success: true,
            data: result.rows
        });
    } catch (err) {
        console.error("GET PREAUTH QUERIES BY PATIENT ERROR:", err);
        res.status(500).json({
            success: false,
            message: "Failed to fetch preauth queries by patient"
        });
    }
};