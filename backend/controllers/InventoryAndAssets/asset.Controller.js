import pool from '../../config/database.js';

/**
 * Display Function for Assets Table
 * Retrieves assets filtered by hospital_id (from req.query) with rich relational data:
 * item_master, item_varient, store_master, grn, vendor_master, category, and subcategory.
 *
 * Query Parameters:
 *  - hospital_id: (Required) Hospital identifier
 *  - store_id: (Optional) Filter by specific store
 *  - item_id: (Optional) Filter by item
 *  - category_id: (Optional) Filter by item category
 *  - subcategory_id: (Optional) Filter by subcategory
 *  - status: (Optional) Filter by asset status ('IN_STORE', 'ASSIGNED', 'IN_MAINTENANCE', 'DISPOSED', etc.)
 *  - grn_id: (Optional) Filter by GRN ID
 *  - search: (Optional) Fuzzy search across asset code, serial no, batch no, item name, code, variant, store, GRN
 *  - page: (Optional) Current page number (default: 1)
 *  - limit: (Optional) Items per page (default: 20, or pass 'all' for all records)
 *  - sortBy: (Optional) Column to sort by (default: 'created_at')
 *  - sortOrder: (Optional) 'ASC' or 'DESC' (default: 'DESC')
 */
export const getAssets = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id);

    // Validate hospital_id in query params
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required in query params',
      });
    }

    const {
      store_id,
      item_id,
      category_id,
      subcategory_id,
      status,
      grn_id,
      search,
      page = 1,
      limit = 20,
      sortBy = 'created_at',
      sortOrder = 'DESC',
    } = req.query;

    // Base WHERE conditions
    const whereConditions = ['a.hospital_id = $1'];
    const queryParams = [parseInt(hospital_id, 10)];
    let paramCounter = 2;

    // Filter by store
    if (store_id && store_id !== 'all') {
      whereConditions.push(`a.store_id = $${paramCounter}`);
      queryParams.push(parseInt(store_id, 10));
      paramCounter++;
    }

    // Filter by item
    if (item_id && item_id !== 'all') {
      whereConditions.push(`a.item_id = $${paramCounter}`);
      queryParams.push(parseInt(item_id, 10));
      paramCounter++;
    }

    // Filter by category
    if (category_id && category_id !== 'all') {
      whereConditions.push(`im.category_id = $${paramCounter}`);
      queryParams.push(parseInt(category_id, 10));
      paramCounter++;
    }

    // Filter by subcategory
    if (subcategory_id && subcategory_id !== 'all') {
      whereConditions.push(`im.subcategory_id = $${paramCounter}`);
      queryParams.push(parseInt(subcategory_id, 10));
      paramCounter++;
    }

    // Filter by status
    if (status && status !== 'all') {
      whereConditions.push(`UPPER(a.status) = UPPER($${paramCounter})`);
      queryParams.push(status.trim());
      paramCounter++;
    }

    // Filter by GRN ID
    if (grn_id && grn_id !== 'all') {
      whereConditions.push(`a.grn_id = $${paramCounter}`);
      queryParams.push(grn_id.trim());
      paramCounter++;
    }

    // Search query across asset code, serial number, batch no, item name, item code, variant name, store name, GRN ID, invoice number
    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      whereConditions.push(`(
        a.asset_code ILIKE $${paramCounter} OR
        a.serial_number ILIKE $${paramCounter} OR
        a.batch_no ILIKE $${paramCounter} OR
        im.item_name ILIKE $${paramCounter} OR
        im.item_code ILIKE $${paramCounter} OR
        iv.varient_name ILIKE $${paramCounter} OR
        iv.varient_code ILIKE $${paramCounter} OR
        iv.sku_code ILIKE $${paramCounter} OR
        sm.store_name ILIKE $${paramCounter} OR
        a.grn_id ILIKE $${paramCounter} OR
        g.invoice_number ILIKE $${paramCounter}
      )`);
      queryParams.push(searchTerm);
      paramCounter++;
    }

    const whereClause = `WHERE ${whereConditions.join(' AND ')}`;

    // Total Count Query
    const countQuery = `
      SELECT 
        COUNT(a.asset_id) as total,
        COUNT(CASE WHEN UPPER(a.status) = 'IN_STORE' THEN 1 END) as in_store_count,
        COUNT(CASE WHEN UPPER(a.status) = 'ASSIGNED' THEN 1 END) as assigned_count,
        COUNT(CASE WHEN UPPER(a.status) = 'IN_MAINTENANCE' THEN 1 END) as maintenance_count,
        COUNT(CASE WHEN UPPER(a.status) = 'DISPOSED' THEN 1 END) as disposed_count,
        COALESCE(SUM(a.unit_price), 0) as total_valuation
      FROM assets a
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN item_varient iv ON iv.id = COALESCE(a.item_varient_id, a.variant_id)
      LEFT JOIN store_master sm ON sm.store_id = a.store_id
      LEFT JOIN grn g ON g.id = a.grn_id
      ${whereClause}
    `;

    const countResult = await pool.query(countQuery, queryParams);
    const countRow = countResult.rows[0] || {};
    const total = parseInt(countRow.total || 0, 10);

    // Validate sorting
    const allowedSortCols = {
      asset_id: 'a.asset_id',
      asset_code: 'a.asset_code',
      unit_price: 'a.unit_price',
      status: 'a.status',
      created_at: 'a.created_at',
      item_name: 'im.item_name',
      item_code: 'im.item_code',
      serial_number: 'a.serial_number',
      store_name: 'sm.store_name',
      grn_id: 'a.grn_id',
    };

    const sortColumn = allowedSortCols[sortBy] || 'a.created_at';
    const sortDirection = String(sortOrder).toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Build Data Query
    let dataQuery = `
      SELECT 
        a.asset_id,
        a.hospital_id,
        a.item_id,
        a.item_varient_id,
        a.variant_id,
        a.grn_id,
        a.grn_item_id,
        a.store_id,
        a.asset_code,
        a.batch_no,
        a.serial_number,
        COALESCE(a.unit_price, 0) AS unit_price,
        COALESCE(a.status, 'IN_STORE') AS status,
        a.created_by,
        a.created_at,
        a.updated_by,
        a.updated_at,
        -- Item details
        im.item_name,
        im.item_code,
        im.hsn_code,
        im.description AS item_description,
        im.is_asset,
        im.is_issueable,
        im.category_id,
        c.category_name,
        im.subcategory_id,
        sc.subcategory_name,
        im.uom_id,
        u.uom_name,
        u.unit AS uom_unit,
        -- Variant details
        iv.varient_name,
        iv.varient_code,
        iv.sku_code,
        iv.pack_size,
        -- Store details
        sm.store_name,
        sm.store_code,
        sm.store_type,
        -- GRN & Vendor details
        g.invoice_number,
        g.invoice_date,
        g.grn_date,
        g.vendor_id,
        vm.vendor_name,
        -- Hospital details
        h.hospital_name,
        -- Location details
        loc.asset_location_id,
        loc.building_id,
        loc.floor_id,
        loc.ward_id,
        loc.room_id,
        loc.location_level,
        loc.is_bed,
        loc.building_name,
        loc.building_code,
        loc.floor_name,
        loc.floor_code,
        loc.ward_name,
        loc.ward_code,
        loc.room_name,
        loc.room_code,
        loc.room_type,
        loc.bed_id,
        loc.bed_number,
        loc.bed_occupied
      FROM assets a
      LEFT JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN item_varient iv ON iv.id = COALESCE(a.item_varient_id, a.variant_id)
      LEFT JOIN items_category_master c ON c.category_id = im.category_id
      LEFT JOIN items_subcategory_master sc ON sc.subcategory_id = im.subcategory_id
      LEFT JOIN uom_master u ON u.uom_id = im.uom_id
      LEFT JOIN store_master sm ON sm.store_id = a.store_id
      LEFT JOIN grn g ON g.id = a.grn_id
      LEFT JOIN vendor_master vm ON vm.vendor_id = g.vendor_id
      LEFT JOIN hospital_info h ON h.hospital_id = a.hospital_id
      LEFT JOIN LATERAL (
        SELECT 
          al.id AS asset_location_id,
          al.building_id,
          al.floor_id,
          al.ward_id,
          al.room_id,
          COALESCE(al.location_level, CASE 
            WHEN al.room_id IS NOT NULL THEN 'ROOM' 
            WHEN al.ward_id IS NOT NULL THEN 'WARD' 
            ELSE 'FLOOR' 
          END) AS location_level,
          al.is_bed,
          bld.building_name,
          bld.building_code,
          flr.floor_name,
          flr.floor_code,
          w.ward_name,
          w.ward_code,
          rm.room_name,
          rm.room_code,
          rm.room_type,
          bd.bed_id,
          bd.bed_number,
          bd.is_occupied AS bed_occupied
        FROM asset_location al
        LEFT JOIN buildings bld ON bld.building_id = al.building_id
        LEFT JOIN floors flr ON flr.floor_id = al.floor_id
        LEFT JOIN rooms rm ON rm.room_id = al.room_id
        LEFT JOIN wards w ON w.ward_id = al.ward_id OR (w.ward_code = rm.ward_code AND rm.ward_code IS NOT NULL)
        LEFT JOIN beds bd ON bd.asset_location_id = al.id AND bd.is_active = TRUE
        WHERE al.asset_id = a.asset_id AND al.is_active = TRUE
        ORDER BY al.id DESC
        LIMIT 1
      ) loc ON TRUE
      ${whereClause}
      ORDER BY ${sortColumn} ${sortDirection}
    `;

    const dataQueryParams = [...queryParams];

    // Pagination
    const isPaginationRequested = limit !== 'all' && parseInt(limit, 10) > 0;
    let pageNum = 1;
    let limitNum = total;

    if (isPaginationRequested) {
      pageNum = Math.max(1, parseInt(page, 10) || 1);
      limitNum = parseInt(limit, 10);
      const offset = (pageNum - 1) * limitNum;
      dataQuery += ` LIMIT $${paramCounter} OFFSET $${paramCounter + 1}`;
      dataQueryParams.push(limitNum, offset);
    }

    const result = await pool.query(dataQuery, dataQueryParams);

    return res.status(200).json({
      success: true,
      message: 'Assets retrieved successfully',
      data: result.rows,
      pagination: {
        total,
        page: pageNum,
        limit: limitNum,
        totalPages: limitNum > 0 ? Math.ceil(total / limitNum) : 1,
      },
      summary: {
        total_assets: total,
        in_store: parseInt(countRow.in_store_count || 0, 10),
        assigned: parseInt(countRow.assigned_count || 0, 10),
        maintenance: parseInt(countRow.maintenance_count || 0, 10),
        disposed: parseInt(countRow.disposed_count || 0, 10),
        total_valuation: parseFloat(countRow.total_valuation || 0),
      },
    });
  } catch (error) {
    console.error('Error in getAssets display function:', error);
    return res.status(500).json({
      success: false,
      message: 'Error fetching assets',
      error: error.message,
    });
  }
};

// Aliases for consumer flexibility
export const displayAssets = getAssets;
export const getAllAssets = getAssets;
export default getAssets;
