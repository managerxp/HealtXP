import pool from "../../../config/database.js";

export const createInsurancePlan = async (req, res) => {
  const { insurance_id, plan_name, created_by } = req.body;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO insurance_plan_master
       (insurance_id, plan_name, created_by)
       VALUES ($1, $2, $3)
       RETURNING *`,
      [insurance_id, plan_name, created_by]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Insurance plan created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("CREATE PLAN ERROR:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Plan already exists for this insurance company",
      });
    }

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Invalid insurance company selected",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create insurance plan",
    });
  } finally {
    client.release();
  }
};

export const getAllInsurancePlans = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT p.*, c.company_name, c.insurance_id
      FROM insurance_plan_master p
      JOIN insurance_company_master c
        ON c.insurance_id = p.insurance_id
      WHERE p.is_active = TRUE
      ORDER BY c.company_name, p.plan_name
    `);

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("FETCH PLANS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch insurance plans",
    });
  }
};

export const getInsurancePlanById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM insurance_plan_master WHERE plan_id = $1`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Insurance plan not found",
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("FETCH PLAN BY ID ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch insurance plan",
    });
  }
};

export const updateInsurancePlan = async (req, res) => {
  const { id } = req.params;
  const { insurance_id, plan_name, updated_by } = req.body;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE insurance_plan_master
       SET insurance_id = $1,
           plan_name = $2,
           updated_by = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE plan_id = $4
       RETURNING *`,
      [insurance_id, plan_name, updated_by, id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Insurance plan not found",
      });
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Insurance plan updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("UPDATE PLAN ERROR:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Plan already exists for this insurance company",
      });
    }

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Invalid insurance company selected",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update insurance plan",
    });
  } finally {
    client.release();
  }
};

export const deleteInsurancePlan = async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE insurance_plan_master
       SET is_active = FALSE,
           updated_at = CURRENT_TIMESTAMP
       WHERE plan_id = $1
       RETURNING *`,
      [id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Insurance plan not found",
      });
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Insurance plan deactivated successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("DELETE PLAN ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete insurance plan",
    });
  } finally {
    client.release();
  }
};
export const getPlansByInsuranceId = async (req, res) => {
  const { insurance_id } = req.params;

  try {
    const result = await pool.query(
      `SELECT plan_id, plan_name
       FROM insurance_plan_master
       WHERE insurance_id = $1
         AND is_active = TRUE
       ORDER BY plan_name`,
      [insurance_id]
    );

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("FETCH PLANS BY INSURANCE ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch plans for insurance company",
    });
  }
};