import pool from '../../config/database.js';

/**
 * Controller for Assets and Inventory Executive Dashboard
 * Provides comprehensive KPI metrics, distribution analytics, store allocation,
 * recent movement tracking, GRN inward feeds, and inventory health alerts.
 */

/**
 * 1. GET Dashboard Executive Summary KPIs
 * Query Params:
 *  - hospital_id: (Required) Hospital identifier in query params
 *  - store_id: (Optional) Filter by specific store
 *  - date_from: (Optional) Filter by date
 *  - date_to: (Optional) Filter by date
 */
export const getDashboardSummary = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id);

    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required in query parameters (hospital_id).',
      });
    }

    const parsedHospitalId = parseInt(hospital_id, 10);
    if (isNaN(parsedHospitalId) || parsedHospitalId <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid Hospital ID provided.',
      });
    }

    const { store_id } = req.query;

    // Asset filter conditions
    const assetConds = ['a.hospital_id = $1'];
    const assetParams = [parsedHospitalId];
    if (store_id && store_id !== 'all') {
      assetConds.push(`a.store_id = $2`);
      assetParams.push(parseInt(store_id, 10));
    }

    // ── 1. Asset Metrics Query ──
    const assetMetricsQuery = `
      SELECT 
        COUNT(a.asset_id) AS total_assets,
        COUNT(CASE WHEN UPPER(COALESCE(a.status, 'IN_STORE')) = 'IN_STORE' THEN 1 END) AS in_store_assets,
        COUNT(CASE WHEN UPPER(a.status) = 'ASSIGNED' THEN 1 END) AS assigned_assets,
        COUNT(CASE WHEN UPPER(a.status) IN ('IN_MAINTENANCE', 'MAINTENANCE', 'REPAIR') THEN 1 END) AS maintenance_assets,
        COUNT(CASE WHEN UPPER(a.status) = 'DISPOSED' THEN 1 END) AS disposed_assets,
        COALESCE(SUM(a.unit_price), 0) AS total_asset_valuation
      FROM assets a
      WHERE ${assetConds.join(' AND ')};
    `;
    const assetRes = await pool.query(assetMetricsQuery, assetParams);
    const assetData = assetRes.rows[0] || {};

    // ── 2. Location & Bed Assignment Query ──
    const locationBedQuery = `
      SELECT 
        COUNT(al.id) AS total_locations_assigned,
        COUNT(CASE WHEN UPPER(al.location_level) = 'FLOOR' THEN 1 END) AS floor_level_assigned,
        COUNT(CASE WHEN UPPER(al.location_level) = 'WARD' THEN 1 END) AS ward_level_assigned,
        COUNT(CASE WHEN UPPER(al.location_level) = 'ROOM' THEN 1 END) AS room_level_assigned,
        COUNT(CASE WHEN al.is_bed = TRUE THEN 1 END) AS total_beds_assigned,
        COUNT(CASE WHEN bd.is_occupied = TRUE THEN 1 END) AS occupied_beds,
        COUNT(CASE WHEN bd.is_occupied = FALSE OR bd.is_occupied IS NULL THEN 1 END) AS available_beds
      FROM asset_location al
      JOIN assets a ON a.asset_id = al.asset_id
      LEFT JOIN beds bd ON bd.asset_id = a.asset_id AND bd.is_active = TRUE
      WHERE al.is_active = TRUE AND ${assetConds.join(' AND ')};
    `;
    const locBedRes = await pool.query(locationBedQuery, assetParams);
    const locBedData = locBedRes.rows[0] || {};

    // ── 3. Stock & Consumable Inventory Metrics ──
    const stockConds = ['s.hospital_id = $1'];
    const stockParams = [parsedHospitalId];
    if (store_id && store_id !== 'all') {
      stockConds.push(`s.store_id = $2`);
      stockParams.push(parseInt(store_id, 10));
    }

    const stockMetricsQuery = `
      SELECT 
        COUNT(DISTINCT s.item_id) AS total_unique_items,
        COUNT(DISTINCT s.item_varient_id) AS total_variants,
        COUNT(s.id) AS total_batches,
        COALESCE(SUM(s.quantity), 0) AS total_stock_units,
        COALESCE(SUM(s.quantity * COALESCE(s.selling_price, 0)), 0) AS estimated_stock_valuation,
        COUNT(CASE WHEN s.quantity <= 0 THEN 1 END) AS out_of_stock_batches,
        COUNT(CASE WHEN s.quantity > 0 AND s.quantity <= 20 THEN 1 END) AS low_stock_batches,
        COUNT(CASE 
          WHEN s.expiry_date IS NOT NULL 
           AND s.expiry_date != '' 
           AND s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}'
           AND s.expiry_date::date < CURRENT_DATE 
          THEN 1 
        END) AS expired_batches_count,
        COUNT(CASE 
          WHEN s.expiry_date IS NOT NULL 
           AND s.expiry_date != '' 
           AND s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}'
           AND s.expiry_date::date >= CURRENT_DATE 
           AND s.expiry_date::date <= (CURRENT_DATE + INTERVAL '60 days')
          THEN 1 
        END) AS expiring_soon_batches_count
      FROM stock s
      WHERE ${stockConds.join(' AND ')};
    `;
    const stockRes = await pool.query(stockMetricsQuery, stockParams);
    const stockData = stockRes.rows[0] || {};

    // ── 4. GRN Inward & Stores Count ──
    const storeCountQuery = `
      SELECT COUNT(store_id) AS active_stores_count
      FROM store_master
      WHERE hospital_id = $1;
    `;
    const storeCountRes = await pool.query(storeCountQuery, [parsedHospitalId]);
    const storeCount = parseInt(storeCountRes.rows[0]?.active_stores_count || 0, 10);

    const grnCountQuery = `
      SELECT COUNT(id) AS total_grns_count
      FROM grn
      WHERE hospital_id = $1;
    `;
    const grnCountRes = await pool.query(grnCountQuery, [parsedHospitalId]);
    const totalGrns = parseInt(grnCountRes.rows[0]?.total_grns_count || 0, 10);

    // ── 5. Total Asset Movements ──
    const movementCountQuery = `
      SELECT COUNT(movement_id) AS total_movements_count
      FROM asset_movement
      WHERE hospital_id = $1;
    `;
    const movementCountRes = await pool.query(movementCountQuery, [parsedHospitalId]);
    const totalMovements = parseInt(movementCountRes.rows[0]?.total_movements_count || 0, 10);

    const totalBeds = parseInt(locBedData.total_beds_assigned || 0, 10);
    const occupiedBeds = parseInt(locBedData.occupied_beds || 0, 10);
    const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    return res.status(200).json({
      success: true,
      hospital_id: parsedHospitalId,
      data: {
        assets: {
          total_assets: parseInt(assetData.total_assets || 0, 10),
          in_store: parseInt(assetData.in_store_assets || 0, 10),
          assigned: parseInt(assetData.assigned_assets || 0, 10),
          maintenance: parseInt(assetData.maintenance_assets || 0, 10),
          disposed: parseInt(assetData.disposed_assets || 0, 10),
          total_valuation: parseFloat(assetData.total_asset_valuation || 0),
        },
        locations_and_beds: {
          total_assigned: parseInt(locBedData.total_locations_assigned || 0, 10),
          floor_level: parseInt(locBedData.floor_level_assigned || 0, 10),
          ward_level: parseInt(locBedData.ward_level_assigned || 0, 10),
          room_level: parseInt(locBedData.room_level_assigned || 0, 10),
          total_beds: totalBeds,
          occupied_beds: occupiedBeds,
          available_beds: parseInt(locBedData.available_beds || 0, 10),
          occupancy_rate: occupancyRate,
        },
        inventory_stock: {
          total_unique_items: parseInt(stockData.total_unique_items || 0, 10),
          total_variants: parseInt(stockData.total_variants || 0, 10),
          total_batches: parseInt(stockData.total_batches || 0, 10),
          total_stock_units: parseInt(stockData.total_stock_units || 0, 10),
          estimated_stock_valuation: parseFloat(stockData.estimated_stock_valuation || 0),
          out_of_stock_batches: parseInt(stockData.out_of_stock_batches || 0, 10),
          low_stock_batches: parseInt(stockData.low_stock_batches || 0, 10),
          expired_batches: parseInt(stockData.expired_batches_count || 0, 10),
          expiring_soon_batches: parseInt(stockData.expiring_soon_batches_count || 0, 10),
        },
        operations: {
          active_stores: storeCount,
          total_grns: totalGrns,
          total_movements: totalMovements,
        },
      },
    });
  } catch (error) {
    console.error('Error in getDashboardSummary:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve dashboard executive summary.',
      error: error.message,
    });
  }
};

