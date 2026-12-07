import pool from "../../../config/database.js";

export const createPolicyRule = async (req, res) => {
  const { plan_id, co_pay_percent, room_rent_limit, icu_limit, created_by } =
    req.body;

  const coPay =
    co_pay_percent === "" || co_pay_percent === undefined
      ? null
      : co_pay_percent;

  const roomRent =
    room_rent_limit === "" || room_rent_limit === undefined
      ? null
      : room_rent_limit;

  const icuLimit =
    icu_limit === "" || icu_limit === undefined
      ? null
      : icu_limit;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO insurance_plan_policy_rules
       (plan_id, co_pay_percent, room_rent_limit, icu_limit, created_by)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [plan_id, coPay, roomRent, icuLimit, created_by]
    );

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Policy rule created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("CREATE POLICY RULE ERROR:", error);

    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "Policy rules already exist for this plan",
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
      message: "Failed to create policy rule",
    });
  } finally {
    client.release();
  }
};

export const getAllPolicyRules = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT r.*, p.plan_name, c.company_name,c.insurance_id
      FROM insurance_plan_policy_rules r
      JOIN insurance_plan_master p ON p.plan_id = r.plan_id
      JOIN insurance_company_master c ON c.insurance_id = p.insurance_id
      ORDER BY c.company_name, p.plan_name
    `);

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("FETCH POLICY RULES ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch policy rules",
    });
  }
};

export const getPolicyRuleById = async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT * FROM insurance_plan_policy_rules WHERE rule_id = $1`,
      [id]
    );

    if (!result.rows.length) {
      return res.status(404).json({
        success: false,
        message: "Policy rule not found",
      });
    }

    res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("FETCH POLICY RULE BY ID ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch policy rule",
    });
  }
};

export const updatePolicyRule = async (req, res) => {
  const { id } = req.params;
  const { co_pay_percent, room_rent_limit, icu_limit, updated_by } = req.body;

  const coPay =
    co_pay_percent === "" || co_pay_percent === undefined
      ? null
      : co_pay_percent;

  const roomRent =
    room_rent_limit === "" || room_rent_limit === undefined
      ? null
      : room_rent_limit;

  const icuLimit =
    icu_limit === "" || icu_limit === undefined
      ? null
      : icu_limit;

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `UPDATE insurance_plan_policy_rules
       SET co_pay_percent = $1,
           room_rent_limit = $2,
           icu_limit = $3,
           updated_by = $4,
           updated_at = CURRENT_TIMESTAMP
       WHERE rule_id = $5
       RETURNING *`,
      [coPay, roomRent, icuLimit, updated_by, id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Policy rule not found",
      });
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Policy rule updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("UPDATE POLICY RULE ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update policy rule",
    });
  } finally {
    client.release();
  }
};

export const deletePolicyRule = async (req, res) => {
  const { id } = req.params;
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `DELETE FROM insurance_plan_policy_rules
       WHERE rule_id = $1
       RETURNING *`,
      [id]
    );

    if (!result.rows.length) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Policy rule not found",
      });
    }

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Policy rule deleted successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("DELETE POLICY RULE ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete policy rule",
    });
  } finally {
    client.release();
  }
};