import pool from "../../config/database.js";

// GET ALL SCHEME PERCENTAGE DISCOUNTS
export const getAllSchemePercentageDiscounts = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT spd.*, 
              sm.scheme_name,
              sm.schemme_code,
              e.first_name || ' ' || e.last_name AS created_by_name
       FROM scheme_percentage_discount spd
       LEFT JOIN scheme_master sm ON spd.scheme_id = sm.scheme_id
       LEFT JOIN employees e ON spd.created_by = e.employee_id
       ORDER BY spd.percentage_discount_id DESC`
    );

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET SCHEME PERCENTAGE DISCOUNTS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch scheme percentage discounts",
    });
  }
};

// CREATE SCHEME PERCENTAGE DISCOUNT
export const createSchemePercentageDiscount = async (req, res) => {
  const client = await pool.connect();

  try {
    const { scheme_id, discount_percentage, created_by } = req.body;

    if (!scheme_id || discount_percentage === undefined || discount_percentage === null) {
      return res.status(400).json({
        success: false,
        message: "Scheme ID and discount percentage are required",
      });
    }

    // Validate discount percentage range
    if (discount_percentage < 0 || discount_percentage > 100) {
      return res.status(400).json({
        success: false,
        message: "Discount percentage must be between 0 and 100",
      });
    }

    await client.query("BEGIN");

    // Check if scheme exists
    const schemeCheck = await client.query(
      `SELECT 1 FROM scheme_master WHERE scheme_id = $1`,
      [scheme_id]
    );

    if (schemeCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Scheme not found",
      });
    }

    const insertQuery = `
      INSERT INTO scheme_percentage_discount 
      (scheme_id, discount_percentage, created_by)
      VALUES ($1, $2, $3)
      RETURNING *;
    `;

    const result = await client.query(insertQuery, [
      scheme_id,
      discount_percentage,
      created_by || null,
    ]);

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Scheme percentage discount created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("CREATE SCHEME PERCENTAGE DISCOUNT ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to create scheme percentage discount",
    });
  } finally {
    client.release();
  }
};

// UPDATE SCHEME PERCENTAGE DISCOUNT
export const updateSchemePercentageDiscount = async (req, res) => {
  const client = await pool.connect();

  try {
    const { percentage_discount_id } = req.params;
    const { scheme_id, discount_percentage } = req.body;

    if (!percentage_discount_id) {
      return res.status(400).json({
        success: false,
        message: "Percentage discount ID is required",
      });
    }

    if (!scheme_id || discount_percentage === undefined || discount_percentage === null) {
      return res.status(400).json({
        success: false,
        message: "Scheme ID and discount percentage are required",
      });
    }

    // Validate discount percentage range
    if (discount_percentage < 0 || discount_percentage > 100) {
      return res.status(400).json({
        success: false,
        message: "Discount percentage must be between 0 and 100",
      });
    }

    await client.query("BEGIN");

    // Check if record exists
    const recordCheck = await client.query(
      `SELECT 1 FROM scheme_percentage_discount WHERE percentage_discount_id = $1`,
      [percentage_discount_id]
    );

    if (recordCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Scheme percentage discount not found",
      });
    }

    // Check if scheme exists
    const schemeCheck = await client.query(
      `SELECT 1 FROM scheme_master WHERE scheme_id = $1`,
      [scheme_id]
    );

    if (schemeCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Scheme not found",
      });
    }

    const updateQuery = `
      UPDATE scheme_percentage_discount 
      SET scheme_id = $1, 
          discount_percentage = $2
      WHERE percentage_discount_id = $3
      RETURNING *;
    `;

    const result = await client.query(updateQuery, [
      scheme_id,
      discount_percentage,
      percentage_discount_id,
    ]);

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Scheme percentage discount updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("UPDATE SCHEME PERCENTAGE DISCOUNT ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update scheme percentage discount",
    });
  } finally {
    client.release();
  }
};

// DELETE SCHEME PERCENTAGE DISCOUNT
export const deleteSchemePercentageDiscount = async (req, res) => {
  const client = await pool.connect();

  try {
    const { percentage_discount_id } = req.params;

    if (!percentage_discount_id) {
      return res.status(400).json({
        success: false,
        message: "Percentage discount ID is required",
      });
    }

    await client.query("BEGIN");

    // Check if record exists
    const recordCheck = await client.query(
      `SELECT 1 FROM scheme_percentage_discount WHERE percentage_discount_id = $1`,
      [percentage_discount_id]
    );

    if (recordCheck.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Scheme percentage discount not found",
      });
    }

    const deleteQuery = `
      DELETE FROM scheme_percentage_discount 
      WHERE percentage_discount_id = $1
      RETURNING *;
    `;

    const result = await client.query(deleteQuery, [percentage_discount_id]);

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Scheme percentage discount deleted successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("DELETE SCHEME PERCENTAGE DISCOUNT ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete scheme percentage discount",
    });
  } finally {
    client.release();
  }
};