/**
 * 2. GET Asset Status Distribution (Percentages & Valuation)
 */
export const getAssetStatusDistribution = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const parsedHospitalId = parseInt(hospital_id, 10);

    const query = `
      SELECT 
        COALESCE(UPPER(a.status), 'IN_STORE') AS status,
        COUNT(a.asset_id) AS count,
        COALESCE(SUM(a.unit_price), 0) AS total_value
      FROM assets a
      WHERE a.hospital_id = $1
      GROUP BY COALESCE(UPPER(a.status), 'IN_STORE')
      ORDER BY count DESC;
    `;
    const result = await pool.query(query, [parsedHospitalId]);

    const totalAssets = result.rows.reduce((sum, r) => sum + parseInt(r.count, 10), 0);
    const rowsWithPercentage = result.rows.map((r) => ({
      status: r.status,
      count: parseInt(r.count, 10),
      total_value: parseFloat(r.total_value),
      percentage: totalAssets > 0 ? Math.round((parseInt(r.count, 10) / totalAssets) * 100) : 0,
    }));

    return res.status(200).json({
      success: true,
      total_assets: totalAssets,
      data: rowsWithPercentage,
    });
  } catch (error) {
    console.error('Error in getAssetStatusDistribution:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve asset status distribution.',
      error: error.message,
    });
  }
};

