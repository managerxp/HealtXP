import pool from "../../../config/database.js";

// get status change log for a pre-auth
export const getStatusLog = async (req, res) => {
  const result = await pool.query(
    `SELECT *
     FROM preauth_status_log
     WHERE preauth_id=$1
     ORDER BY changed_at ASC`,
    [req.params.preauthId]
  );

  res.json({ success: true, data: result.rows });
};