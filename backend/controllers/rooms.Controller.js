import pool from "../config/database.js";

// --- 1. CREATE Room ---
export const createRoom = async (req, res) => {
  const client = await pool.connect();
  const {
    room_name,
    room_code,
    floor_code,
    room_location,
    ward_code,
    room_type,
    capacity,
    status,
    description,
    updated_by,
  } = req.body;

  if (!room_name || !room_code || !floor_code || !room_type) {
    client.release();
    return res.status(400).json({
      error: "Room name, Room code, Floor Code and Floor type are required.",
    });
  }

  try {
    await client.query("BEGIN");

    const existingRoom = await client.query(
      `SELECT room_id FROM rooms WHERE room_code = $1`,
      [room_code]
    );

    if (existingRoom.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "Room Code already exists. Please use a unique room code.",
      });
    }

    const query = `
      INSERT INTO rooms (
        room_name, room_code, ward_code, room_type, capacity, status, description, updated_by, floor_code, room_location
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *;
    `;

    const values = [
      room_name,
      room_code,
      !ward_code || String(ward_code).trim() === "" ? null : ward_code,
      room_type,
      capacity || 0,
      status || "Active",
      description || "",
      updated_by || req.user?.employee_id || req.user?.id || null,
      floor_code,
      room_location || "floor",
    ];
    const result = await client.query(query, values);
    const createdRoom = result.rows[0];

    await client.query("COMMIT");
    res.status(201).json(createdRoom);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating room:", error);
    if (error.code === "23503") {
      return res.status(400).json({ error: "The specified ward or floor does not exist." });
    }
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 2. RETRIEVE Rooms (By Ward Code) ---
export const getRoomsByWardCode = async (req, res) => {
  const client = await pool.connect();
  const { ward_code } = req.params;

  try {
    const query =
      "SELECT * FROM rooms WHERE ward_code = $1 ORDER BY room_name ASC;";
    const result = await client.query(query, [ward_code]);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching rooms by ward Code:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 3. UPDATE Room ---
export const updateRoom = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;
  const {
    room_name,
    room_code,
    floor_code,
    room_location,
    ward_code,
    room_type,
    capacity,
    status,
    description,
    updated_by,
  } = req.body;

  try {
    await client.query("BEGIN");

    const existingRoom = await client.query(
      "SELECT room_id FROM rooms WHERE room_code = $1 AND room_id != $2",
      [room_code, id]
    );
    if (existingRoom.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "room code already exists. Please use a unique room code.",
      });
    }

    const query = `
      UPDATE rooms
      SET
        room_name = COALESCE($1, room_name),
        room_code = COALESCE($2, room_code),
        ward_code = $3,
        room_type = COALESCE($4, room_type),
        capacity = COALESCE($5, capacity),
        status = COALESCE($6, status),
        description = COALESCE($7, description),
        updated_on = CURRENT_TIMESTAMP,
        updated_by = COALESCE($8, updated_by),
        floor_code = COALESCE($9, floor_code),
        room_location = COALESCE($10, room_location)
      WHERE room_id = $11
      RETURNING *;
    `;
    const resolvedUpdatedBy = updated_by || req.user?.employee_id || req.user?.id || null;
    const values = [
      room_name,
      room_code,
      !ward_code || String(ward_code).trim() === "" ? null : ward_code,
      room_type,
      capacity,
      status,
      description,
      resolvedUpdatedBy,
      floor_code,
      room_location,
      id,
    ];

    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "Room not found." });
    }

    await client.query("COMMIT");
    res.status(200).json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating room:", error);
    if (error.code === "23503") {
      return res.status(400).json({ error: "The specified ward or floor does not exist." });
    }
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 4. DELETE Room ---
export const deleteRoom = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;

  try {
    const query = "DELETE FROM rooms WHERE room_id = $1 RETURNING *;";
    const result = await client.query(query, [id]);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Room not found." });
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    console.error("Error deleting room:", error);
    if (error.code === "23503") {
      return res.status(409).json({
        error: "Cannot delete room because it is referenced by beds, assets, or other records. Mark it Inactive instead.",
      });
    }
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 5. GET All Rooms ---
export const getAllRooms = async (req, res) => {
  const client = await pool.connect();
  const { hospital_id } = req.query;
  try {
    const query = `
      SELECT r.*,
        b.building_id,
        b.building_name,
        b.building_code,
        f.floor_id,
        f.floor_name,
        w.ward_id,
        w.ward_name
      FROM rooms r
      JOIN floors f ON r.floor_code = f.floor_code
      JOIN buildings b ON f.building_id = b.building_id
      LEFT JOIN wards w ON r.ward_code = w.ward_code
      WHERE b.hospital_id = $1
      ORDER BY r.room_name ASC;
    `;

    const result = await client.query(query, [hospital_id]);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching all rooms:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

export const getRoomsByFloorCodeAndRoomLocation = async (req, res) => {
  const { floor_code } = req.params;
  try {
    if (!floor_code) {
      return res.status(400).json({ message: "Missing floor_code parameter" });
    }

    const query = `
      SELECT *
      FROM rooms
      WHERE floor_code = $1
        AND room_location = 'floor'
      ORDER BY room_name;
    `;

    const { rows } = await pool.query(query, [floor_code]);
    res.status(200).json(rows);
  } catch (error) {
    console.error("Error fetching floor-level rooms:", error);
    res.status(500).json({
      message: "Internal Server Error while fetching floor rooms",
      error: error.message,
    });
  }
};

export const getRoomsByFloorCode = async (req, res) => {
  const client = await pool.connect();
  const { floor_code } = req.params;

  try {
    const query =
      "SELECT * FROM rooms WHERE floor_code = $1 ORDER BY room_name ASC;";
    const result = await client.query(query, [floor_code]);

    if (result.rows.length === 0) {
      return res.status(404).json({ error: "No rooms found for this floor code." });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching rooms by floor code:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

export const getRoomsByBuildingAndFloor = async (req, res) => {
  const client = await pool.connect();
  const { building_id, floor_id } = req.params;

  try {
    const query =
      "SELECT r.* FROM rooms r JOIN floors f ON f.floor_code = r.floor_code WHERE f.building_id = $1 AND f.floor_id = $2 ORDER BY r.room_name ASC;";
    const result = await client.query(query, [building_id, floor_id]);

    if (result.rows.length === 0) {
      return res
        .status(404)
        .json({ error: "No rooms found for this building and floor." });
    }

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching rooms by building and floor:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// Get Room Type is Store
export const getStoreRooms = async (req, res) => {
  const client = await pool.connect();

  try {
    const query = "SELECT * FROM rooms WHERE room_type = 'Store' ORDER BY room_name ASC;";
    const result = await client.query(query);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching store rooms:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};
