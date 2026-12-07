import pool from "../../config/database.js";

//create
export const createTherapy = async (req, res) => {
  const { therapy_code, therapy_name, duration_minutes, created_by } = req.body;

  try {
    const query = `
      INSERT INTO therapy_master
        (therapy_code, therapy_name, duration_minutes, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;

    const result = await pool.query(query, [
      therapy_code,
      therapy_name,
      duration_minutes,
      created_by,
    ]);

    res.status(201).json({
      message: "Therapy created successfully",
      therapy: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//get all
export const getAllTherapies = async (req, res) => {
  try {
    const query = `
      SELECT *
      FROM therapy_master
      ORDER BY created_at DESC;
    `;

    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//get by id
export const getTherapyById = async (req, res) => {
  const { therapy_id } = req.params;

  try {
    const query = `
      SELECT *
      FROM therapy_master
      WHERE therapy_id = $1;
    `;

    const result = await pool.query(query, [therapy_id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Therapy not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//update
export const updateTherapy = async (req, res) => {
  const { therapy_id } = req.params;
  const {
    therapy_code,
    therapy_name,
    duration_minutes,
    is_active,
    updated_by,
  } = req.body;

  try {
    const query = `
      UPDATE therapy_master
      SET
        therapy_code = $1,
        therapy_name = $2,
        duration_minutes = $3,
        is_active = $4,
        updated_by = $5,
        updated_at = CURRENT_TIMESTAMP
      WHERE therapy_id = $6
      RETURNING *;
    `;

    const result = await pool.query(query, [
      therapy_code,
      therapy_name,
      duration_minutes,
      is_active,
      updated_by,
      therapy_id,
    ]);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Therapy not found" });
    }

    res.json({
      message: "Therapy updated successfully",
      therapy: result.rows[0],
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//delete
export const deleteTherapy = async (req, res) => {
  const { therapy_id } = req.params;

  try {
    const query = `
      DELETE FROM therapy_master
        WHERE therapy_id = $1;
    `;

    const result = await pool.query(query, [therapy_id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Therapy not found" });
    }

    res.json({ message: "Therapy deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
