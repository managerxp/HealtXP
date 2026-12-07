import pool from "../../../config/database.js";

// Create claim
export const createClaim = async (req, res) => {
  try {
    const {
      patient_id,
      admission_id,
      preauth_id,
      insurance_id,
      tpa_name,
      claim_reference_no,
      total_bill_amount,
      claimed_amount,
      approved_amount,
      deduction_amount,
      payment_received_amount,
      payment_reference_no,
      payment_date,
      tds_amount,
      status,
      remarks,
      created_by
    } = req.body;

    // Validation: approved_amount cannot exceed claimed_amount
    if (parseFloat(approved_amount) > parseFloat(claimed_amount)) {
      return res.status(400).json({ 
        success: false, 
        message: "Approved amount cannot exceed claimed amount" 
      });
    }

    const result = await pool.query(
      `INSERT INTO claim_tracking (
        patient_id, admission_id, preauth_id, insurance_id,
        tpa_name, claim_reference_no, total_bill_amount, 
        claimed_amount, approved_amount, deduction_amount,
        payment_received_amount, payment_reference_no, payment_date,
        tds_amount, status, remarks, created_by
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
      RETURNING *`,
      [
        patient_id, 
        admission_id, 
        preauth_id || null, 
        insurance_id,
        tpa_name, 
        claim_reference_no, 
        total_bill_amount || 0, 
        claimed_amount || 0,
        approved_amount || 0, 
        deduction_amount || 0,
        payment_received_amount || 0,
        payment_reference_no || null,
        payment_date || null,
        tds_amount || 0,
        status || 'SUBMITTED',
        remarks, 
        created_by
      ]
    );

    res.status(201).json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("CREATE CLAIM ERROR:", err);
    res.status(500).json({ success: false, message: "Claim creation failed" });
  }
};

// Update claim
export const updateClaim = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      patient_id,
      admission_id,
      preauth_id,
      insurance_id,
      tpa_name,
      claim_reference_no,
      total_bill_amount,
      claimed_amount,
      approved_amount,
      deduction_amount,
      payment_received_amount,
      payment_reference_no,
      payment_date,
      tds_amount,
      status,
      remarks,
      updated_by
    } = req.body;

    // Validation: approved_amount cannot exceed claimed_amount
    if (parseFloat(approved_amount) > parseFloat(claimed_amount)) {
      return res.status(400).json({ 
        success: false, 
        message: "Approved amount cannot exceed claimed amount" 
      });
    }

    const result = await pool.query(
      `UPDATE claim_tracking
       SET patient_id = $1,
           admission_id = $2,
           preauth_id = $3,
           insurance_id = $4,
           tpa_name = $5,
           claim_reference_no = $6,
           total_bill_amount = $7,
           claimed_amount = $8,
           approved_amount = $9,
           deduction_amount = $10,
           payment_received_amount = $11,
           payment_reference_no = $12,
           payment_date = $13,
           tds_amount = $14,
           status = $15,
           remarks = $16,
           updated_by = $17,
           updated_at = NOW()
       WHERE claim_id = $18
       RETURNING *`,
      [
        patient_id, 
        admission_id, 
        preauth_id || null, 
        insurance_id,
        tpa_name, 
        claim_reference_no, 
        total_bill_amount || 0, 
        claimed_amount || 0,
        approved_amount || 0, 
        deduction_amount || 0,
        payment_received_amount || 0,
        payment_reference_no || null,
        payment_date || null,
        tds_amount || 0,
        status,
        remarks,
        updated_by,
        id
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Claim not found" });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("UPDATE CLAIM ERROR:", err);
    res.status(500).json({ success: false, message: "Claim update failed" });
  }
};

