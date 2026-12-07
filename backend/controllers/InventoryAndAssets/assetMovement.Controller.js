import pool from '../../config/database.js';

/**
 * Controller for Asset Movement and History Tracking
 * 
 * Manages auditing and movement history of hospital assets across buildings,
 * floors, wards, and rooms, including bed conversions.
 */

/**
 * 1. Display Function for Asset Movements
 * Retrieves movements filtered by hospital_id in query parameters (req.query.hospital_id)
 * with complete relational details (asset, item, variant, category, store, from-location, to-location, moved_by).
 * 
 * Query Parameters:
 *  - hospital_id: (Required) Hospital identifier in query params
 *  - asset_id: (Optional) Filter movements for a specific asset
 *  - movement_type: (Optional) 'INITIAL_ASSIGNMENT', 'UPDATE_LOCATION', 'RELOCATION', 'UNASSIGNMENT' or 'all'
 *  - is_bed: (Optional) 'true', 'false', or 'all'
 *  - date_from: (Optional) Start date filter (YYYY-MM-DD)
 *  - date_to: (Optional) End date filter (YYYY-MM-DD)
 *  - search: (Optional) Fuzzy search on asset code, serial no, item name, reason, mover name, room/building
 *  - page: (Optional) Page number (default: 1)
 *  - limit: (Optional) Items per page (default: 20, or pass 'all')
 *  - sortBy: (Optional) Sort column ('created_at', 'movement_id', 'asset_code', 'item_name', etc.)
 *  - sortOrder: (Optional) 'ASC' or 'DESC' (default: 'DESC')
 */
