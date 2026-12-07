import pool from "../config/database.js";
import {
  fetchHospitalUnifiedAssets,
  getOtRoomAssetsAndTransfers,
} from "../services/SurgeryModule/otEquipment.service.js";

const VALID_OT_OPERATIONAL_STATUSES = [
  "Available",
  "In-Use",
  "Cleaning",
  "Maintenance",
  "Blocked",
];

const resolveHospitalId = (req) => {
  const raw = req.user?.hospital_id ?? req.query?.hospital_id ?? req.body?.hospital_id;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const formatTimeShort = (timeVal) => {
  if (!timeVal) return null;
  return String(timeVal).slice(0, 5);
};

const formatConfiguredTimings = (row) => {
  if (row.is_24x7) return "24x7 Emergency";
  const start = formatTimeShort(row.operating_start_time);
  const end = formatTimeShort(row.operating_end_time);
  if (start && end) return `${start} - ${end}`;
  if (start) return `From ${start}`;
  return "Not Configured";
};

const formatLocationDisplay = (row) => {
  const parts = [];
  if (row.building_name) parts.push(row.building_name);
  if (row.floor_name) parts.push(row.floor_name);
  if (row.room_location === "ward" && row.ward_name) parts.push(row.ward_name);
  return parts.join(" / ") || row.floor_code || "Unassigned";
};

const computeAvailability = (row) => {
  const roomActive = String(row.status || "Active").toLowerCase() === "active";
  const opStatus = row.operational_status || "Available";
  if (!roomActive || ["Maintenance", "Blocked", "Cleaning"].includes(opStatus)) {
    return "Unavailable";
  }
  if (opStatus === "In-Use" || Number(row.active_now_count || 0) > 0) {
    return "Busy";
  }
  return "Available";
};

/**
 * Synchronize 1:1 OT configuration inside the caller's transaction
 * whenever a Room Master row is configured as 'Operation Theater'.
 */
async function syncOtRoomConfiguration(client, roomRow, payload, updatedBy = null) {
  if (roomRow.room_type !== "Operation Theater") {
    return null;
  }

  const hospRes = await client.query(
    `SELECT b.hospital_id
     FROM floors f
     JOIN buildings b ON f.building_id = b.building_id
     WHERE f.floor_code = $1`,
    [roomRow.floor_code]
  );

  const hospitalId = hospRes.rows[0]?.hospital_id || parseInt(payload.hospital_id, 10) || 1;
  const existingRes = await client.query(
    `SELECT * FROM ot_room_configurations WHERE room_id = $1 FOR UPDATE`,
    [roomRow.room_id]
  );
  const existing = existingRes.rows[0] || null;

  const is24x7 =
    payload.is_24x7 !== undefined
      ? Boolean(payload.is_24x7)
      : existing
      ? Boolean(existing.is_24x7)
      : false;

  const startTime = is24x7
    ? null
    : payload.operating_start_time !== undefined
    ? payload.operating_start_time || null
    : existing?.operating_start_time || null;

  const endTime = is24x7
    ? null
    : payload.operating_end_time !== undefined
    ? payload.operating_end_time || null
    : existing?.operating_end_time || null;

  if (!is24x7 && startTime && endTime && startTime === endTime) {
    const err = new Error("Operating start time and end time cannot be identical.");
    err.statusCode = 400;
    throw err;
  }

  const otType =
    (payload.ot_type && String(payload.ot_type).trim()) ||
    existing?.ot_type ||
    "General";

  const opStatus = payload.operational_status || existing?.operational_status || "Available";
  if (!VALID_OT_OPERATIONAL_STATUSES.includes(opStatus)) {
    const err = new Error(`Invalid operational_status. Must be one of: ${VALID_OT_OPERATIONAL_STATUSES.join(", ")}`);
    err.statusCode = 400;
    throw err;
  }

  const turnaround =
    payload.turnaround_minutes !== undefined && payload.turnaround_minutes !== ""
      ? Math.max(0, parseInt(payload.turnaround_minutes, 10) || 0)
      : existing?.turnaround_minutes ?? 30;

  const upsertRes = await client.query(
    `INSERT INTO ot_room_configurations (
       room_id, hospital_id, ot_type, operating_start_time, operating_end_time,
       is_24x7, turnaround_minutes, operational_status, updated_by, created_at, updated_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
     ON CONFLICT (room_id) DO UPDATE SET
       hospital_id = EXCLUDED.hospital_id,
       ot_type = EXCLUDED.ot_type,
       operating_start_time = EXCLUDED.operating_start_time,
       operating_end_time = EXCLUDED.operating_end_time,
       is_24x7 = EXCLUDED.is_24x7,
       turnaround_minutes = EXCLUDED.turnaround_minutes,
       operational_status = EXCLUDED.operational_status,
       updated_by = COALESCE(EXCLUDED.updated_by, ot_room_configurations.updated_by),
       updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [roomRow.room_id, hospitalId, otType, startTime, endTime, is24x7, turnaround, opStatus, updatedBy]
  );

  return upsertRes.rows[0];
}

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

    const otConfig = await syncOtRoomConfiguration(
      client,
      createdRoom,
      req.body,
      updated_by || req.user?.employee_id || req.user?.id || null
    );

    await client.query("COMMIT");
    res.status(201).json({
      ...createdRoom,
      ...(otConfig
        ? {
            ot_type: otConfig.ot_type,
            operating_start_time: formatTimeShort(otConfig.operating_start_time),
            operating_end_time: formatTimeShort(otConfig.operating_end_time),
            is_24x7: otConfig.is_24x7,
            turnaround_minutes: otConfig.turnaround_minutes,
            operational_status: otConfig.operational_status,
          }
        : {}),
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating room:", error);
    if (error.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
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

    const updatedRoom = result.rows[0];
    const otConfig = await syncOtRoomConfiguration(
      client,
      updatedRoom,
      req.body,
      resolvedUpdatedBy
    );

    await client.query("COMMIT");
    res.status(200).json({
      ...updatedRoom,
      ...(otConfig
        ? {
            ot_type: otConfig.ot_type,
            operating_start_time: formatTimeShort(otConfig.operating_start_time),
            operating_end_time: formatTimeShort(otConfig.operating_end_time),
            is_24x7: otConfig.is_24x7,
            turnaround_minutes: otConfig.turnaround_minutes,
            operational_status: otConfig.operational_status,
          }
        : {}),
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating room:", error);
    if (error.statusCode === 400) {
      return res.status(400).json({ error: error.message });
    }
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
        error: "Cannot delete room because it is referenced by beds, assets, or surgery bookings. Mark it Inactive instead.",
      });
    }
    res.status(500).json({ error: "Internal server error." });
  } finally {
    client.release();
  }
};

// --- 5. GET All Rooms (with OT configuration metadata) ---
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
        w.ward_name,
        otc.ot_type,
        otc.operating_start_time,
        otc.operating_end_time,
        otc.is_24x7,
        otc.turnaround_minutes,
        otc.operational_status
      FROM rooms r
      JOIN floors f ON r.floor_code = f.floor_code
      JOIN buildings b ON f.building_id = b.building_id
      LEFT JOIN wards w ON r.ward_code = w.ward_code
      LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
      WHERE b.hospital_id = $1
      ORDER BY r.room_name ASC;
    `;

    const result = await client.query(query, [hospital_id]);
    const rows = result.rows.map((r) => ({
      ...r,
      operating_start_time: formatTimeShort(r.operating_start_time),
      operating_end_time: formatTimeShort(r.operating_end_time),
    }));
    res.status(200).json(rows);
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
      "SELECT * FROM rooms WHERE building_id = $1 AND floor_id = $2 ORDER BY room_name ASC;";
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

// Get rooms classified as Operation Theater (hospital-scoped when available)
export const getOperationTheaterRooms = async (req, res) => {
  const client = await pool.connect();
  try {
    const hospitalId = resolveHospitalId(req);
    const params = [];
    let hospitalWhere = "";
    if (hospitalId) {
      params.push(hospitalId);
      hospitalWhere = "AND b.hospital_id = $1";
    }

    const query = `
      SELECT
        r.*,
        b.hospital_id,
        b.building_name,
        f.floor_name,
        w.ward_name,
        COALESCE(otc.ot_type, 'General') AS ot_type,
        otc.operating_start_time,
        otc.operating_end_time,
        COALESCE(otc.is_24x7, false) AS is_24x7,
        COALESCE(otc.turnaround_minutes, 30) AS turnaround_minutes,
        COALESCE(otc.operational_status, 'Available') AS operational_status
      FROM rooms r
      JOIN floors f ON r.floor_code = f.floor_code
      JOIN buildings b ON f.building_id = b.building_id
      LEFT JOIN wards w ON r.ward_code = w.ward_code
      LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
      WHERE r.room_type = 'Operation Theater'
        AND LOWER(COALESCE(r.status, 'Active')) = 'active'
        ${hospitalWhere}
      ORDER BY r.room_name ASC;
    `;
    const result = await client.query(query, params);
    res.status(200).json(
      result.rows.map((r) => ({
        ...r,
        operating_start_time: formatTimeShort(r.operating_start_time),
        operating_end_time: formatTimeShort(r.operating_end_time),
      }))
    );
  } catch (error) {
    console.error("Error fetching operation theater rooms:", error);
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

// --- 6. Operation Data Dashboard: List active OT rooms with location, timings, assets & bookings ---
export const getOperationDashboardRooms = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({
        success: false,
        message: "hospital_id is required",
      });
    }

    const { search, location, ot_type, availability, operational_status } = req.query;

    const query = `
      WITH schedule_summary AS (
        SELECT
          ss.room_id,
          COUNT(*) FILTER (
            WHERE COALESCE(ss.schedule_status, '') NOT IN ('Cancelled', 'Completed')
              AND (
                ss.schedule_status = 'In-Progress'
                OR (ss.scheduled_start_time <= CURRENT_TIMESTAMP AND ss.scheduled_end_time >= CURRENT_TIMESTAMP)
              )
          )::int AS active_now_count,
          COUNT(*) FILTER (
            WHERE COALESCE(ss.schedule_status, '') NOT IN ('Cancelled', 'Completed')
              AND ss.scheduled_end_time >= CURRENT_TIMESTAMP
          )::int AS upcoming_bookings_count,
          MIN(ss.scheduled_start_time) FILTER (
            WHERE COALESCE(ss.schedule_status, '') NOT IN ('Cancelled', 'Completed')
              AND ss.scheduled_end_time >= CURRENT_TIMESTAMP
          ) AS next_booking_time
        FROM surgery_schedule ss
        WHERE ss.hospital_id = $1
          AND ss.room_id IS NOT NULL
        GROUP BY ss.room_id
      )
      SELECT
        r.room_id,
        r.room_name,
        r.room_code,
        r.room_type,
        r.room_location,
        r.floor_code,
        r.ward_code,
        r.capacity,
        r.status,
        r.description,
        r.updated_on,
        b.hospital_id,
        b.building_id,
        b.building_name,
        b.building_code,
        f.floor_id,
        f.floor_name,
        w.ward_id,
        w.ward_name,
        COALESCE(otc.ot_type, 'General') AS ot_type,
        otc.operating_start_time,
        otc.operating_end_time,
        COALESCE(otc.is_24x7, false) AS is_24x7,
        COALESCE(otc.turnaround_minutes, 30) AS turnaround_minutes,
        COALESCE(otc.operational_status, 'Available') AS operational_status,
        COALESCE(sched.active_now_count, 0) AS active_now_count,
        COALESCE(sched.upcoming_bookings_count, 0) AS upcoming_bookings_count,
        sched.next_booking_time
      FROM rooms r
      JOIN floors f ON r.floor_code = f.floor_code
      JOIN buildings b ON f.building_id = b.building_id
      LEFT JOIN wards w ON r.ward_code = w.ward_code
      LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
      LEFT JOIN schedule_summary sched ON sched.room_id = r.room_id
      WHERE b.hospital_id = $1
        AND r.room_type = 'Operation Theater'
        AND LOWER(COALESCE(r.status, 'Active')) = 'active'
      ORDER BY b.building_name ASC, f.floor_name ASC, r.room_name ASC;
    `;

    const [result, unifiedAssets] = await Promise.all([
      pool.query(query, [hospitalId]),
      fetchHospitalUnifiedAssets(pool, hospitalId),
    ]);

    const assetsByRoom = new Map();
    for (const asset of unifiedAssets) {
      if (!asset.current_room_id) continue;
      const rid = Number(asset.current_room_id);
      if (!assetsByRoom.has(rid)) assetsByRoom.set(rid, []);
      assetsByRoom.get(rid).push({
        ...asset,
        allocation_status: asset.was_transferred ? "Allocated (Transferred In)" : "Allocated to OT",
      });
    }

    const enrichedAll = result.rows.map((row) => {
      const associatedAssets = assetsByRoom.get(Number(row.room_id)) || [];
      const maintenanceAlertCount = associatedAssets.filter((a) => a.is_under_maintenance).length;
      const locationDisplay = formatLocationDisplay(row);
      const availabilityStatus = computeAvailability(row);
      return {
        room_id: row.room_id,
        room_name: row.room_name,
        room_code: row.room_code,
        room_type: row.room_type,
        ot_type: row.ot_type,
        location_display: locationDisplay,
        building_id: row.building_id,
        building_name: row.building_name,
        floor_id: row.floor_id,
        floor_code: row.floor_code,
        floor_name: row.floor_name,
        ward_id: row.ward_id,
        ward_code: row.ward_code,
        ward_name: row.ward_name,
        room_location: row.room_location,
        capacity: row.capacity,
        status: row.status,
        description: row.description,
        operating_start_time: formatTimeShort(row.operating_start_time),
        operating_end_time: formatTimeShort(row.operating_end_time),
        is_24x7: row.is_24x7,
        turnaround_minutes: row.turnaround_minutes,
        configured_timings: formatConfiguredTimings(row),
        operational_status: row.operational_status,
        availability_status: availabilityStatus,
        associated_assets_count: associatedAssets.length,
        maintenance_alert_count: maintenanceAlertCount,
        associated_assets: associatedAssets,
        active_now_count: row.active_now_count,
        upcoming_bookings_count: row.upcoming_bookings_count,
        next_booking_time: row.next_booking_time,
        updated_on: row.updated_on,
      };
    });

    // Apply filters without obscuring facet options
    const filtered = enrichedAll.filter((room) => {
      if (location && room.location_display.toLowerCase() !== String(location).toLowerCase()) {
        return false;
      }
      if (ot_type && room.ot_type.toLowerCase() !== String(ot_type).toLowerCase()) {
        return false;
      }
      if (availability && room.availability_status.toLowerCase() !== String(availability).toLowerCase()) {
        return false;
      }
      if (operational_status && room.operational_status.toLowerCase() !== String(operational_status).toLowerCase()) {
        return false;
      }
      if (search && String(search).trim()) {
        const term = String(search).trim().toLowerCase();
        const haystack = [
          room.room_name,
          room.room_code,
          room.ot_type,
          room.location_display,
          ...(room.associated_assets || []).map((a) => `${a.asset_name} ${a.asset_code}`),
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(term)) return false;
      }
      return true;
    });

    const summary = {
      total_ot_rooms: enrichedAll.length,
      available_count: enrichedAll.filter((r) => r.availability_status === "Available").length,
      busy_count: enrichedAll.filter((r) => r.availability_status === "Busy").length,
      unavailable_count: enrichedAll.filter((r) => r.availability_status === "Unavailable").length,
      total_associated_assets: enrichedAll.reduce((acc, r) => acc + r.associated_assets_count, 0),
      upcoming_bookings_total: enrichedAll.reduce((acc, r) => acc + r.upcoming_bookings_count, 0),
    };

    const filter_options = {
      locations: Array.from(new Set(enrichedAll.map((r) => r.location_display).filter(Boolean))).sort(),
      ot_types: Array.from(new Set(enrichedAll.map((r) => r.ot_type).filter(Boolean))).sort(),
      operational_statuses: VALID_OT_OPERATIONAL_STATUSES,
      availability_statuses: ["Available", "Busy", "Unavailable"],
    };

    res.status(200).json({
      success: true,
      summary,
      filter_options,
      data: filtered,
    });
  } catch (error) {
    console.error("Error fetching operation dashboard rooms:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// --- 7. Operation Data Dashboard: Single OT Room Full Details ---
export const getOperationRoomDetails = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const roomId = parseInt(req.params.id, 10);
    if (!hospitalId || Number.isNaN(roomId)) {
      return res.status(400).json({
        success: false,
        message: "Valid hospital_id and room_id are required",
      });
    }

    const roomRes = await pool.query(
      `SELECT
        r.*,
        b.hospital_id,
        b.building_id,
        b.building_name,
        b.building_code,
        f.floor_id,
        f.floor_name,
        w.ward_id,
        w.ward_name,
        COALESCE(otc.ot_type, 'General') AS ot_type,
        otc.operating_start_time,
        otc.operating_end_time,
        COALESCE(otc.is_24x7, false) AS is_24x7,
        COALESCE(otc.turnaround_minutes, 30) AS turnaround_minutes,
        COALESCE(otc.operational_status, 'Available') AS operational_status,
        otc.updated_at AS ot_config_updated_at
      FROM rooms r
      JOIN floors f ON r.floor_code = f.floor_code
      JOIN buildings b ON f.building_id = b.building_id
      LEFT JOIN wards w ON r.ward_code = w.ward_code
      LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
      WHERE r.room_id = $1
        AND b.hospital_id = $2
        AND r.room_type = 'Operation Theater'`,
      [roomId, hospitalId]
    );

    if (roomRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Operation Theater room not found for this hospital",
      });
    }

    const room = roomRes.rows[0];

    const [equipmentData, reqRes, bookingsRes] = await Promise.all([
      getOtRoomAssetsAndTransfers(pool, hospitalId, roomId),
      pool.query(
        `SELECT r.*, icm.category_name, im.item_name,
                COALESCE(ba.asset_name, sa.asset_code) AS specific_asset_label
         FROM ot_equipment_requirements r
         LEFT JOIN items_category_master icm ON icm.category_id = r.category_id
         LEFT JOIN item_master im ON im.item_id = r.item_id
         LEFT JOIN assets sa ON sa.asset_id = r.store_asset_id
         LEFT JOIN asset_master ba ON ba.asset_id = r.biomedical_asset_id
         WHERE r.hospital_id = $1 AND r.scope_type = 'OT_ROOM' AND r.room_id = $2 AND r.is_active = TRUE
         ORDER BY r.is_mandatory DESC, r.requirement_id ASC`,
        [hospitalId, roomId]
      ),
      pool.query(
        `SELECT
           ss.schedule_id,
           ss.order_id,
           ss.patient_id,
           ss.scheduled_start_time,
           ss.scheduled_end_time,
           ss.actual_start_time,
           ss.actual_end_time,
           ss.schedule_status,
           sm.surgery_name,
           sm.surgery_code,
           so.priority,
           CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
           p.umr_no
         FROM surgery_schedule ss
         LEFT JOIN surgery_orders so ON ss.order_id = so.order_id
         LEFT JOIN surgery_master sm ON so.surgery_id = sm.surgery_id
         LEFT JOIN patients p ON ss.patient_id = p.patient_id
         WHERE ss.room_id = $1
           AND ss.hospital_id = $2
           AND ss.scheduled_end_time >= CURRENT_TIMESTAMP
           AND COALESCE(ss.schedule_status, '') NOT IN ('Cancelled', 'Completed')
         ORDER BY ss.scheduled_start_time ASC`,
        [roomId, hospitalId]
      ),
    ]);

    const activeNow = bookingsRes.rows.filter(
      (b) =>
        b.schedule_status === "In-Progress" ||
        (new Date(b.scheduled_start_time) <= new Date() && new Date(b.scheduled_end_time) >= new Date())
    ).length;

    res.status(200).json({
      success: true,
      data: {
        ...room,
        operating_start_time: formatTimeShort(room.operating_start_time),
        operating_end_time: formatTimeShort(room.operating_end_time),
        configured_timings: formatConfiguredTimings(room),
        location_display: formatLocationDisplay(room),
        availability_status: computeAvailability({ ...room, active_now_count: activeNow }),
        assigned_assets: equipmentData.assigned_assets,
        transfer_history: equipmentData.transfer_history,
        equipment_requirements: reqRes.rows,
        upcoming_bookings: bookingsRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching OT room details:", error);
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message,
    });
  }
};

// --- 8. Update OT Operational Status (Available / In-Use / Cleaning / Maintenance / Blocked) ---
export const updateOtOperationalStatus = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const roomId = parseInt(req.params.id, 10);
  const { operational_status } = req.body;

  if (!hospitalId || Number.isNaN(roomId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and room_id are required" });
  }
  if (!operational_status || !VALID_OT_OPERATIONAL_STATUSES.includes(operational_status)) {
    return res.status(400).json({
      success: false,
      message: `Invalid operational_status. Must be one of: ${VALID_OT_OPERATIONAL_STATUSES.join(", ")}`,
    });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const roomRes = await client.query(
      `SELECT r.*
       FROM rooms r
       JOIN floors f ON r.floor_code = f.floor_code
       JOIN buildings b ON f.building_id = b.building_id
       WHERE r.room_id = $1 AND b.hospital_id = $2 FOR UPDATE OF r`,
      [roomId, hospitalId]
    );

    if (roomRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Room not found for this hospital" });
    }
    const room = roomRes.rows[0];
    if (room.room_type !== "Operation Theater") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: "Room is not classified as an Operation Theater",
      });
    }

    const updated = await syncOtRoomConfiguration(
      client,
      room,
      { hospital_id: hospitalId, operational_status },
      req.user?.employee_id || req.user?.id || null
    );

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: `OT operational status updated to ${operational_status}`,
      data: updated,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error updating OT operational status:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};
