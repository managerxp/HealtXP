 import pool from "../../../config/database.js";

export const getInsuranceReceivableReport = async (req, res) => {
  try {

    const result = await pool.query(`
      SELECT
        ct.claim_id,
        ct.claim_reference_no,
        ct.patient_id,
        CONCAT(p.first_name,' ',p.last_name) AS patient_name,
        ct.admission_id,
        ct.claimed_amount,
        ct.approved_amount,
        ct.payment_received_amount,
        (ct.approved_amount - ct.payment_received_amount-ct.tds_amount) AS pending_amount,
        ct.payment_date,
        ct.status
      FROM claim_tracking ct
      LEFT JOIN patients p 
        ON p.patient_id = ct.patient_id
      WHERE ct.status != 'REJECTED'
      ORDER BY ct.created_at DESC
    `);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (err) {

    console.error("INSURANCE RECEIVABLE REPORT ERROR:", err);

    res.status(500).json({
      success: false,
      message: "Failed to fetch insurance receivable report"
    });

  }
};
export const getPendingClaimsReport = async (req, res) => {

  try {

    const result = await pool.query(`
      SELECT
        ct.claim_id,
        ct.claim_reference_no,
        ct.patient_id,
        CONCAT(p.first_name,' ',p.last_name) AS patient_name,
        ct.admission_id,
        ct.claimed_amount,
        ct.approved_amount,
        ct.status,
        ct.created_at
      FROM claim_tracking ct
      LEFT JOIN patients p 
        ON p.patient_id = ct.patient_id
      WHERE ct.status IN ('SUBMITTED','UNDER_REVIEW')
      ORDER BY ct.created_at DESC
    `);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (err) {

    console.error("PENDING CLAIMS REPORT ERROR:", err);

    res.status(500).json({
      success: false,
      message: "Failed to fetch pending claims report"
    });

  }

};
export const getDeductionAnalysisReport = async (req, res) => {

  try {

    const result = await pool.query(`
      SELECT
        ct.claim_id,
        ct.claim_reference_no,
        ct.patient_id,
        CONCAT(p.first_name,' ',p.last_name) AS patient_name,
        ct.admission_id,
        ct.claimed_amount,
        ct.approved_amount,
        ct.deduction_amount,
        ct.status
      FROM claim_tracking ct
      LEFT JOIN patients p 
        ON p.patient_id = ct.patient_id
      WHERE ct.deduction_amount > 0
      ORDER BY ct.deduction_amount DESC
    `);

    res.json({
      success: true,
      data: result.rows
    });

  } catch (err) {

    console.error("DEDUCTION ANALYSIS REPORT ERROR:", err);

    res.status(500).json({
      success: false,
      message: "Failed to fetch deduction analysis report"
    });

  }

};