export const getAssetMovements = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id);

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required in query parameters (hospital_id).',
      });
    }

    const {
      asset_id,
      movement_type,
      is_bed,
      date_from,
      date_to,
      search,
      page = 1,
      limit = 20,
      sortBy = 'created_at',
      sortOrder = 'DESC',
    } = req.query;

    const parsedHospitalId = parseInt(hospital_id, 10);
    if (isNaN(parsedHospitalId) || parsedHospitalId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Hospital ID provided.',
      });
    }

    // Base WHERE conditions: match movement hospital_id or fallback to asset's hospital_id
    const whereConditions = ['(m.hospital_id = $1 OR (m.hospital_id IS NULL AND a.hospital_id = $1))'];
    const queryParams = [parsedHospitalId];
    let paramCounter = 2;

    // Filter by specific asset
    if (asset_id && asset_id !== 'all') {
      const parsedAssetId = parseInt(asset_id, 10);
      if (!isNaN(parsedAssetId) && parsedAssetId > 0) {
        whereConditions.push(`m.asset_id = $${paramCounter}`);
        queryParams.push(parsedAssetId);
        paramCounter++;
      }
    }

    // Filter by movement type
    if (movement_type && movement_type !== 'all') {
      const mType = movement_type.trim().toUpperCase();
      if (mType === 'UPDATE_LOCATION' || mType === 'RELOCATION') {
        whereConditions.push(`(UPPER(m.movement_type) = 'UPDATE_LOCATION' OR UPPER(m.movement_type) = 'RELOCATION')`);
      } else {
        whereConditions.push(`UPPER(m.movement_type) = $${paramCounter}`);
        queryParams.push(mType);
        paramCounter++;
      }
    }

    // Filter by is_bed flag
    if (is_bed !== undefined && is_bed !== null && is_bed !== '' && is_bed !== 'all') {
      const isBedBool = is_bed === 'true' || is_bed === true || is_bed === '1';
      whereConditions.push(`m.is_bed = $${paramCounter}`);
      queryParams.push(isBedBool);
      paramCounter++;
    }

    // Filter by date range
    if (date_from) {
      whereConditions.push(`m.created_at >= $${paramCounter}::timestamp`);
      queryParams.push(`${date_from} 00:00:00`);
      paramCounter++;
    }

    if (date_to) {
      whereConditions.push(`m.created_at <= $${paramCounter}::timestamp`);
      queryParams.push(`${date_to} 23:59:59`);
      paramCounter++;
    }

    // Fuzzy search
    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      whereConditions.push(`(
        a.asset_code ILIKE $${paramCounter} OR
        a.serial_number ILIKE $${paramCounter} OR
        im.item_name ILIKE $${paramCounter} OR
        im.item_code ILIKE $${paramCounter} OR
        m.reason ILIKE $${paramCounter} OR
        tb.building_name ILIKE $${paramCounter} OR
        tf.floor_name ILIKE $${paramCounter} OR
        tw.ward_name ILIKE $${paramCounter} OR
        tr.room_name ILIKE $${paramCounter} OR
        fb.building_name ILIKE $${paramCounter} OR
        e.first_name ILIKE $${paramCounter} OR
        e.last_name ILIKE $${paramCounter} OR
        CONCAT(e.first_name, ' ', e.last_name) ILIKE $${paramCounter}
      )`);
      queryParams.push(searchTerm);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Count Total records matching filter
    const countQuery = `
      SELECT COUNT(DISTINCT m.movement_id) AS total
      FROM asset_movement m
      LEFT JOIN assets a ON a.asset_id = m.asset_id
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN buildings fb ON fb.building_id = m.from_building_id
      LEFT JOIN floors ff ON ff.floor_id = m.from_floor_id
      LEFT JOIN wards fw ON fw.ward_id = m.from_ward_id
      LEFT JOIN rooms fr ON fr.room_id = m.from_room_id
      LEFT JOIN buildings tb ON tb.building_id = m.to_building_id
      LEFT JOIN floors tf ON tf.floor_id = m.to_floor_id
      LEFT JOIN wards tw ON tw.ward_id = m.to_ward_id
      LEFT JOIN rooms tr ON tr.room_id = m.to_room_id
      LEFT JOIN employees e ON e.employee_id = m.moved_by
      ${whereClause}
    `;

    const countRes = await pool.query(countQuery, queryParams);
    const total = parseInt(countRes.rows[0]?.total || 0, 10);

    // Compute Summary Metrics for the hospital
    const summaryQuery = `
      SELECT 
        COUNT(m.movement_id) AS total_movements,
        COUNT(DISTINCT m.asset_id) AS unique_assets_moved,
        COUNT(CASE WHEN UPPER(m.movement_type) IN ('UPDATE_LOCATION', 'RELOCATION') THEN 1 END) AS total_relocations,
        COUNT(CASE WHEN UPPER(m.movement_type) = 'INITIAL_ASSIGNMENT' THEN 1 END) AS total_initial_assignments,
        COUNT(CASE WHEN UPPER(m.movement_type) = 'UNASSIGNMENT' THEN 1 END) AS total_unassignments,
        COUNT(CASE WHEN m.is_bed = TRUE THEN 1 END) AS total_bed_movements
      FROM asset_movement m
      LEFT JOIN assets a ON a.asset_id = m.asset_id
      WHERE (m.hospital_id = $1 OR (m.hospital_id IS NULL AND a.hospital_id = $1))
    `;
    const summaryRes = await pool.query(summaryQuery, [parsedHospitalId]);
    const summary = summaryRes.rows[0] || {};

    // Validate sorting column
    const allowedSortColumns = {
      movement_id: 'm.movement_id',
      created_at: 'm.created_at',
      asset_code: 'a.asset_code',
      item_name: 'im.item_name',
      movement_type: 'm.movement_type',
      is_bed: 'm.is_bed',
    };

    const sortColumn = allowedSortColumns[sortBy] || 'm.created_at';
    const sortDirection = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Build Data Query with comprehensive joins
    let dataQuery = `
      SELECT 
        m.movement_id,
        m.hospital_id,
        m.asset_id,
        m.from_location_id,
        m.to_location_id,
        m.from_location_level,
        m.to_location_level,
        m.is_bed,
        COALESCE(m.movement_type, 'RELOCATION') AS movement_type,
        m.reason,
        m.moved_by,
        m.created_at,

        -- Asset details
        a.asset_code,
        a.serial_number,
        COALESCE(a.status, 'IN_STORE') AS asset_status,
        a.unit_price,
        a.batch_no,

        -- Item details
        im.item_id,
        im.item_name,
        im.item_code,
        cat.category_name,

        -- Store details
        sm.store_id,
        sm.store_name,
        sm.store_code,

        -- From Location details
        m.from_building_id,
        fb.building_name AS from_building_name,
        fb.building_code AS from_building_code,
        m.from_floor_id,
        ff.floor_name AS from_floor_name,
        ff.floor_code AS from_floor_code,
        m.from_ward_id,
        fw.ward_name AS from_ward_name,
        fw.ward_code AS from_ward_code,
        m.from_room_id,
        fr.room_name AS from_room_name,
        fr.room_code AS from_room_code,

        -- To Location details
        m.to_building_id,
        tb.building_name AS to_building_name,
        tb.building_code AS to_building_code,
        m.to_floor_id,
        tf.floor_name AS to_floor_name,
        tf.floor_code AS to_floor_code,
        m.to_ward_id,
        tw.ward_name AS to_ward_name,
        tw.ward_code AS to_ward_code,
        m.to_room_id,
        tr.room_name AS to_room_name,
        tr.room_code AS to_room_code,

        -- Bed info
        b.bed_id,
        b.bed_number,
        b.bed_type,
        b.is_occupied AS bed_occupied,

        -- Moved By Employee details
        e.employee_id,
        e.first_name AS moved_by_first_name,
        e.last_name AS moved_by_last_name,
        TRIM(CONCAT(COALESCE(e.first_name, ''), ' ', COALESCE(e.last_name, ''))) AS moved_by_name

      FROM asset_movement m
      LEFT JOIN assets a ON a.asset_id = m.asset_id
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN store_master sm ON sm.store_id = a.store_id
      LEFT JOIN buildings fb ON fb.building_id = m.from_building_id
      LEFT JOIN floors ff ON ff.floor_id = m.from_floor_id
      LEFT JOIN wards fw ON fw.ward_id = m.from_ward_id
      LEFT JOIN rooms fr ON fr.room_id = m.from_room_id
      LEFT JOIN buildings tb ON tb.building_id = m.to_building_id
      LEFT JOIN floors tf ON tf.floor_id = m.to_floor_id
      LEFT JOIN wards tw ON tw.ward_id = m.to_ward_id
      LEFT JOIN rooms tr ON tr.room_id = m.to_room_id
      LEFT JOIN beds b ON (b.asset_id = m.asset_id AND (b.asset_location_id = m.to_location_id OR b.asset_location_id = m.from_location_id))
      LEFT JOIN employees e ON e.employee_id = m.moved_by
      ${whereClause}
      ORDER BY ${sortColumn} ${sortDirection}, m.movement_id DESC
    `;

    // Pagination
    let parsedPage = parseInt(page, 10);
    if (isNaN(parsedPage) || parsedPage < 1) parsedPage = 1;

    let parsedLimit = 20;
    if (String(limit).toLowerCase() === 'all') {
      parsedLimit = total > 0 ? total : 1000;
    } else {
      parsedLimit = parseInt(limit, 10);
      if (isNaN(parsedLimit) || parsedLimit < 1) parsedLimit = 20;
    }

    const offset = (parsedPage - 1) * parsedLimit;
    dataQuery += ` LIMIT $${paramCounter} OFFSET $${paramCounter + 1}`;
    queryParams.push(parsedLimit, offset);

    const dataRes = await pool.query(dataQuery, queryParams);

    const totalPages = Math.ceil(total / parsedLimit) || 1;

    return res.status(200).json({
      success: true,
      message: 'Asset movements retrieved successfully.',
      data: dataRes.rows,
      pagination: {
        total,
        page: parsedPage,
        limit: parsedLimit,
        totalPages,
        hasMore: parsedPage < totalPages,
      },
      summary: {
        total_movements: parseInt(summary.total_movements || 0, 10),
        unique_assets_moved: parseInt(summary.unique_assets_moved || 0, 10),
        total_relocations: parseInt(summary.total_relocations || 0, 10),
        total_initial_assignments: parseInt(summary.total_initial_assignments || 0, 10),
        total_unassignments: parseInt(summary.total_unassignments || 0, 10),
        total_bed_movements: parseInt(summary.total_bed_movements || 0, 10),
      },
    });
  } catch (error) {
    console.error('Error in getAssetMovements:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve asset movements.',
      error: error.message,
    });
  }
};

