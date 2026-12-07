import pool from "../../config/database.js";
import {
  checkEquipmentAvailabilityForSchedule,
  fetchHospitalUnifiedAssets,
  getOtRoomAssetsAndTransfers,
} from "../../services/SurgeryModule/otEquipment.service.js";

const resolveHospitalId = (req) => {
  const raw = req.user?.hospital_id ?? req.query?.hospital_id ?? req.body?.hospital_id;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const resolveUserId = (req) => {
  const raw = req.user?.employee_id ?? req.user?.id ?? req.body?.created_by ?? req.body?.updated_by;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

// GET /api/ot-equipment/lookups - Real existing categories, asset items, assets, surgeries & OT rooms
export const getOtEquipmentLookups = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    const [categoriesRes, itemsRes, surgeriesRes, otRoomsRes, unifiedAssets] = await Promise.all([
      pool.query(
        `SELECT category_id, category_name, description
         FROM items_category_master
         WHERE hospital_id = $1 AND COALESCE(is_active, TRUE) = TRUE
         ORDER BY category_name ASC`,
        [hospitalId]
      ),
      pool.query(
        `SELECT im.item_id, im.item_name, im.item_code, im.category_id, icm.category_name, im.is_asset
         FROM item_master im
         LEFT JOIN items_category_master icm ON icm.category_id = im.category_id
         WHERE im.hospital_id = $1 AND COALESCE(im.is_asset, TRUE) = TRUE
         ORDER BY im.item_name ASC`,
        [hospitalId]
      ),
      pool.query(
        `SELECT surgery_id, surgery_name, surgery_code, specialty, required_ot_type, default_duration_minutes
         FROM surgery_master
         WHERE hospital_id = $1 AND is_active = TRUE
         ORDER BY surgery_name ASC`,
        [hospitalId]
      ),
      pool.query(
        `SELECT r.room_id, r.room_name, r.room_code, COALESCE(otc.ot_type, 'General') AS ot_type
         FROM rooms r
         JOIN floors f ON r.floor_code = f.floor_code
         JOIN buildings b ON f.building_id = b.building_id
         LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
         WHERE b.hospital_id = $1 AND r.room_type = 'Operation Theater' AND LOWER(COALESCE(r.status, 'Active')) = 'active'
         ORDER BY r.room_name ASC`,
        [hospitalId]
      ),
      fetchHospitalUnifiedAssets(pool, hospitalId),
    ]);

    res.status(200).json({
      success: true,
      data: {
        asset_categories: categoriesRes.rows,
        asset_items: itemsRes.rows,
        surgeries: surgeriesRes.rows,
        ot_rooms: otRoomsRes.rows,
        assets: unifiedAssets,
      },
    });
  } catch (error) {
    console.error("Error in getOtEquipmentLookups:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET /api/ot-equipment/rooms/:roomId - Actual assets allocated to an OT room + transfer logs
export const getOtRoomEquipment = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const roomId = parseInt(req.params.roomId, 10);
    if (!hospitalId || Number.isNaN(roomId)) {
      return res.status(400).json({ success: false, message: "Valid hospital_id and roomId are required" });
    }

    const roomChk = await pool.query(
      `SELECT r.room_id, r.room_name, r.room_code, r.room_type
       FROM rooms r
       JOIN floors f ON r.floor_code = f.floor_code
       JOIN buildings b ON f.building_id = b.building_id
       WHERE r.room_id = $1 AND b.hospital_id = $2`,
      [roomId, hospitalId]
    );
    if (roomChk.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Room not found for this hospital" });
    }

    const data = await getOtRoomAssetsAndTransfers(pool, hospitalId, roomId);
    res.status(200).json({
      success: true,
      room: roomChk.rows[0],
      ...data,
    });
  } catch (error) {
    console.error("Error in getOtRoomEquipment:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET /api/ot-equipment/requirements - Configured requirements by surgery or OT room
export const getEquipmentRequirements = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    const { scope_type, surgery_id, room_id, include_inactive } = req.query;
    const conds = [`r.hospital_id = $1`];
    const params = [hospitalId];

    if (include_inactive !== "true") {
      conds.push(`r.is_active = TRUE`);
    }
    if (scope_type) {
      params.push(scope_type);
      conds.push(`r.scope_type = $${params.length}`);
    }
    if (surgery_id) {
      params.push(parseInt(surgery_id, 10));
      conds.push(`r.surgery_id = $${params.length}`);
    }
    if (room_id) {
      params.push(parseInt(room_id, 10));
      conds.push(`r.room_id = $${params.length}`);
    }

    const result = await pool.query(
      `SELECT
         r.*,
         icm.category_name,
         im.item_name,
         im.item_code,
         sm.surgery_name,
         sm.surgery_code,
         rm.room_name,
         rm.room_code,
         sa.asset_code AS store_asset_code,
         sa.status AS store_asset_status,
         ba.asset_code AS biomedical_asset_code,
         ba.asset_name AS biomedical_asset_name,
         COALESCE(ba.current_status, ba.asset_status) AS biomedical_asset_status
       FROM ot_equipment_requirements r
       LEFT JOIN items_category_master icm ON icm.category_id = r.category_id
       LEFT JOIN item_master im ON im.item_id = r.item_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = r.surgery_id
       LEFT JOIN rooms rm ON rm.room_id = r.room_id
       LEFT JOIN assets sa ON sa.asset_id = r.store_asset_id
       LEFT JOIN asset_master ba ON ba.asset_id = r.biomedical_asset_id
       WHERE ${conds.join(" AND ")}
       ORDER BY r.created_at DESC, r.requirement_id DESC`,
      params
    );

    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error in getEquipmentRequirements:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// POST /api/ot-equipment/requirements - Define an equipment requirement using existing categories/records
export const createEquipmentRequirement = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  if (!hospitalId) {
    return res.status(400).json({ success: false, message: "hospital_id is required" });
  }

  const userId = resolveUserId(req);
  const {
    scope_type,
    surgery_id,
    room_id,
    category_id,
    item_id,
    store_asset_id,
    biomedical_asset_id,
    equipment_label,
    required_qty = 1,
    is_mandatory = true,
    notes,
  } = req.body;

  if (!["SURGERY", "OT_ROOM"].includes(scope_type)) {
    return res.status(400).json({ success: false, message: "scope_type must be SURGERY or OT_ROOM" });
  }
  if (scope_type === "SURGERY" && !surgery_id) {
    return res.status(400).json({ success: false, message: "surgery_id is required for SURGERY scope" });
  }
  if (scope_type === "OT_ROOM" && !room_id) {
    return res.status(400).json({ success: false, message: "room_id is required for OT_ROOM scope" });
  }
  if (!category_id && !item_id && !store_asset_id && !biomedical_asset_id) {
    return res.status(400).json({
      success: false,
      message: "Must reference an existing asset category, item, store asset, or biomedical equipment record",
    });
  }

  const qty = parseInt(required_qty, 10);
  if (Number.isNaN(qty) || qty <= 0) {
    return res.status(400).json({ success: false, message: "required_qty must be a positive integer" });
  }

  try {
    if (surgery_id) {
      const sChk = await pool.query(
        `SELECT surgery_id FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2`,
        [parseInt(surgery_id, 10), hospitalId]
      );
      if (sChk.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Surgery Master record not found for this hospital" });
      }
    }
    if (room_id) {
      const rChk = await pool.query(
        `SELECT r.room_id
         FROM rooms r
         JOIN floors f ON r.floor_code = f.floor_code
         JOIN buildings b ON f.building_id = b.building_id
         WHERE r.room_id = $1 AND b.hospital_id = $2 AND r.room_type = 'Operation Theater'`,
        [parseInt(room_id, 10), hospitalId]
      );
      if (rChk.rows.length === 0) {
        return res.status(404).json({ success: false, message: "Operation Theater room not found for this hospital" });
      }
    }

    const insertRes = await pool.query(
      `INSERT INTO ot_equipment_requirements (
         hospital_id, scope_type, surgery_id, room_id, category_id, item_id,
         store_asset_id, biomedical_asset_id, equipment_label, required_qty,
         is_mandatory, notes, is_active, created_by, updated_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,TRUE,$13,$13)
       RETURNING *`,
      [
        hospitalId,
        scope_type,
        scope_type === "SURGERY" ? parseInt(surgery_id, 10) : null,
        scope_type === "OT_ROOM" ? parseInt(room_id, 10) : null,
        category_id ? parseInt(category_id, 10) : null,
        item_id ? parseInt(item_id, 10) : null,
        store_asset_id ? parseInt(store_asset_id, 10) : null,
        biomedical_asset_id ? parseInt(biomedical_asset_id, 10) : null,
        equipment_label ? String(equipment_label).trim() : null,
        qty,
        Boolean(is_mandatory),
        notes || null,
        userId,
      ]
    );

    res.status(201).json({
      success: true,
      message: "Equipment requirement defined successfully",
      data: insertRes.rows[0],
    });
  } catch (error) {
    console.error("Error in createEquipmentRequirement:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// PUT /api/ot-equipment/requirements/:id
export const updateEquipmentRequirement = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const reqId = parseInt(req.params.id, 10);
  if (!hospitalId || Number.isNaN(reqId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and requirement ID required" });
  }

  const {
    category_id,
    item_id,
    store_asset_id,
    biomedical_asset_id,
    equipment_label,
    required_qty,
    is_mandatory,
    notes,
    is_active,
  } = req.body;

  try {
    const existingRes = await pool.query(
      `SELECT * FROM ot_equipment_requirements WHERE requirement_id = $1 AND hospital_id = $2`,
      [reqId, hospitalId]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Requirement not found" });
    }
    const existing = existingRes.rows[0];

    const qty = required_qty !== undefined ? parseInt(required_qty, 10) : existing.required_qty;
    if (Number.isNaN(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: "required_qty must be positive" });
    }

    const updRes = await pool.query(
      `UPDATE ot_equipment_requirements
       SET category_id = $1,
           item_id = $2,
           store_asset_id = $3,
           biomedical_asset_id = $4,
           equipment_label = $5,
           required_qty = $6,
           is_mandatory = $7,
           notes = $8,
           is_active = $9,
           updated_by = $10,
           updated_at = CURRENT_TIMESTAMP
       WHERE requirement_id = $11 AND hospital_id = $12
       RETURNING *`,
      [
        category_id !== undefined ? (category_id ? parseInt(category_id, 10) : null) : existing.category_id,
        item_id !== undefined ? (item_id ? parseInt(item_id, 10) : null) : existing.item_id,
        store_asset_id !== undefined ? (store_asset_id ? parseInt(store_asset_id, 10) : null) : existing.store_asset_id,
        biomedical_asset_id !== undefined
          ? (biomedical_asset_id ? parseInt(biomedical_asset_id, 10) : null)
          : existing.biomedical_asset_id,
        equipment_label !== undefined ? (equipment_label || null) : existing.equipment_label,
        qty,
        is_mandatory !== undefined ? Boolean(is_mandatory) : existing.is_mandatory,
        notes !== undefined ? notes : existing.notes,
        is_active !== undefined ? Boolean(is_active) : existing.is_active,
        resolveUserId(req),
        reqId,
        hospitalId,
      ]
    );

    res.status(200).json({
      success: true,
      message: "Equipment requirement updated successfully",
      data: updRes.rows[0],
    });
  } catch (error) {
    console.error("Error in updateEquipmentRequirement:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// DELETE /api/ot-equipment/requirements/:id
export const deleteEquipmentRequirement = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const reqId = parseInt(req.params.id, 10);
  if (!hospitalId || Number.isNaN(reqId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and requirement ID required" });
  }

  try {
    const delRes = await pool.query(
      `UPDATE ot_equipment_requirements
       SET is_active = FALSE, updated_by = $1, updated_at = CURRENT_TIMESTAMP
       WHERE requirement_id = $2 AND hospital_id = $3
       RETURNING *`,
      [resolveUserId(req), reqId, hospitalId]
    );
    if (delRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Requirement not found" });
    }
    res.status(200).json({
      success: true,
      message: "Equipment requirement removed",
      data: delRes.rows[0],
    });
  } catch (error) {
    console.error("Error in deleteEquipmentRequirement:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET & POST /api/ot-equipment/availability-check
export const checkEquipmentAvailability = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    const source = req.method === "GET" ? req.query : req.body;
    const { surgery_id, room_id, start_time, end_time } = source;

    const result = await checkEquipmentAvailabilityForSchedule(pool, {
      hospitalId,
      surgeryId: surgery_id || null,
      otRoomId: room_id || null,
      startTime: start_time || null,
      endTime: end_time || null,
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Error in checkEquipmentAvailability:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};