/**
 * 3. GET Category Breakdown (Assets vs Consumable Inventory)
 */
export const getCategoryBreakdown = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const parsedHospitalId = parseInt(hospital_id, 10);

    const query = `
      SELECT 
        c.category_id,
        c.category_name,
        COUNT(DISTINCT a.asset_id) AS total_assets,
        COALESCE(SUM(a.unit_price), 0) AS asset_valuation,
        COUNT(DISTINCT s.id) AS total_stock_batches,
        COALESCE(SUM(s.quantity), 0) AS total_stock_units,
        COALESCE(SUM(s.quantity * COALESCE(s.selling_price, 0)), 0) AS stock_valuation
      FROM items_category_master c
      LEFT JOIN item_master im ON im.category_id = c.category_id
      LEFT JOIN assets a ON (a.item_id = im.item_id AND a.hospital_id = $1)
      LEFT JOIN stock s ON (s.item_id = im.item_id AND s.hospital_id = $1)
      GROUP BY c.category_id, c.category_name
      ORDER BY (COALESCE(SUM(a.unit_price), 0) + COALESCE(SUM(s.quantity * COALESCE(s.selling_price, 0)), 0)) DESC
      LIMIT 12;
    `;
    const result = await pool.query(query, [parsedHospitalId]);

    const formatted = result.rows.map((r) => ({
      category_id: r.category_id,
      category_name: r.category_name || 'Uncategorized',
      total_assets: parseInt(r.total_assets || 0, 10),
      asset_valuation: parseFloat(r.asset_valuation || 0),
      total_stock_batches: parseInt(r.total_stock_batches || 0, 10),
      total_stock_units: parseInt(r.total_stock_units || 0, 10),
      stock_valuation: parseFloat(r.stock_valuation || 0),
      combined_valuation: parseFloat(r.asset_valuation || 0) + parseFloat(r.stock_valuation || 0),
    }));

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error('Error in getCategoryBreakdown:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve category valuation breakdown.',
      error: error.message,
    });
  }
};

/**
 * 4. GET Store-wise Allocation (Assets and Stock per Store)
 */
