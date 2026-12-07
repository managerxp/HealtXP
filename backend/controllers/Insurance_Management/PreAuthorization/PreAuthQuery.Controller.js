import pool from "../../../config/database.js";

export const createPreAuthQuery = async (req, res) => {
  const { preauth_id, query_text } = req.body;

  try {
    await pool.query("BEGIN");

    await pool.query(
      `INSERT INTO preauth_query (preauth_id, query_text, status)
       VALUES ($1, $2, 'OPEN')`,
      [preauth_id, query_text]
    );

    await pool.query(
      `UPDATE preauth_master
       SET status = 'QUERY'
       WHERE preauth_id = $1`,
      [preauth_id]
    );

    await pool.query("COMMIT");

    res.json({ success: true, message: "Query raised successfully" });
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("CREATE QUERY ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to raise query" });
  }
};


export const respondToQuery = async (req, res) => {
  const { queryId } = req.params;
  const { response_text } = req.body;

  try {
    await pool.query("BEGIN");

    const q = await pool.query(
      `SELECT preauth_id FROM preauth_query WHERE query_id = $1`,
      [queryId]
    );

    if (!q.rows.length) {
      await pool.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Query not found" });
    }

    await pool.query(
      `UPDATE preauth_query
       SET response_text = $1,
           status = 'CLOSED',
           responded_at = NOW()
       WHERE query_id = $2`,
      [response_text, queryId]
    );

    await pool.query(
      `UPDATE preauth_master
       SET status = 'SUBMITTED'
       WHERE preauth_id = $1`,
      [q.rows[0].preauth_id]
    );

    await pool.query("COMMIT");

    res.json({ success: true, message: "Query resolved" });
  } catch (err) {
    await pool.query("ROLLBACK");
    console.error("RESPOND QUERY ERROR:", err);
    res.status(500).json({ success: false, message: "Failed to respond" });
  }
};

export const getPreAuthQueriesbyPatient = async (req, res) => {
  const { patientId } = req.params;
    try {
      const result = await pool.query(`
        SELECT
          pq.query_id,
          pq.preauth_id,
          pq.query_text,
          pq.response_text,
          pq.created_at,
          pq.responded_at,
          pq.status,
          pm.admission_id,
          pm.insurance_id,
          pm.plan_id,
          pm.handled_by_type,
          pm.status AS preauth_status,
          pm.created_at AS preauth_created_at
        FROM preauth_query pq
        INNER JOIN preauth_master pm
          ON pm.preauth_id = pq.preauth_id
        WHERE pm.patient_id = $1
        ORDER BY pq.created_at DESC
      `, [patientId]);

      res.json({
        success: true,
        data: result.rows
      });
    } catch (err) {
      console.error("GET PREAUTH QUERIES BY PATIENT ERROR:", err);
      res.status(500).json({
        success: false,
        message: "Failed to fetch preauth queries"
      });
    }
};

export const getPatientsForPreauthQuery = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        pm.preauth_id,
        pm.admission_id,
        pm.insurance_id,
        pm.plan_id,
        pm.handled_by_type,
        pm.status AS preauth_status,
        pm.created_at,

        p.patient_id,
        p.first_name,
        p.last_name

      FROM preauth_master pm
      INNER JOIN patients p
        ON p.patient_id = pm.patient_id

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