/**
 * 2. Helper Endpoint: Get Assets with Movement Summary for Selector Dropdown
 * Returns a list of assets belonging to hospital_id with current location & movement count.
 * Query Parameters:
 *  - hospital_id: (Required) Hospital identifier in query params
 *  - search: (Optional) Search asset code, item name, serial number
 *  - with_movements_only: (Optional) If true, only return assets that have at least 1 movement record
 */
export const getMovementAssets = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id);

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required in query parameters (hospital_id).',
      });
    }

    const { search, with_movements_only } = req.query;
    const parsedHospitalId = parseInt(hospital_id, 10);

    const whereConditions = ['a.hospital_id = $1'];
    const queryParams = [parsedHospitalId];
    let paramCounter = 2;

    if (search && search.trim() !== '') {
      const term = `%${search.trim()}%`;
      whereConditions.push(`(
        a.asset_code ILIKE $${paramCounter} OR
        a.serial_number ILIKE $${paramCounter} OR
        im.item_name ILIKE $${paramCounter} OR
        im.item_code ILIKE $${paramCounter}
      )`);
      queryParams.push(term);
      paramCounter++;
    }

    let havingClause = '';
    if (with_movements_only === 'true' || with_movements_only === true) {
      havingClause = 'HAVING COUNT(m.movement_id) > 0';
    }

    const query = `
      SELECT 
        a.asset_id,
        a.asset_code,
        a.serial_number,
        COALESCE(a.status, 'IN_STORE') AS status,
        im.item_name,
        im.item_code,
        sm.store_name,
        COUNT(m.movement_id) AS total_movements,
        MAX(m.created_at) AS last_movement_date,
        -- Current location from active asset_location
        al.id AS current_location_id,
        al.location_level AS current_location_level,
        al.is_bed AS current_is_bed,
        bld.building_name AS current_building_name,
        flr.floor_name AS current_floor_name,
        wrd.ward_name AS current_ward_name,
        rm.room_name AS current_room_name,
        rm.room_code AS current_room_code,
        bd.bed_number AS current_bed_number
      FROM assets a
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN store_master sm ON sm.store_id = a.store_id
      LEFT JOIN asset_movement m ON m.asset_id = a.asset_id
      LEFT JOIN asset_location al ON (al.asset_id = a.asset_id AND al.is_active = TRUE)
      LEFT JOIN buildings bld ON bld.building_id = al.building_id
      LEFT JOIN floors flr ON flr.floor_id = al.floor_id
      LEFT JOIN wards wrd ON wrd.ward_id = al.ward_id
      LEFT JOIN rooms rm ON rm.room_id = al.room_id
      LEFT JOIN beds bd ON (bd.asset_id = a.asset_id AND bd.is_active = TRUE)
      WHERE ${whereConditions.join(' AND ')}
      GROUP BY 
        a.asset_id, a.asset_code, a.serial_number, a.status,
        im.item_name, im.item_code, sm.store_name,
        al.id, al.location_level, al.is_bed,
        bld.building_name, flr.floor_name, wrd.ward_name,
        rm.room_name, rm.room_code, bd.bed_number
      ${havingClause}
      ORDER BY total_movements DESC, a.asset_code ASC
      LIMIT 100;
    `;

    const result = await pool.query(query, queryParams);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error in getMovementAssets:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve assets list for movement.',
      error: error.message,
    });
  }
};

