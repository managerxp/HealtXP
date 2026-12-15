import pool from "../config/database.js";
import { v4 as uuidv4 } from "uuid";
import QRCode from "qrcode";

export const checkWorkLocationExists = async (req, res) => {
  try {
    const { location_type, ward_code, room_code } = req.query;

    if (!location_type || !ward_code) {
      return res.status(400).json({ error: "Missing required fields." });
    }

    let query;
    let params;

    if (location_type === "room") {
      query = `SELECT * FROM work_locations WHERE location_type = $1 AND room_code = $2`;
      params = [location_type, room_code];
    } else {
      query = `SELECT * FROM work_locations WHERE location_type = $1 AND ward_code = $2`;
      params = [location_type, ward_code];
    }

    const result = await pool.query(query, params);

    if (result.rows.length > 0) {
      return res.json({
        exists: true,
        location_id: result.rows[0].location_id,
        location: result.rows[0],
      });
    } else {
      return res.json({ exists: false });
    }
  } catch (error) {
    console.error("Error checking work location:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

export const createWorkLocation = async (req, res) => {
  if (!req.body?.location_details) return res.status(400).json({ success: false, message: 'location_details is required' });
  try {
    await pool.query("BEGIN"); // Start transaction
    const { location_details } = req.body;

    const {
      location_type,
      building,
      floor,
      ward,
      room,
      selectedLocationText,
      functionaryId,
      fromDate,
      toDate,
      fromTime,
      toTime,
      hospital_id,
    } = location_details;

    // normalize codes (strings or null)
    const buildingCode = building?.building_code ?? null;
    const floorCode = floor?.floor_code ?? null;
    const wardCode = ward?.ward_code ?? null;
    const roomCode = room?.room_code ?? null;

    if (!location_type) {
      return res.status(400).json({ error: "Location type is required." });
    }

    // Build a safe "existing" query that compares relevant columns.
    const existingQuery = `
  SELECT location_id
  FROM work_locations
  WHERE location_type = $1
    AND COALESCE(ward_code, '')   = COALESCE($2, '')
    AND COALESCE(room_code, '')   = COALESCE($3, '')
    AND COALESCE(floor_code, '')  = COALESCE($4, '')
  LIMIT 1;
`;

    const existingValues = [location_type, wardCode, roomCode, floorCode];

    const existing = await pool.query(existingQuery, existingValues);

    if (existing.rows.length > 0) {
      return res.status(409).json({ error: "Work location already exists." });
    }

    // Generate UUID & QR value
    const locationUUID = uuidv4();
    const qrValue = `HMS-${locationUUID}`;

    const query = `
    INSERT INTO work_locations (
      location_type,
      floor_code,
      ward_code,
      room_code,
      location_text,
      location_uuid, 
      qr_code_value,
      functionary_id,
      from_date,
      to_date,
      from_time,
      to_time,
      hospital_id,
      created_at,
      updated_at
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    RETURNING location_id, location_uuid, qr_code_value;
  `;
    const values = [
      location_type,
      floorCode,
      wardCode,
      roomCode,
      selectedLocationText ?? null,
      locationUUID,
      qrValue,
      functionaryId,
      fromDate,
      toDate,
      fromTime,
      toTime,
      hospital_id,
    ];

    const result = await pool.query(query, values);

    await pool.query("COMMIT"); // Commit transaction on success

    // Generate QR as Base64 image
    const qrImage = await QRCode.toDataURL(qrValue);

    res.status(201).json({
      message: "Work location created successfully.",
      location_id: result.rows[0].location_id,
      location_uuid: result.rows[0].location_uuid,
      qr_code_value: result.rows[0].qr_code_value,
      qr_image: qrImage, // Base64 image to display or print
    });
  } catch (error) {
    await pool.query("ROLLBACK"); // Rollback transaction on error
    console.error("Error creating work location:", error);
    res.status(500).json({ error: "Internal server error." });
  }
};

//get all work_locations
export const getAllWorkLocations = async (req, res) => {
  const { hospital_id } = req.query;
  try {
    const query = `SELECT
      wl.*,
      e.first_name,
      e.last_name,
      e.first_name || ' ' || e.last_name AS employee_name
        FROM work_locations wl
        LEFT JOIN employees e
            ON wl.functionary_id = e.employee_id
        WHERE wl.hospital_id = $1;`;

    const result = await pool.query(query, [hospital_id]);

    if (result.rows.length === 0) {
      return res.status(200).json({
        message: "No work locations available",
      });
    }

    res.status(200).json({
      workLocations: result.rows,
    });
  } catch (error) {
    console.error(error);
    throw error;
  }
};
