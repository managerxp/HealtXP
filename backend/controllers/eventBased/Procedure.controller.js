import pool from "../../config/database.js";

//create procedure
export const createProcedure = async (req, res) => {
  const { procedure_code, procedure_name, duration_minutes, created_by } =
    req.body;

  try {
    const query = `
      INSERT INTO procedure_master
        (procedure_code, procedure_name, duration_minutes, created_by)
      VALUES ($1, $2, $3, $4)
      RETURNING *;
    `;

    const result = await pool.query(query, [
      procedure_code,
      procedure_name,
      duration_minutes,
      created_by,
    ]);

    res.status(201).json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//get all procedures
export const getAllProcedures = async (req, res) => {
  try {
    const query = `
      SELECT *
      FROM procedure_master
      ORDER BY created_at DESC;
    `;

    const result = await pool.query(query);
    res.json(result.rows);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//get procedure by id
export const getProcedureById = async (req, res) => {
  const { procedure_id } = req.params;

  try {
    const query = `
      SELECT *
      FROM procedure_master
      WHERE procedure_id = $1;
    `;

    const result = await pool.query(query, [procedure_id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Procedure not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//update procedure
export const updateProcedure = async (req, res) => {
  const { procedure_id } = req.params;
  const {
    procedure_code,
    procedure_name,
    duration_minutes,
    is_active,
    updated_by,
  } = req.body;

  try {
    const query = `
      UPDATE procedure_master
      SET
        procedure_code = $1,
        procedure_name = $2,
        duration_minutes = $3,
        is_active = $4,
        updated_by = $5,
        updated_at = CURRENT_TIMESTAMP
      WHERE procedure_id = $6
      RETURNING *;
    `;

    const result = await pool.query(query, [
      procedure_code,
      procedure_name,
      duration_minutes,
      is_active,
      updated_by,
      procedure_id,
    ]);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Procedure not found" });
    }

    res.json(result.rows[0]);
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};

//delete procedure
export const deleteProcedure = async (req, res) => {
  const { procedure_id } = req.params;

  try {
    const query = `
      DELETE FROM procedure_master
      WHERE procedure_id = $1;
    `;

    const result = await pool.query(query, [procedure_id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Procedure not found" });
    }

    res.json({ message: "Procedure deleted successfully" });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};