// Get all claims
export const getAllClaims = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT 
        ct.claim_id,
        ct.patient_id,
        ct.admission_id,
        ct.preauth_id,
        ct.insurance_id,
        ct.tpa_name,
        ct.claim_reference_no,
        ct.total_bill_amount,
        ct.claimed_amount,
        ct.approved_amount,
        ct.deduction_amount,
        ct.payment_received_amount,
        ct.payment_reference_no,
        ct.payment_date,
        ct.tds_amount,
        ct.status,
        ct.remarks,
        ct.created_at,
        ct.updated_at,
        ct.created_by,
        ct.updated_by,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        ic.company_name as insurance_company
       FROM claim_tracking ct
       LEFT JOIN patients p ON ct.patient_id = p.patient_id
       LEFT JOIN insurance_company_master ic ON ct.insurance_id = ic.insurance_id
       ORDER BY ct.created_at DESC`
    );

    res.json({ success: true, data: result.rows });
  } catch (err) {
    console.error("GET ALL CLAIMS ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to fetch claims" });
  }
};

// Get claim by ID
export const getClaimById = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `SELECT 
        ct.claim_id,
        ct.patient_id,
        ct.admission_id,
        ct.preauth_id,
        ct.insurance_id,
        ct.tpa_name,
        ct.claim_reference_no,
        ct.total_bill_amount,
        ct.claimed_amount,
        ct.approved_amount,
        ct.deduction_amount,
        ct.payment_received_amount,
        ct.payment_reference_no,
        ct.payment_date,
        ct.tds_amount,
        ct.status,
        ct.remarks,
        ct.created_at,
        ct.updated_at,
        ct.created_by,
        ct.updated_by,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        ic.company_name as insurance_company
       FROM claim_tracking ct
       LEFT JOIN patients p ON ct.patient_id = p.patient_id
       LEFT JOIN insurance_company_master ic ON ct.insurance_id = ic.insurance_id
       WHERE ct.claim_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Claim not found" });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("GET CLAIM BY ID ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to fetch claim" });
  }
};

// Delete claim
export const deleteClaim = async (req, res) => {
  try {
    const { id } = req.params;

    const result = await pool.query(
      `DELETE FROM claim_tracking WHERE claim_id = $1 RETURNING *`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Claim not found" });
    }

    res.json({ success: true, message: "Claim deleted successfully" });
  } catch (err) {
    console.error("DELETE CLAIM ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to delete claim" });
  }
};

// Get patients with approved pre-auths for claims dropdown
export const getPatientsforClaims = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT DISTINCT
        p.patient_id,
        p.first_name,
        p.last_name
      FROM patients p
      INNER JOIN preauth_master pm ON p.patient_id = pm.patient_id
      WHERE pm.status = 'APPROVED'
      ORDER BY p.first_name ASC
    `);

    res.json({
      success: true,
      data: result.rows
    });
  } catch (err) {
    console.error("GET PATIENTS FOR CLAIMS ERROR:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch patients for claims"
    });
  }
};

// Get approved pre-auths by patient
export const getPreAuthsByPatient = async (req, res) => {
  const { patientId } = req.params;
  try {
    const result = await pool.query(`
      SELECT
        pm.preauth_id,
        pm.diagnosis,
        pm.proposed_treatment,
        pm.estimated_amount,
        ic.company_name,
        ic.insurance_id,
        ip.plan_name
      FROM preauth_master pm
      INNER JOIN insurance_company_master ic ON ic.insurance_id = pm.insurance_id
      INNER JOIN insurance_plan_master ip ON ip.plan_id = pm.plan_id
      WHERE pm.patient_id = $1 AND pm.status = 'APPROVED'
      ORDER BY pm.created_at DESC
    `, [patientId]);

    res.json({
      success: true,
      data: result.rows
    });
  } catch (err) {
    console.error("GET PREAUTH BY PATIENT ERROR:", err);
    res.status(500).json({
      success: false,
      message: "Failed to fetch preauths by patient"
    });
  }
};

// Update claim status
export const updateClaimStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, updated_by } = req.body;

    const result = await pool.query(
      `UPDATE claim_tracking
       SET status = $1,
           updated_by = $2,
           updated_at = NOW()
       WHERE claim_id = $3
       RETURNING *`,
      [status, updated_by, id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Claim not found" });
    }

    res.json({ success: true, data: result.rows[0] });
  } catch (err) {
    console.error("UPDATE CLAIM STATUS ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to update claim status" });
  }
};