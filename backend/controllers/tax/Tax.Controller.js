import pool from "../../config/database.js";

export const createTax = async (req, res) => {
  const {
    tax_code,
    tax_name,
    tax_percent,
    effective_from,
    effective_to,
    is_active = true,
    created_by,
    hospital_id
  } = req.body;
  //console.log("req.body in createTax:", req.body);
  //const { hospital_id } = req.body;
  //console.log("hospital_id in createTax:", hospital_id);
  if (!hospital_id) {
    return res.status(403).json({ error: "Hospital context missing" });
  }


  if (!tax_code || !tax_name || tax_percent == null || !effective_from) {
    return res.status(400).json({
      error: "tax_code, tax_name, tax_percent, effective_from are required",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // duplicate check
    const duplicateCheck = await client.query(
      `SELECT 1 FROM tax_master WHERE tax_code = $1 and hospital_id = $2;`,
      [tax_code, hospital_id]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Tax code already exists" });
    }

    const insertQuery = `
      INSERT INTO tax_master
      (
        tax_code,
        tax_name,
        tax_percent,
        is_active,
        effective_from,
        effective_to,
        created_by,
        hospital_id
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
      RETURNING *;
    `;

    const values = [
      tax_code,
      tax_name,
      tax_percent,
      is_active,
      effective_from,
      effective_to,
      created_by,
      hospital_id
    ];

    const result = await client.query(insertQuery, values);

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Tax created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};

// get all taxes
export const getAllTaxes = async (req, res) => {
  try {

    const { hospital_id } = req.query;
   // console.log("hospital_id in getAllTaxes:", hospital_id);
    const result = await pool.query(
      `
      SELECT
        tax_id,
        tax_code,
        tax_name,
        tax_percent,
        is_active,
        effective_from,
        effective_to,
        created_by,
        created_at,
        updated_by,
        updated_at
      FROM tax_master
      WHERE hospital_id = $1
      ORDER BY created_at DESC;
      `,
      [hospital_id]
    );

    return res.status(200).json({
      data: result.rows,
    });
  } catch (error) {
    return res.status(500).json({ error: error.message });
  }
};

//updateTax
export const updateTax = async (req, res) => {
  const { tax_id } = req.params;

  const {
    tax_code,
    tax_name,
    tax_percent,
    effective_from,
    effective_to,
    is_active,
    updated_by,
  } = req.body;

  const { hospital_id } = req.body;

  if (!hospital_id) {
    return res.status(403).json({ error: "Hospital context missing" });
  }

  if (!tax_id) {
    return res.status(400).json({ error: "tax_id is required" });
  }

  if (!tax_code || !tax_name || tax_percent == null || !effective_from) {
    return res.status(400).json({
      error: "tax_code, tax_name, tax_percent, effective_from are required",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // check tax exists
    const taxCheck = await client.query(
      `SELECT 1 FROM tax_master WHERE tax_id = $1 and hospital_id = $2;`,
      [tax_id, hospital_id]
    );

    if (taxCheck.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Tax not found" });
    }

    // duplicate tax_code check (excluding current tax)
    const duplicateCheck = await client.query(
      `
      SELECT 1 
      FROM tax_master 
      WHERE tax_code = $1 AND hospital_id = $2 AND tax_id <> $3
      `,
      [tax_code, hospital_id, tax_id]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Tax code already exists" });
    }

    const updateQuery = `
      UPDATE tax_master
      SET
        tax_code = $1,
        tax_name = $2,
        tax_percent = $3,
        is_active = $4,
        effective_from = $5,
        effective_to = $6,
        updated_by = $7,
        updated_at = CURRENT_TIMESTAMP
      WHERE tax_id = $8
      RETURNING *;
    `;

    const values = [
      tax_code,
      tax_name,
      tax_percent,
      is_active,
      effective_from,
      effective_to,
      updated_by,
      tax_id,
    ];

    const result = await client.query(updateQuery, values);

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Tax updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};
