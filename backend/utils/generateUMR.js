import pool from "../config/database.js";


export async function generateUMR() {
  const year = new Date().getFullYear().toString().slice(-2); // 26

  const lastResult = await pool.query(
    `
    SELECT umr_no
    FROM patients
    WHERE umr_no LIKE $1
    ORDER BY umr_no DESC
    LIMIT 1
    `,
    [`${year}%`]
  );

  let sequence = 1;

  if (lastResult.rows.length) {
    sequence = parseInt(lastResult.rows[0].umr_no.slice(2), 10) + 1;
  }

  return year + String(sequence).padStart(6, "0");
}