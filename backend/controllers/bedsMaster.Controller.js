import pool from "../config/database.js";

// --- 1. CREATE Bed ---
export const createBed = async (req, res) => {
  const client = await pool.connect();

  const {
    hospital_id,
    asset_id,
    asset_code,
    bed_number,
    ward_code,
    room_code,
    bed_type,
    status,
    description,
    updated_by,
  } = req.body;

  if (!hospital_id || !asset_id || !bed_number || !ward_code) {
    client.release();
    return res
      .status(400)
      .json({ error: "Hospital ID, asset ID, bed number and ward code are required." });
  }

  try {
    await pool.query("BEGIN");
    const query = `
      INSERT INTO beds (
        hospital_id, bed_number, ward_code, room_code, bed_type, status, description, updated_by, asset_id, asset_code
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      RETURNING *;
    `;
    const values = [
      hospital_id,
      bed_number,
      ward_code,
      room_code || null,
      bed_type,
      status,
      description,
      updated_by,
      asset_id,
      asset_code || null,
    ];
    const result = await client.query(query, values);
    await client.query("COMMIT");
    res.status(201).json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating bed:", error);
    if (error.code === "23505") {
      // Unique constraint violation (e.g., room_code + bed_number already exists)
      return res
        .status(409)
        .json({ error: "Bed number must be unique within a room." });
    }
    if (error.code === "23503") {
      // Foreign Key constraint violation
      return res
        .status(400)
        .json({ error: "The specified ward or room code does not exist." });
    }
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 2. RETRIEVE All Beds ---
export const getAllBeds = async (req, res) => {
  const { hospital_id } = req.query;
  const client = await pool.connect();

  try {
    const query = `SELECT * 
      FROM beds 
      WHERE hospital_id = $1
      ORDER BY ward_code, room_code, bed_number ASC;
      `;
    const result = await client.query(query, [hospital_id]);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching all beds:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 3. RETRIEVE Beds by Room Code ---
export const getBedsByRoomCode = async (req, res) => {
  const client = await pool.connect();
  const { roomCode } = req.params;

  try {
    const query =
      "SELECT * FROM beds WHERE room_code = $1 ORDER BY bed_number ASC;";
    const values = [roomCode];
    const result = await client.query(query, values);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching beds by room code:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 4. UPDATE Bed ---
export const updateBed = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id: bed_id } = req.params;
    // console.log(req.body);

    const { bed_type, status, description, updated_by } = req.body;

    if (!bed_id) {
      return res.status(400).json({ message: "Bed ID is required" });
    }

    const result = await client.query(
      `
      UPDATE beds
      SET 
        bed_type   = COALESCE($1, bed_type),
        status     = COALESCE($2, status),
        description= COALESCE($3, description),
        updated_by = $4,
        updated_on = CURRENT_TIMESTAMP
      WHERE bed_id = $5
      RETURNING *;
      `,
      [bed_type, status, description, updated_by, bed_id],
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ message: "Bed not found" });
    }

    res.json({
      message: "Bed updated successfully",
      bed: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating bed:", error);
    res.status(500).json({ message: "Error updating bed" });
  } finally {
    client.release();
  }
};

// --- 5. DELETE Bed ---
export const deleteBed = async (req, res) => {
  const client = await pool.connect();
  const { id } = req.params;

  try {
    const query = "DELETE FROM beds WHERE bed_id = $1 RETURNING *;";
    const values = [id];
    const result = await client.query(query, values);

    if (result.rowCount === 0) {
      return res.status(404).json({ error: "Bed not found." });
    }

    res.status(200).json({
      message: "Bed Deleted Successfully",
      deletedBed: result.rows[0],
    });
  } catch (error) {
    console.error("Error deleting bed:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 6. CREATE MULTIPLE Beds ---
export const createMultipleBeds = async (req, res) => {
  const client = await pool.connect();
  try {
    const {
      hospital_id,
      ward_code,
      room_code,
      count,
      bed_type,
      status,
      description,
      updated_by,
      selectedAssets,
    } = req.body;

    if (!ward_code || !count) {
      return res
        .status(400)
        .json({ message: "Ward code and count are required" });
    }

    await client.query("BEGIN");

    // 1. Find the last bed_number in this ward/room
    const result = await client.query(
      `
      SELECT bed_number
      FROM beds
      WHERE hospital_id = $1
        AND ward_code = $2
        AND ($3::varchar IS NULL OR room_code = $3)
      ORDER BY bed_number DESC
      LIMIT 1
      `,
      [hospital_id, ward_code, room_code || null],
    );

    let lastNumber = 0;
    if (result.rows.length > 0) {
      // Extract numeric part: assumes format like B-001, B-010, etc.
      const lastBed = result.rows[0].bed_number;
      const match = lastBed.match(/\d+$/);
      if (match) {
        lastNumber = parseInt(match[0], 10);
      }
    }

    // 2. Generate new bed numbers
    const newBeds = [];
    for (let i = 1; i <= count; i++) {
      const nextNum = (lastNumber + i).toString().padStart(3, "0"); // 3-digit format
      const newBedNumber = `B-${nextNum}`;

      newBeds.push([
        hospital_id,
        newBedNumber,
        ward_code,
        room_code || null,
        bed_type,
        status || "Available",
        description || null,
        updated_by,
        selectedAssets[i - 1].asset_id,
        selectedAssets[i - 1].asset_code,
      ]);
    }

    // 3. Bulk insert
    const insertQuery = `
      INSERT INTO beds
        (hospital_id, bed_number, ward_code, room_code, bed_type, status, description, updated_by, asset_id, asset_code)
      VALUES
        ${newBeds
          .map(
            (_, idx) =>
              `($${idx * 10 + 1}, $${idx * 10 + 2}, $${idx * 10 + 3}, $${
                idx * 10 + 4
              }, $${idx * 10 + 5}, $${idx * 10 + 6}, $${idx * 10 + 7}, $${idx * 10 + 8}, $${idx * 10 + 9}, $${idx * 10 + 10})`,
          )
          .join(", ")}
      RETURNING *;
    `;

    const inserted = await client.query(insertQuery, newBeds.flat());

    //4. update current_status of beds in asset_master
    await pool.query(
      `
    UPDATE asset_master
    SET current_status = 'Assigned'
    WHERE hospital_id = $2
      AND asset_id = ANY($1);
    `,
      [selectedAssets.map((asset) => asset.asset_id), hospital_id],
    );

    await client.query("COMMIT");
    res.status(201).json({
      message: `${count} beds created successfully`,
      beds: inserted.rows,
      success: true,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Create beds error:", error);
    res.status(500).json({ message: "Error creating beds" });
  } finally {
    client.release();
  }
};

// --- 7. GET Beds Hierarchy---
export const getBedsHierarchy = async (req, res) => {
  const hospital_id = req.query.hospital_id || req.user?.hospital_id || 1;
  try {
    const result = await pool.query(
      `
      SELECT 
        b.bed_id, b.bed_number, b.bed_type, b.status, b.description, b.updated_on,
        b.ward_code, w.ward_name,
        r.room_code, r.room_name,
        f.floor_id, f.floor_code, f.floor_name,
        bd.building_id, bd.building_code, bd.building_name
      FROM beds b
      LEFT JOIN wards w ON b.ward_code = w.ward_code
      LEFT JOIN rooms r ON b.room_code = r.room_code
      LEFT JOIN floors f ON w.floor_id = f.floor_id
      LEFT JOIN buildings bd ON f.building_id = bd.building_id
      WHERE b.hospital_id = $1
      ORDER BY bd.building_name, f.floor_name, w.ward_name, r.room_name, b.bed_number
    `,
      [hospital_id],
    );

    const buildingsMap = {};

    result.rows.forEach((row) => {
      // --- Building ---
      if (!buildingsMap[row.building_id]) {
        buildingsMap[row.building_id] = {
          building_id: row.building_id,
          building_code: row.building_code,
          building_name: row.building_name,
          floors: {},
        };
      }

      const building = buildingsMap[row.building_id];

      // --- Floor ---
      if (!building.floors[row.floor_id]) {
        building.floors[row.floor_id] = {
          floor_id: row.floor_id,
          floor_code: row.floor_code,
          floor_name: row.floor_name,
          wards: {},
        };
      }

      const floor = building.floors[row.floor_id];

      // --- Ward ---
      if (!floor.wards[row.ward_code]) {
        floor.wards[row.ward_code] = {
          ward_code: row.ward_code,
          ward_name: row.ward_name,
          rooms: {},
          beds: [],
        };
      }

      const ward = floor.wards[row.ward_code];

      // --- Room or Ward-level Bed ---
      if (row.room_code) {
        if (!ward.rooms[row.room_code]) {
          ward.rooms[row.room_code] = {
            room_code: row.room_code,
            room_name: row.room_name,
            beds: [],
          };
        }
        ward.rooms[row.room_code].beds.push({
          bed_id: row.bed_id,
          bed_number: row.bed_number,
          bed_type: row.bed_type,
          status: row.status,
          description: row.description,
          last_updated: row.updated_on,
        });
      } else {
        ward.beds.push({
          bed_id: row.bed_id,
          bed_number: row.bed_number,
          bed_type: row.bed_type,
          status: row.status,
          description: row.description,
          last_updated: row.updated_on,
        });
      }
    });

    // Convert nested objects → arrays
    const hierarchy = Object.values(buildingsMap).map((building) => ({
      ...building,
      floors: Object.values(building.floors).map((floor) => ({
        ...floor,
        wards: Object.values(floor.wards).map((ward) => ({
          ...ward,
          rooms: Object.values(ward.rooms),
        })),
      })),
    }));

    res.json(hierarchy);
  } catch (error) {
    console.error("Error fetching beds hierarchy:", error);
    res.status(500).json({ message: "Error fetching beds hierarchy" });
  }
};

// -- 8. GET Bed by ward code and room code NULL---
export const getBedsByWardCode = async (req, res) => {
  const client = await pool.connect();
  const { wardCode } = req.params;
  try {
    const query =
      "SELECT * FROM beds WHERE ward_code = $1 AND room_code IS NULL;";
    const values = [wardCode];
    const result = await client.query(query, values);
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Error fetching beds by ward code:", error);
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// -- 9. get beds from asset_master
export const getAllBedsFromAssets = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `
    SELECT 
        *
        FROM asset_master
        WHERE LOWER(asset_name) ~ '(^|[\\s\\-])bed([\\s\\-]|$)'
         AND LOWER(current_status) = 'available'
         AND hospital_id = $1;
    `;

    const result = await pool.query(query, [hospital_id]);

    return res.status(200).json({
      success: true,
      message: "Beds fetched successfully",
      data: result.rows,
      total_beds: result.rows.length,
    });
  } catch (error) {
    console.error("Error fetching beds:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch beds",
    });
  }
};

// --9. get asset_id's of bed based on Number of Beds user want to add
export const getAssetIdsOfBeds = async (req, res) => {
  const { neededCount } = req.query;

  try {
    const bedIds = await pool.query(
      `
    SELECT asset_id 
    FROM asset_master
    WHERE LOWER(asset_name) ~ '(^|[\\s\\-])bed([\\s\\-]|$)'
      AND LOWER(current_status) = 'available'
    ORDER BY asset_id
    LIMIT $1;
    `,
      [neededCount],
    );

    if (bedIds.rows.length < neededCount) {
      return res.status(400).json({
        success: false,
        message: "Not enough available beds",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Asset Id's of Beds fetched successfully",
      asset_ids: bedIds.rows,
    });
  } catch (error) {
    console.error("Error fetching asset_id's of beds");
    return res.status(500).json({
      success: false,
      message: "Error In getAssetIdsOfBeds",
    });
  }
};
