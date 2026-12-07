import pool from '../../../config/database.js';

// create pre-auth draft
export const createPreAuthDraft = async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      patient_id,
      admission_id,
      insurance_id,
      plan_id,
      handled_by_type,
      handler_name,
      diagnosis,
      proposed_treatment,
      estimated_amount,
      created_by
    } = req.body;

    await client.query('BEGIN');

    const result = await client.query(`
      INSERT INTO preauth_master (
        patient_id,
        admission_id,
        insurance_id,
        plan_id,
        handled_by_type,
        handler_name,
        diagnosis,
        proposed_treatment,
        estimated_amount,
        status,
        created_by,
        updated_by
      )
      VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,
        'DRAFT',$10,$10
      )
      RETURNING *
    `, [
      patient_id,
      admission_id,
      insurance_id,
      plan_id,
      handled_by_type,
      handler_name,
      diagnosis,
      proposed_treatment,
      estimated_amount,
      created_by
    ]);

    await client.query(`
      INSERT INTO preauth_status_log
      (preauth_id, new_status, changed_by)
      VALUES ($1,'DRAFT',$2)
    `, [result.rows[0].preauth_id, created_by]);

    await client.query('COMMIT');

    res.status(201).json({
      success: true,
      data: result.rows[0]
    });

  } catch (err) {
    await client.query('ROLLBACK');
    console.error(err);
    res.status(500).json({
      success: false,
      message: 'Failed to create pre-auth draft'
    });
  } finally {
    client.release();
  }
};


// get pre-auth by ID
export const getPreAuthById = async (req, res) => {
  const { id } = req.params;

  const result = await pool.query(
    `SELECT * FROM preauth_master WHERE preauth_id=$1`,
    [id]
  );

  if (!result.rows.length) {
    return res.status(404).json({
      success: false,
      message: 'Pre-auth not found'
    });
  }

  res.json({ success: true, data: result.rows[0] });
};

// update pre-auth draft (only if status is DRAFT)
export const updatePreAuthDraft = async (req, res) => {
  const { id } = req.params;
  const {
    diagnosis,
    proposed_treatment,
    estimated_amount,
    handled_by_type,
    handler_name
  } = req.body;

  const result = await pool.query(`
    UPDATE preauth_master
    SET diagnosis=$1,
        proposed_treatment=$2,
        estimated_amount=$3,
        handled_by_type=$4,
        handler_name=$5,
        updated_at=NOW()
    WHERE preauth_id=$6 AND status='DRAFT'
    RETURNING *
  `, [
    diagnosis,
    proposed_treatment,
    estimated_amount,
    handled_by_type,
    handler_name,
    id
  ]);

  if (!result.rows.length) {
    return res.status(400).json({
      success: false,
      message: 'Only DRAFT pre-auth can be edited'
    });
  }

  res.json({ success: true, data: result.rows[0] });
};

export const getEditPreAuthByPatient = async (req, res) => {
  const { patientId } = req.params;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // fetch the most recent DRAFT pre-auth for the patient
    const preauthResult = await client.query(
      `
      SELECT *
      FROM preauth_master
      WHERE patient_id = $1
        AND status = 'DRAFT'
      ORDER BY created_at DESC
      LIMIT 1
      `,
      [patientId]
    );

    if (preauthResult.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(200).json({
        success: true,
        data: null,
        message: "No draft pre-authorization found for this patient",
      });
    }

    const preauth = preauthResult.rows[0];
    const preauthId = preauth.preauth_id;

    // fetch associated documents
    const documentsResult = await client.query(
      `
      SELECT document_id,
             document_type,
             document_path,
             uploaded_at
      FROM preauth_documents
      WHERE preauth_id = $1
      ORDER BY uploaded_at DESC
      `,
      [preauthId]
    );

    // fetch status change history
    const statusResult = await client.query(
      `
      SELECT log_id,
             old_status,
             new_status,
             remarks,
             changed_by,
             changed_at
      FROM preauth_status_log
      WHERE preauth_id = $1
      ORDER BY changed_at DESC
      `,
      [preauthId]
    );

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      data: {
        preauth,
        documents: documentsResult.rows,
        statusHistory: statusResult.rows,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("EDIT PREAUTH FETCH ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to load pre-authorization edit data",
    });
  } finally {
    client.release();
  }
};


export const getAllDraftPreAuths = async (req, res) => {
  try {
    console.log("Fetching all DRAFT pre-authorizations for dashboard...");
    const result = await pool.query(`
      SELECT 
       pm.*,

        p.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,

        ic.company_name AS insurance_name,
        ip.plan_name

      FROM preauth_master pm
      JOIN patients p ON p.patient_id = pm.patient_id
      JOIN insurance_company_master ic ON ic.insurance_id = pm.insurance_id
      JOIN insurance_plan_master ip ON ip.plan_id = pm.plan_id

      ORDER BY pm.created_at DESC
    `);

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("DRAFT DASHBOARD ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch draft pre-authorizations",
    });
  }
};


export const submitPreAuth = async (req, res) => {
  const { preauthId } = req.params;
  const { user_id } = req.body;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // Check current status
    const check = await client.query(
      `SELECT status
       FROM preauth_master
       WHERE preauth_id = $1`,
      [preauthId]
    );

    if (check.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Pre-authorization not found",
      });
    }

    if (check.rows[0].status !== "DRAFT") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Only DRAFT pre-authorizations can be submitted",
      });
    }

    // Update status
    await client.query(
      `UPDATE preauth_master
       SET status = 'SUBMITTED',
           updated_by = $1,
           updated_at = NOW()
       WHERE preauth_id = $2`,
      [user_id, preauthId]
    );

    // Insert status log
    await client.query(
      `INSERT INTO preauth_status_log
       (preauth_id, old_status, new_status, changed_by)
       VALUES ($1, 'DRAFT', 'SUBMITTED', $2)`,
      [preauthId, user_id]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: "Pre-authorization submitted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("SUBMIT PREAUTH ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to submit pre-authorization",
    });
  } finally {
    client.release();
  }
};