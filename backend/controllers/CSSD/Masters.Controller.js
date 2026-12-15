import pool from "../../config/database.js";

// Instruments
export const getInstruments = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({ error: "Hospital authentication required" });
    }

    const result = await pool.query(
      `SELECT *
       FROM instruments
       WHERE hospital_id = $1
       ORDER BY name`,
      [hospital_id]
    );

    res.status(200).json(result.rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

export const CreateInstrument = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({ error: "Hospital authentication required" });
    }

    const {
      name,
      code,
      is_set,
      set_composition_count,
      shelf_life_days,
      active,
    } = req.body;

    if (!name?.trim())
      return res.status(400).json({ error: "Name is required" });

    const result = await pool.query(
      `INSERT INTO instruments
      (hospital_id, name, code, is_set, set_composition_count, shelf_life_days, active)
      VALUES ($1,$2,$3,$4,$5,$6,$7)
      RETURNING *`,
      [
        hospital_id,
        name.trim(),
        code?.trim() || null,
        is_set ?? false,
        is_set ? set_composition_count || 1 : 1,
        shelf_life_days || 180,
        active ?? true,
      ]
    );

    return res.status(201).json(result.rows);
  } catch (e) {
    if (e.code === "23505") {
      return res.status(400).json({
        success: false,
        message: "Instrument code already exists",
      });
    }
    return res.status(500).json({ error: e.message });
  }
};

export const UpdateInstrument = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({ error: "Hospital authentication required" });
    }

    const {
      name,
      code,
      is_set,
      set_composition_count,
      shelf_life_days,
      active,
    } = req.body;

    if (!name?.trim()) return res.status(400).json({ error: "name is required" });

    const result = await pool.query(
      `UPDATE instruments
       SET name=$1,
           code=$2,
           is_set=$3,
           set_composition_count=$4,
           shelf_life_days=$5,
           active=$6
       WHERE id=$7
         AND hospital_id=$8
       RETURNING *`,
      [
        name.trim(),
        code?.trim() || null,
        is_set ?? false,
        is_set ? set_composition_count || 1 : 1,
        shelf_life_days || 180,
        active ?? true,
        req.params.id,
        hospital_id
      ]
    );

    if (!result.rows.length)
      return res.status(404).json({ error: "Not found" });

    return res.status(200).json(result.rows);
  } catch (e) {
    if (e.code === "23505") {
      return res.status(400).json({
        message: "Instrument code already exists"
      });
    }
    return res.status(500).json({ error: e.message });
  }
};

// Sterilizers
export const getSterilizers = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({ error: "Hospital authentication required" });
    }

    const { rows } = await pool.query(
      `SELECT s.*,
              wl.location_text AS location
       FROM sterilizers s
       JOIN work_locations wl
       ON s.location_id = wl.location_id
       AND wl.hospital_id = s.hospital_id
       WHERE s.hospital_id = $1
       ORDER BY s.name`,
      [hospital_id]
    );

    res.status(200).json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};

export const CreateSterilizer = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({ error: "Hospital authentication required" });
    }

    const { name, method, location_id, active } = req.body;

    if (!name?.trim() || !location_id)
      return res.status(400).json({
        message: "Name and Location are required"
      });

    const VALID_METHODS = ["Autoclave", "ETO", "Dry Heat", "Plasma"];

    if (!VALID_METHODS.includes(method))
      return res.status(400).json({
        message: `Method must be one of: ${VALID_METHODS.join(", ")}`
      });


    const locationCheck = await pool.query(
      `
       SELECT location_id
       FROM work_locations
       WHERE location_id = $1
         AND hospital_id = $2
       `,
      [location_id, hospital_id]
    );

    if (locationCheck.rowCount === 0) {
      return res.status(400).json({
        message: "Invalid work location for this hospital"
      });
    }

    const { rows } = await pool.query(
      `INSERT INTO sterilizers
       (hospital_id, name, method, location_id, active)
       VALUES ($1,$2,$3,$4,$5)
       RETURNING *`,
      [hospital_id, name.trim(), method, location_id, active ?? true]
    );

    return res.status(201).json(rows);
  } catch (e) {
    return res.status(500).json({ message: e.message });
  }
};

export const UpdateSterilizer = async (req, res) => {
  try {
    const hospital_id = req.user?.hospital_id;

    if (!hospital_id) {
      return res.status(401).json({ error: "Hospital authentication required" });
    }

    const { name, method, location_id, active } = req.body;

    const locationCheck = await pool.query(
      `
      SELECT location_id
      FROM work_locations
      WHERE location_id = $1
        AND hospital_id = $2
      `,
      [location_id, hospital_id]
    );

    if (locationCheck.rowCount === 0) {
      return res.status(400).json({
        message: "Invalid work location for this hospital"
      });
    }

    const { rows } = await pool.query(
      `UPDATE sterilizers
       SET name=$1,
           method=$2,
           location_id=$3,
           active=$4
       WHERE id=$5
         AND hospital_id=$6
       RETURNING *`,
      [
        name.trim(),
        method,
        location_id,
        active ?? true,
        req.params.id,
        hospital_id
      ]
    );

    if (!rows.length)
      return res.status(404).json({ error: "Not found" });

    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
};