/**
 * 3. Get Asset Movement History & Timeline for a Particular Asset
 * Accepts asset_id in params or query, with hospital_id in query params.
 */
export const getAssetMovementTimeline = async (req, res) => {
  try {
    const rawAssetId = req.params.asset_id || req.params.id || req.query.asset_id;
    const aId = parseInt(rawAssetId, 10);

    if (isNaN(aId) || aId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Valid Asset ID is required.',
      });
    }

    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id);

    // Asset Info Query
    const assetQuery = `
      SELECT 
        a.asset_id,
        a.asset_code,
        a.serial_number,
        COALESCE(a.status, 'IN_STORE') AS status,
        a.unit_price,
        a.batch_no,
        a.created_at AS asset_registered_at,
        im.item_name,
        im.item_code,
        cat.category_name,
        sm.store_name,
        al.id AS current_location_id,
        al.location_level AS current_location_level,
        al.is_bed AS current_is_bed,
        bld.building_name AS current_building_name,
        flr.floor_name AS current_floor_name,
        wrd.ward_name AS current_ward_name,
        rm.room_name AS current_room_name,
        bd.bed_number AS current_bed_number,
        bd.is_occupied AS current_bed_occupied
      FROM assets a
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN store_master sm ON sm.store_id = a.store_id
      LEFT JOIN asset_location al ON (al.asset_id = a.asset_id AND al.is_active = TRUE)
      LEFT JOIN buildings bld ON bld.building_id = al.building_id
      LEFT JOIN floors flr ON flr.floor_id = al.floor_id
      LEFT JOIN wards wrd ON wrd.ward_id = al.ward_id
      LEFT JOIN rooms rm ON rm.room_id = al.room_id
      LEFT JOIN beds bd ON (bd.asset_id = a.asset_id AND bd.is_active = TRUE)
      WHERE a.asset_id = $1
    `;
    const assetRes = await pool.query(assetQuery, [aId]);

    if (assetRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `Asset with ID ${aId} not found.`,
      });
    }

    const assetInfo = assetRes.rows[0];

    // Movements Query ordered chronologically
    const movementsQuery = `
      SELECT 
        m.movement_id,
        m.hospital_id,
        m.asset_id,
        m.movement_type,
        m.reason,
        m.is_bed,
        m.created_at,
        m.from_location_level,
        m.to_location_level,
        -- From location
        fb.building_name AS from_building_name,
        fb.building_code AS from_building_code,
        ff.floor_name AS from_floor_name,
        ff.floor_code AS from_floor_code,
        fw.ward_name AS from_ward_name,
        fw.ward_code AS from_ward_code,
        fr.room_name AS from_room_name,
        fr.room_code AS from_room_code,
        -- To location
        tb.building_name AS to_building_name,
        tb.building_code AS to_building_code,
        tf.floor_name AS to_floor_name,
        tf.floor_code AS to_floor_code,
        tw.ward_name AS to_ward_name,
        tw.ward_code AS to_ward_code,
        tr.room_name AS to_room_name,
        tr.room_code AS to_room_code,
        -- Moved by employee
        e.first_name AS moved_by_first_name,
        e.last_name AS moved_by_last_name,
        TRIM(CONCAT(COALESCE(e.first_name, ''), ' ', COALESCE(e.last_name, ''))) AS moved_by_name
      FROM asset_movement m
      LEFT JOIN buildings fb ON fb.building_id = m.from_building_id
      LEFT JOIN floors ff ON ff.floor_id = m.from_floor_id
      LEFT JOIN wards fw ON fw.ward_id = m.from_ward_id
      LEFT JOIN rooms fr ON fr.room_id = m.from_room_id
      LEFT JOIN buildings tb ON tb.building_id = m.to_building_id
      LEFT JOIN floors tf ON tf.floor_id = m.to_floor_id
      LEFT JOIN wards tw ON tw.ward_id = m.to_ward_id
      LEFT JOIN rooms tr ON tr.room_id = m.to_room_id
      LEFT JOIN employees e ON e.employee_id = m.moved_by
      WHERE m.asset_id = $1
      ORDER BY m.created_at DESC, m.movement_id DESC
    `;

    const movementsRes = await pool.query(movementsQuery, [aId]);

    return res.status(200).json({
      success: true,
      data: {
        asset: assetInfo,
        timeline: movementsRes.rows,
        total_movements: movementsRes.rows.length,
      },
    });
  } catch (error) {
    console.error('Error in getAssetMovementTimeline:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve asset movement timeline.',
      error: error.message,
    });
  }
};

export default {
  getAssetMovements,
  getMovementAssets,
  getAssetMovementTimeline,
};
