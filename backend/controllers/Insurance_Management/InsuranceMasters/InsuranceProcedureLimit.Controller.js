import pool from "../../../config/database.js";

export const createProcedureLimit = async (req, res) => {
  const { plan_id, procedure_name, max_limit, created_by } = req.body;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO insurance_plan_procedure_limits
       (plan_id, procedure_name, max_limit, created_by)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [plan_id, procedure_name, max_limit, created_by]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Procedure limit created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("CREATE PROCEDURE LIMIT ERROR:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Procedure limit already exists for this plan",
      });
    }

    if (error.code === "23503") {
      return res.status(400).json({
        success: false,
        message: "Invalid plan selected",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to create procedure limit",
    });
  } finally {
    client.release();
  }
};

export const getAllProcedureLimits = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT pl.*, p.plan_name, c.company_name, c.insurance_id
      FROM insurance_plan_procedure_limits pl
      JOIN insurance_plan_master p ON p.plan_id = pl.plan_id
      JOIN insurance_company_master c ON c.insurance_id = p.insurance_id
      ORDER BY c.company_name, p.plan_name, pl.procedure_name
    `);

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("FETCH PROCEDURE LIMITS ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch procedure limits",
    });
  }
};

export const getProcedureLimitById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM insurance_plan_procedure_limits WHERE sublimit_id = $1`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Procedure limit not found",
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("FETCH PROCEDURE LIMIT ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch procedure limit",
    });
  }
};

export const updateProcedureLimit = async (req, res) => {
  const { id } = req.params;
  const { procedure_name, max_limit, updated_by } = req.body;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE insurance_plan_procedure_limits
       SET procedure_name = $1,
           max_limit = $2,
           updated_by = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE sublimit_id = $4
       RETURNING *`,
      [procedure_name, max_limit, updated_by, id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Procedure limit not found",
      });
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Procedure limit updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("UPDATE PROCEDURE LIMIT ERROR:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Procedure limit already exists for this plan",
      });
    }

    res.status(500).json({
      success: false,
      message: "Failed to update procedure limit",
    });
  } finally {
    client.release();
  }
};

export const deleteProcedureLimit = async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `DELETE FROM insurance_plan_procedure_limits
       WHERE sublimit_id = $1
       RETURNING *`,
      [id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Procedure limit not found",
      });
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Procedure limit deleted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("DELETE PROCEDURE LIMIT ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete procedure limit",
    });
  } finally {
    client.release();
  }
};