export const getStoreAllocation = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const parsedHospitalId = parseInt(hospital_id, 10);

    const query = `
      SELECT 
        sm.store_id,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        COUNT(DISTINCT a.asset_id) AS total_assets,
        COALESCE(SUM(a.unit_price), 0) AS asset_valuation,
        COUNT(DISTINCT s.id) AS total_stock_batches,
        COALESCE(SUM(s.quantity), 0) AS total_stock_units,
        COALESCE(SUM(s.quantity * COALESCE(s.selling_price, 0)), 0) AS stock_valuation
      FROM store_master sm
      LEFT JOIN assets a ON (a.store_id = sm.store_id AND a.hospital_id = $1)
      LEFT JOIN stock s ON (s.store_id = sm.store_id AND s.hospital_id = $1)
      WHERE sm.hospital_id = $1
      GROUP BY sm.store_id, sm.store_name, sm.store_code, sm.store_type
      ORDER BY total_assets DESC, total_stock_units DESC;
    `;
    const result = await pool.query(query, [parsedHospitalId]);

    const formatted = result.rows.map((r) => ({
      store_id: r.store_id,
      store_name: r.store_name,
      store_code: r.store_code,
      store_type: r.store_type || 'Main Store',
      total_assets: parseInt(r.total_assets || 0, 10),
      asset_valuation: parseFloat(r.asset_valuation || 0),
      total_stock_batches: parseInt(r.total_stock_batches || 0, 10),
      total_stock_units: parseInt(r.total_stock_units || 0, 10),
      stock_valuation: parseFloat(r.stock_valuation || 0),
    }));

    return res.status(200).json({
      success: true,
      data: formatted,
    });
  } catch (error) {
    console.error('Error in getStoreAllocation:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve store allocation.',
      error: error.message,
    });
  }
};

/**
 * 5. GET Recent Asset Movements Feed (Live Audit Stream)
 */
export const getRecentMovementsFeed = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const parsedHospitalId = parseInt(hospital_id, 10);
    const limit = parseInt(req.query.limit || 8, 10);

    const query = `
      SELECT 
        m.movement_id,
        m.asset_id,
        m.movement_type,
        m.reason,
        (b.bed_id IS NOT NULL) AS is_bed,
        COALESCE(m.created_at, NOW()) AS created_at,
        a.asset_code,
        a.serial_number,
        im.item_name,
        -- From
        fb.building_name AS from_building,
        fr.room_name AS from_room,
        -- To
        tb.building_name AS to_building,
        tf.floor_name AS to_floor,
        tw.ward_name AS to_ward,
        tr.room_name AS to_room,
        b.bed_number,
        TRIM(CONCAT(COALESCE(e.first_name, ''), ' ', COALESCE(e.last_name, ''))) AS moved_by_name
      FROM asset_movement m
      LEFT JOIN asset_master a ON a.asset_id = m.asset_id
      LEFT JOIN items_master im ON im.item_id = a.asset_item_id
      LEFT JOIN buildings fb ON fb.building_id = m.from_building_id
      LEFT JOIN rooms fr ON fr.room_id = m.from_room_id
      LEFT JOIN buildings tb ON tb.building_id = m.to_building_id
      LEFT JOIN floors tf ON tf.floor_id = m.to_floor_id
      LEFT JOIN wards tw ON tw.ward_id = m.to_ward_id
      LEFT JOIN rooms tr ON tr.room_id = m.to_room_id
      LEFT JOIN beds b ON (b.asset_id = m.asset_id AND (b.asset_location_id = m.to_location_id OR b.asset_location_id = m.from_location_id))
      LEFT JOIN employees e ON e.employee_id = m.moved_by
      WHERE (m.hospital_id = $1 OR (m.hospital_id IS NULL AND a.hospital_id = $1))
      ORDER BY COALESCE(m.created_at, NOW()) DESC, m.movement_id DESC
      LIMIT $2;
    `;
    const result = await pool.query(query, [parsedHospitalId, limit]);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error in getRecentMovementsFeed:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve recent movements feed.',
      error: error.message,
    });
  }
};

/**
 * 6. GET Recent GRN Inward Register
 */
