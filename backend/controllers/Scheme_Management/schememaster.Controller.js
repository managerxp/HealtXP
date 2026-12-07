import pool from "../../config/database.js";

// GET ALL SCHEMES
export const getAllSchemes = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.*, 
              e1.first_name AS created_by_name,
              e2.first_name AS updated_by_name
       FROM scheme_master s
       LEFT JOIN employees e1 ON s.created_by = e1.employee_id
       LEFT JOIN employees e2 ON s.updated_by = e2.employee_id
       ORDER BY s.scheme_id DESC`
    );

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET SCHEMES ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch schemes",
    });
  }
};

// CREATE SCHEME
export const createScheme = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      scheme_name,
      schemme_code,
      scheme_type,
      description,
      is_medicine_included,
      is_active,
      created_by,
    } = req.body;

    if (!scheme_name || !schemme_code || !scheme_type) {
      return res.status(400).json({
        success: false,
        message: "Scheme name, code and type are required",
      });
    }

    await client.query("BEGIN");

    // Check duplicate code
    const codeCheck = await client.query(
      `SELECT 1 FROM scheme_master WHERE schemme_code = $1`,
      [schemme_code]
    );

    if (codeCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Scheme code already exists",
      });
    }

    const insertQuery = `
      INSERT INTO scheme_master 
      (scheme_name, schemme_code, scheme_type, description,
       is_medicine_included, is_active, created_by, updated_by)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$7)
      RETURNING *;
    `;

    const result = await client.query(insertQuery, [
      scheme_name,
      schemme_code,
      scheme_type,
      description || null,
      is_medicine_included ?? false,
      is_active ?? true,
      created_by,
    ]);

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Scheme created successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("CREATE SCHEME ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to create scheme",
    });
  } finally {
    client.release();
  }
};

// UPDATE SCHEME
export const updateScheme = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;
    const {
      scheme_name,
      schemme_code,
      scheme_type,
      description,
      is_medicine_included,
      is_active,
      updated_by,
    } = req.body;

    await client.query("BEGIN");

    const exists = await client.query(
      `SELECT 1 FROM scheme_master WHERE scheme_id = $1`,
      [id]
    );

    if (exists.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Scheme not found",
      });
    }

    // Prevent duplicate code (except current)
    const dupCheck = await client.query(
      `SELECT 1 FROM scheme_master WHERE schemme_code=$1 AND scheme_id<>$2`,
      [schemme_code, id]
    );

    if (dupCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Scheme code already exists",
      });
    }

    const updateQuery = `
      UPDATE scheme_master SET
        scheme_name=$1,
        schemme_code=$2,
        scheme_type=$3,
        description=$4,
        is_medicine_included=$5,
        is_active=$6,
        updated_by=$7,
        updated_at=CURRENT_TIMESTAMP
      WHERE scheme_id=$8
      RETURNING *;
    `;

    const result = await client.query(updateQuery, [
      scheme_name,
      schemme_code,
      scheme_type,
      description || null,
      is_medicine_included ?? false,
      is_active ?? true,
      updated_by,
      id,
    ]);

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Scheme updated successfully",
      data: result.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("UPDATE SCHEME ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to update scheme",
    });
  } finally {
    client.release();
  }
};

// DELETE SCHEME (SOFT DELETE)
export const deleteScheme = async (req, res) => {
  const client = await pool.connect();

  try {
    const { id } = req.params;

    await client.query("BEGIN");

    const exists = await client.query(
      `SELECT 1 FROM scheme_master WHERE scheme_id = $1`,
      [id]
    );

    if (exists.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Scheme not found",
      });
    }

    await client.query(
      `UPDATE scheme_master 
       SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP
       WHERE scheme_id = $1`,
      [id]
    );

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Scheme deactivated successfully",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("DELETE SCHEME ERROR:", error);

    res.status(500).json({
      success: false,
      message: "Failed to delete scheme",
    });
  } finally {
    client.release();
  }
};

// TOGGLE SCHEME STATUS
export const toggleSchemeStatus = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { updated_by } = req.body;

    await client.query("BEGIN");

    const result = await client.query(
      `SELECT is_active FROM scheme_master WHERE scheme_id = $1`,
      [id]
    );

    if (result.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Scheme not found" });
    }

    const newStatus = !result.rows[0].is_active;

    await client.query(
      `UPDATE scheme_master
       SET is_active = $1,
           updated_by = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE scheme_id = $3`,
      [newStatus, updated_by, id]
    );

    await client.query("COMMIT");

    res.json({
      success: true,
      message: `Scheme ${newStatus ? "activated" : "deactivated"} successfully`,
      is_active: newStatus,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error(error);
    res.status(500).json({ success: false, message: "Failed to update status" });
  } finally {
    client.release();
  }
};

//GET Scheme types Tariff
export const getSchemeTypesTariff = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.*
       FROM scheme_master s
       LEFT JOIN employees e1 ON s.created_by = e1.employee_id
       LEFT JOIN employees e2 ON s.updated_by = e2.employee_id
       WHERE s.scheme_type = 'Tariff' AND s.is_active = true
       ORDER BY s.scheme_id DESC`
    );

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET TARIFF SCHEMES ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch tariff schemes",
    });
  }
};

//GET Scheme types percentage
export const getSchemeTypesPercentage = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.*
       FROM scheme_master s
       LEFT JOIN employees e1 ON s.created_by = e1.employee_id
       LEFT JOIN employees e2 ON s.updated_by = e2.employee_id
       WHERE s.scheme_type = 'Percentage' AND s.is_active = true
       ORDER BY s.scheme_id DESC`
    );

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET PERCENTAGE SCHEMES ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch percentage schemes",
    });
  }
};

//GET Scheme types category
export const getSchemeTypesCategory = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT s.*
       FROM scheme_master s
       LEFT JOIN employees e1 ON s.created_by = e1.employee_id
       LEFT JOIN employees e2 ON s.updated_by = e2.employee_id
       WHERE s.scheme_type = 'Category' AND s.is_active = true
       ORDER BY s.scheme_id DESC`
    );

    res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error("GET CATEGORY SCHEMES ERROR:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch category schemes",
    });
  }
};

