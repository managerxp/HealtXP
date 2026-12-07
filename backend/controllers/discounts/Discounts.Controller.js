import pool from "../../config/database.js";

export const createDiscount = async (req, res) => {
  const {
    discount_code,
    discount_name,
    discount_type,
    discount_value,
    valid_from,
    valid_to,
    is_active = true,
    created_by,
    hospital_id,
  } = req.body;


  if (!hospital_id) {
    return res.status(403).json({ error: "Hospital context missing" });
  }

  if (
    !discount_code ||
    !discount_name ||
    !discount_type ||
    discount_value == null ||
    !valid_from
  ) {
    return res.status(400).json({
      error:
        "discount_code, discount_name, discount_type, discount_value, valid_from are required",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // duplicate check
    const duplicateCheck = await client.query(
      `SELECT 1 FROM discount_master WHERE discount_code = $1 AND hospital_id = $2;`,
      [discount_code, hospital_id]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Discount code already exists" });
    }

    const insertQuery = `
      INSERT INTO discount_master
      (
        discount_code,
        discount_name,
        discount_type,
        discount_value,
        valid_from,
        valid_to,
        is_active,
        created_by,
        hospital_id
      )
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
      RETURNING *;
    `;

    const values = [
      discount_code,
      discount_name,
      discount_type,
      discount_value,
      valid_from,
      valid_to,
      is_active,
      created_by,
      hospital_id,
    ];

    const result = await client.query(insertQuery, values);

    await client.query("COMMIT");

    return res.status(201).json({
      message: "Discount created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};

//get all discounts
export const getAllDiscounts = async (req, res) => {
  try {
    const { hospital_id } = req.query;

    if (!hospital_id) {
      return res.status(403).json({ error: "Hospital context missing" });
    }

    const result = await pool.query(
      `
      SELECT
        discount_id,
        discount_code,
        discount_name,
        discount_type,
        discount_value,
        valid_from,
        valid_to,
        is_active,
        created_by,
        created_at,
        updated_by,
        updated_at
      FROM discount_master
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

//update discount
export const updateDiscount = async (req, res) => {
  const { discount_id } = req.params;

  const {
    discount_code,
    discount_name,
    discount_type,
    discount_value,
    valid_from,
    valid_to,
    is_active,
    updated_by,
    hospital_id,
  } = req.body;

  if (!hospital_id) {
    return res.status(403).json({ error: "Hospital context missing" });
  }

  if (!discount_id) {
    return res.status(400).json({ error: "discount_id is required" });
  }

  if (
    !discount_code ||
    !discount_name ||
    !discount_type ||
    discount_value == null ||
    !valid_from
  ) {
    return res.status(400).json({
      error:
        "discount_code, discount_name, discount_type, discount_value, valid_from are required",
    });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    // check discount exists
    const discountCheck = await client.query(
      `SELECT 1 FROM discount_master WHERE discount_id = $1 AND hospital_id = $2;`,
      [discount_id, hospital_id]
    );

    if (discountCheck.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Discount not found" });
    }

    // duplicate discount_code check (excluding current)
    const duplicateCheck = await client.query(
      `
      SELECT 1
      FROM discount_master
      WHERE discount_code = $1 AND hospital_id = $2 AND discount_id <> $3
      `,
      [discount_code, hospital_id, discount_id]
    );

    if (duplicateCheck.rowCount > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "Discount code already exists" });
    }

    const updateQuery = `
      UPDATE discount_master
      SET
        discount_code = $1,
        discount_name = $2,
        discount_type = $3,
        discount_value = $4,
        valid_from = $5,
        valid_to = $6,
        is_active = $7,
        updated_by = $8,
        updated_at = CURRENT_TIMESTAMP
      WHERE discount_id = $9 and hospital_id = $10
      RETURNING *;
    `;

    const values = [
      discount_code,
      discount_name,
      discount_type,
      discount_value,
      valid_from,
      valid_to,
      is_active,
      updated_by,
      discount_id,
      hospital_id,
    ];

    const result = await client.query(updateQuery, values);

    await client.query("COMMIT");

    return res.status(200).json({
      message: "Discount updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    return res.status(500).json({ error: error.message });
  } finally {
    client.release();
  }
};