export const getRecentGRNsFeed = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const parsedHospitalId = parseInt(hospital_id, 10);
    const limit = parseInt(req.query.limit || 6, 10);

    const query = `
      SELECT 
        g.id AS grn_id,
        g.invoice_number,
        g.invoice_date,
        g.grn_date,
        g.created_at,
        vm.vendor_name,
        COUNT(gi.id) AS line_items_count,
        COALESCE(SUM(gi.quantity * gi.unit_price), 0) AS total_inward_amount
      FROM grn g
      LEFT JOIN vendor_master vm ON vm.vendor_id = g.vendor_id
      LEFT JOIN grn_items gi ON gi.grn_id = g.id
      WHERE g.hospital_id = $1
      GROUP BY g.id, g.invoice_number, g.invoice_date, g.grn_date, g.created_at, vm.vendor_name
      ORDER BY g.created_at DESC
      LIMIT $2;
    `;
    const result = await pool.query(query, [parsedHospitalId, limit]);

    return res.status(200).json({
      success: true,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error in getRecentGRNsFeed:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve recent GRN feed.',
      error: error.message,
    });
  }
};

/**
 * 7. GET Critical Inventory & Asset Alerts (Low stock, expiring batches, maintenance assets)
 */
export const getCriticalAlerts = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const parsedHospitalId = parseInt(hospital_id, 10);

    // 1. Low stock batches (qty <= 20)
    const lowStockQuery = `
      SELECT 
        s.id AS stock_id,
        s.batch_no,
        s.quantity,
        s.expiry_date,
        im.item_name,
        im.item_code,
        iv.varient_name,
        sm.store_name
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
      LEFT JOIN store_master sm ON sm.store_id = s.store_id
      WHERE s.hospital_id = $1 AND s.quantity <= 20
      ORDER BY s.quantity ASC
      LIMIT 10;
    `;
    const lowStockRes = await pool.query(lowStockQuery, [parsedHospitalId]);

    // 2. Expiring soon batches (within 60 days)
    const expiringQuery = `
      SELECT 
        s.id AS stock_id,
        s.batch_no,
        s.quantity,
        s.expiry_date,
        im.item_name,
        im.item_code,
        iv.varient_name,
        sm.store_name,
        (s.expiry_date::date - CURRENT_DATE) AS days_remaining
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
      LEFT JOIN store_master sm ON sm.store_id = s.store_id
      WHERE s.hospital_id = $1
        AND s.expiry_date IS NOT NULL 
        AND s.expiry_date != '' 
        AND s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}'
        AND s.expiry_date::date >= CURRENT_DATE 
        AND s.expiry_date::date <= (CURRENT_DATE + INTERVAL '60 days')
      ORDER BY s.expiry_date::date ASC
      LIMIT 10;
    `;
    const expiringRes = await pool.query(expiringQuery, [parsedHospitalId]);

    // 3. Maintenance Assets
    const maintenanceQuery = `
      SELECT 
        a.asset_id,
        a.asset_code,
        a.serial_number,
        a.status,
        im.item_name,
        sm.store_name
      FROM assets a
      JOIN item_master im ON im.item_id = a.item_id
      LEFT JOIN store_master sm ON sm.store_id = a.store_id
      WHERE a.hospital_id = $1 
        AND UPPER(a.status) IN ('IN_MAINTENANCE', 'MAINTENANCE', 'REPAIR')
      ORDER BY a.updated_at DESC
      LIMIT 10;
    `;
    const maintenanceRes = await pool.query(maintenanceQuery, [parsedHospitalId]);

    return res.status(200).json({
      success: true,
      data: {
        low_stock: lowStockRes.rows,
        expiring_soon: expiringRes.rows,
        in_maintenance: maintenanceRes.rows,
        total_alerts: lowStockRes.rows.length + expiringRes.rows.length + maintenanceRes.rows.length,
      },
    });
  } catch (error) {
    console.error('Error in getCriticalAlerts:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve critical inventory alerts.',
      error: error.message,
    });
  }
};

export default {
  getDashboardSummary,
  getAssetStatusDistribution,
  getCategoryBreakdown,
  getStoreAllocation,
  getRecentMovementsFeed,
  getRecentGRNsFeed,
  getCriticalAlerts,
};
