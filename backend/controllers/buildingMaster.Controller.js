import pool from "../config/database.js";

export const addBuilding = async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      hospital_id,
      building_code,
      building_name,
      block_code,
      number_of_floors,
      status,
      description,
      updated_by,
    } = req.body;

    if (!building_code || !building_name) {
      return res
        .status(400)
        .json({ error: "Building code and name are required." });
    }

    const query = `
    INSERT INTO buildings (
      building_code,
      building_name,
      block_code,
      number_of_floors,
      status,
      description,
      updated_by,
      hospital_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    RETURNING *;
  `;

    const values = [
      building_code,
      building_name,
      block_code,
      number_of_floors,
      status,
      description,
      updated_by,
      hospital_id,
    ];

    const result = await client.query(query, values);
    res.status(201).json({
      message: "Building Added",
      building: result.rows[0],
    });
  } catch (err) {
    console.error("Error adding building:", err);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

//getAllBuildings
export const getAllBuildings = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id } = req.query;
  try {
    const query = `SELECT * FROM buildings WHERE hospital_id = $1;`;

    const result = await client.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(400).json({ message: "No Buildings Avialble" });
    }

    res.status(200).json({ message: "Success", buildings: result.rows });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

//delete building
export const deleteBuilding = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const query = "DELETE FROM buildings WHERE building_id = $1 RETURNING *;";
    const values = [id];

    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      // If no rows were deleted, the building with the given ID wasn't found
      return res.status(404).json({ error: "Building not found." });
    }

    res.status(200).json({
      message: "Building deleted successfully.",
      deledeletedBuilding: result.rows[0],
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

//get building by id
export const getBuildingById = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;

  try {
    const query = "SELECT * FROM buildings WHERE building_id = $1;";
    const values = [id];

    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Building not found." });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

//update building
export const updateBuilding = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;
  const {
    building_code,
    building_name,
    block_code,
    number_of_floors,
    status,
    description,
    updated_by,
  } = req.body;

  try {
    const query = `
      UPDATE buildings
      SET
        building_code = COALESCE($1, building_code),
        building_name = COALESCE($2, building_name),
        block_code = COALESCE($3, block_code),
        number_of_floors = COALESCE($4, number_of_floors),
        status = COALESCE($5, status),
        description = COALESCE($6, description),
        updated_on = CURRENT_TIMESTAMP,
        updated_by = COALESCE($7, updated_by)
      WHERE building_id = $8
      RETURNING *;
    `;

    const values = [
      building_code,
      building_name,
      block_code,
      number_of_floors,
      status,
      description,
      updated_by,
      id,
    ];

    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      // If no rows were updated, the building with the given ID wasn't found
      return res.status(404).json({ error: "Building not not found." });
    }

    const updatedBuilding = result.rows[0];
    res.status(200).json(updatedBuilding);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

//get total no of buildings, wards, rooms for Housekeeping Masterpage
export const getTotalCounts = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id } = req.query;
  try {
    const query = `
  SELECT
    (
      SELECT COUNT(*)
      FROM buildings b
      WHERE b.hospital_id = $1
    ) AS total_buildings,

    (
      SELECT COUNT(*)
      FROM wards w
      JOIN floors f ON w.floor_id = f.floor_id
      JOIN buildings b ON f.building_id = b.building_id
      WHERE b.hospital_id = $1
    ) AS total_wards,

    (
      SELECT COUNT(*)
      FROM rooms r
      JOIN floors f ON r.floor_code = f.floor_code
      JOIN buildings b ON f.building_id = b.building_id
      WHERE b.hospital_id = $1
    ) AS total_rooms;
`;

    const result = await client.query(query, [hospital_id]);

    res.status(200).json({
      success: true,
      totals: result.rows[0],
    });
  } catch (error) {
    console.error("Error fetching total counts:", error);
    res.status(500).json({
      success: false,
      message: "Failed to fetch totals",
      error: error.message,
    });
  } finally {
    client.release();
  }
};
