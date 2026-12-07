import pool from '../../config/database.js';

/**
 * 1. GET Grouped Stock (Display Function)
 * Grouped by item_id and item_varient_id with total stocks and batch-wise details.
 * Accepts hospital_id as query param.
 * Query params: hospital_id, store_id, category_id, subcategory_id, is_selling_item, search, status, page, limit
 */
export const getGroupedStock = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const {
      store_id,
      category_id,
      subcategory_id,
      is_selling_item,
      search,
      status, // 'all', 'in_stock', 'low_stock', 'out_of_stock'
      sort_by = 'item_name',
      sort_order = 'ASC',
      page,
      limit,
    } = req.query;

    const conditions = ['s.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    // Filter by destination store
    if (store_id && store_id !== 'all') {
      conditions.push(`s.store_id = $${paramIndex}`);
      params.push(parseInt(store_id, 10));
      paramIndex++;
    }

    // Filter by category
    if (category_id && category_id !== 'all') {
      conditions.push(`im.category_id = $${paramIndex}`);
      params.push(parseInt(category_id, 10));
      paramIndex++;
    }

    // Filter by subcategory
    if (subcategory_id && subcategory_id !== 'all') {
      conditions.push(`im.subcategory_id = $${paramIndex}`);
      params.push(parseInt(subcategory_id, 10));
      paramIndex++;
    }

    // Filter by is_selling_item
    if (is_selling_item !== undefined && is_selling_item !== 'all' && is_selling_item !== '') {
      const isSelling = is_selling_item === 'true' || is_selling_item === true || is_selling_item === '1';
      conditions.push(`s.is_selling_item = $${paramIndex}`);
      params.push(isSelling);
      paramIndex++;
    }

    // Search filter across item name, item code, barcode, variant name, sku, batch number, or GRN ID
    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      conditions.push(`(
        im.item_name ILIKE $${paramIndex} OR
        im.item_code ILIKE $${paramIndex} OR
        iv.varient_name ILIKE $${paramIndex} OR
        iv.varient_code ILIKE $${paramIndex} OR
        iv.sku_code ILIKE $${paramIndex} OR
        s.batch_no ILIKE $${paramIndex} OR
        s.grn_id ILIKE $${paramIndex}
      )`);
      params.push(searchTerm);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    // Having clause for stock status
    let havingClause = '';
    if (status === 'in_stock') {
      havingClause = 'HAVING COALESCE(SUM(s.quantity), 0) > 0';
    } else if (status === 'out_of_stock') {
      havingClause = 'HAVING COALESCE(SUM(s.quantity), 0) = 0';
    } else if (status === 'low_stock') {
      havingClause = 'HAVING COALESCE(SUM(s.quantity), 0) > 0 AND COALESCE(SUM(s.quantity), 0) <= 20';
    }

    // Sorting column mapping
    let sortColumn = 'im.item_name';
    if (sort_by === 'total_quantity') {
      sortColumn = 'total_stock_quantity';
    } else if (sort_by === 'varient_name') {
      sortColumn = 'iv.varient_name';
    } else if (sort_by === 'item_code') {
      sortColumn = 'im.item_code';
    }
    const sortDirection = sort_order.toUpperCase() === 'DESC' ? 'DESC' : 'ASC';

    // Main grouped stock query
    const stockQuery = `
      SELECT 
        s.item_id,
        im.item_name,
        im.item_code,
        im.hsn_code,
        im.description AS item_description,
        im.category_id,
        cat.category_name,
        im.subcategory_id,
        sub.subcategory_name,
        im.uom_id,
        uom.uom_name,
        uom.unit AS uom_unit,
        s.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        COALESCE(SUM(s.quantity), 0) AS total_stock_quantity,
        COUNT(DISTINCT s.batch_no) AS total_batches_count,
        COUNT(DISTINCT s.store_id) AS total_stores_count,
        BOOL_OR(COALESCE(s.is_selling_item, false)) AS is_selling_item,
        MIN(CASE WHEN s.selling_price IS NOT NULL AND s.selling_price > 0 THEN s.selling_price ELSE NULL END) AS min_selling_price,
        MAX(CASE WHEN s.selling_price IS NOT NULL AND s.selling_price > 0 THEN s.selling_price ELSE NULL END) AS max_selling_price,
        JSON_AGG(
          JSON_BUILD_OBJECT(
            'id', s.id,
            'stock_id', s.id,
            'store_id', s.store_id,
            'store_name', sm.store_name,
            'store_code', sm.store_code,
            'store_type', sm.store_type,
            'grn_id', s.grn_id,
            'batch_no', s.batch_no,
            'expiry_date', s.expiry_date,
            'quantity', s.quantity,
            'selling_price', s.selling_price,
            'is_selling_item', s.is_selling_item,
            'created_at', s.created_at,
            'updated_at', s.updated_at
          ) ORDER BY 
            CASE 
              WHEN s.expiry_date IS NOT NULL AND s.expiry_date != '' AND s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' 
              THEN s.expiry_date 
              ELSE '9999-12-31' 
            END ASC,
            s.id DESC
        ) AS batches
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      JOIN item_varient iv ON iv.id = s.item_varient_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN items_subcategory_master sub ON sub.subcategory_id = im.subcategory_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      LEFT JOIN store_master sm ON sm.store_id = s.store_id
      WHERE ${whereClause}
      GROUP BY 
        s.item_id,
        im.item_name,
        im.item_code,
        im.hsn_code,
        im.description,
        im.category_id,
        cat.category_name,
        im.subcategory_id,
        sub.subcategory_name,
        im.uom_id,
        uom.uom_name,
        uom.unit,
        s.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code
      ${havingClause}
      ORDER BY ${sortColumn} ${sortDirection}
    `;

    const result = await pool.query(stockQuery, params);
    const allRecords = result.rows;

    // Optional client/server pagination
    let paginatedRecords = allRecords;
    let pagination = null;

    if (page && limit) {
      const pageNum = Math.max(1, parseInt(page, 10));
      const limitNum = Math.max(1, parseInt(limit, 10));
      const totalRecords = allRecords.length;
      const startIndex = (pageNum - 1) * limitNum;
      paginatedRecords = allRecords.slice(startIndex, startIndex + limitNum);

      pagination = {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalRecords / limitNum) || 1,
      };
    }

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      count: paginatedRecords.length,
      total_grouped_records: allRecords.length,
      data: paginatedRecords,
      pagination: pagination || {
        total: allRecords.length,
        page: 1,
        limit: allRecords.length,
        totalPages: 1,
      },
    });
  } catch (error) {
    console.error('Error in getGroupedStock:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve grouped stock records',
      error: error.message,
    });
  }
};

/**
 * 2. GET Batch-Wise Stock for a specific Item and Variant
 * Query params: hospital_id, store_id
 */
export const getBatchesForItemVariant = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const { itemId, variantId } = req.params;
    const { store_id } = req.query;

    if (!itemId || !variantId) {
      return res.status(400).json({
        success: false,
        message: 'Item ID and Item Variant ID are required',
      });
    }

    const conditions = [
      's.hospital_id = $1',
      's.item_id = $2',
      's.item_varient_id = $3',
    ];
    const params = [hospital_id, parseInt(itemId, 10), parseInt(variantId, 10)];

    if (store_id && store_id !== 'all') {
      conditions.push('s.store_id = $4');
      params.push(parseInt(store_id, 10));
    }

    const batchesQuery = `
      SELECT 
        s.id AS stock_id,
        s.hospital_id,
        s.item_id,
        im.item_name,
        im.item_code,
        s.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        s.store_id,
        sm.store_name,
        sm.store_code,
        sm.store_type,
        s.grn_id,
        g.invoice_number,
        g.invoice AS invoice_file,
        s.batch_no,
        s.expiry_date,
        s.quantity,
        s.selling_price,
        s.is_selling_item,
        s.created_at,
        s.updated_at
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      JOIN item_varient iv ON iv.id = s.item_varient_id
      LEFT JOIN store_master sm ON sm.store_id = s.store_id
      LEFT JOIN grn g ON g.id = s.grn_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY 
        CASE 
          WHEN s.expiry_date IS NOT NULL AND s.expiry_date != '' AND s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}' 
          THEN s.expiry_date 
          ELSE '9999-12-31' 
        END ASC,
        s.id DESC;
    `;

    const result = await pool.query(batchesQuery, params);

    // Compute total quantity across batches for this variant
    const totalQuantity = result.rows.reduce((sum, b) => sum + (parseInt(b.quantity, 10) || 0), 0);

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      item_id: parseInt(itemId, 10),
      item_varient_id: parseInt(variantId, 10),
      total_quantity: totalQuantity,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error in getBatchesForItemVariant:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve batches for item variant',
      error: error.message,
    });
  }
};

/**
 * 3. GET High-Level Stock Metrics & Analytics
 * Query params: hospital_id, store_id
 */
export const getStockMetrics = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const { store_id } = req.query;

    const conditions = ['s.hospital_id = $1'];
    const params = [hospital_id];

    if (store_id && store_id !== 'all') {
      conditions.push('s.store_id = $2');
      params.push(parseInt(store_id, 10));
    }

    const whereClause = conditions.join(' AND ');

    const metricsQuery = `
      SELECT 
        COUNT(DISTINCT s.item_id) AS total_items,
        COUNT(DISTINCT s.item_varient_id) AS total_variants,
        COUNT(DISTINCT s.batch_no) AS total_batches,
        COUNT(DISTINCT s.store_id) AS active_stores_count,
        COALESCE(SUM(s.quantity), 0) AS total_stock_units,
        COALESCE(SUM(CASE WHEN s.is_selling_item = true THEN s.quantity ELSE 0 END), 0) AS total_selling_units,
        COALESCE(SUM(CASE WHEN s.is_selling_item = false OR s.is_selling_item IS NULL THEN s.quantity ELSE 0 END), 0) AS total_internal_units,
        COALESCE(SUM(CASE WHEN s.selling_price > 0 THEN (s.quantity * s.selling_price) ELSE 0 END), 0) AS estimated_stock_valuation,
        COUNT(DISTINCT CASE 
          WHEN s.expiry_date IS NOT NULL 
           AND s.expiry_date != '' 
           AND s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}'
           AND s.expiry_date::date < CURRENT_DATE 
          THEN s.id 
          ELSE NULL 
        END) AS expired_batches_count,
        COUNT(DISTINCT CASE 
          WHEN s.expiry_date IS NOT NULL 
           AND s.expiry_date != '' 
           AND s.expiry_date ~ '^\\d{4}-\\d{2}-\\d{2}'
           AND s.expiry_date::date >= CURRENT_DATE 
           AND s.expiry_date::date <= (CURRENT_DATE + INTERVAL '60 days')
          THEN s.id 
          ELSE NULL 
        END) AS expiring_soon_batches_count
      FROM stock s
      WHERE ${whereClause};
    `;

    const result = await pool.query(metricsQuery, params);
    const metrics = result.rows[0];

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      data: {
        total_items: parseInt(metrics.total_items, 10) || 0,
        total_variants: parseInt(metrics.total_variants, 10) || 0,
        total_batches: parseInt(metrics.total_batches, 10) || 0,
        active_stores_count: parseInt(metrics.active_stores_count, 10) || 0,
        total_stock_units: parseInt(metrics.total_stock_units, 10) || 0,
        total_selling_units: parseInt(metrics.total_selling_units, 10) || 0,
        total_internal_units: parseInt(metrics.total_internal_units, 10) || 0,
        estimated_stock_valuation: parseInt(metrics.estimated_stock_valuation, 10) || 0,
        expired_batches_count: parseInt(metrics.expired_batches_count, 10) || 0,
        expiring_soon_batches_count: parseInt(metrics.expiring_soon_batches_count, 10) || 0,
      },
    });
  } catch (error) {
    console.error('Error in getStockMetrics:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve stock metrics',
      error: error.message,
    });
  }
};

/**
 * 4. GET All Stock Batches (Flat list for ledger / batch audit)
 * Query params: hospital_id, store_id, search, is_selling_item, page, limit
 */
export const getAllBatches = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const { store_id, search, is_selling_item, page = 1, limit = 50 } = req.query;

    const conditions = ['s.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (store_id && store_id !== 'all') {
      conditions.push(`s.store_id = $${paramIndex}`);
      params.push(parseInt(store_id, 10));
      paramIndex++;
    }

    if (is_selling_item !== undefined && is_selling_item !== 'all' && is_selling_item !== '') {
      const isSelling = is_selling_item === 'true' || is_selling_item === true || is_selling_item === '1';
      conditions.push(`s.is_selling_item = $${paramIndex}`);
      params.push(isSelling);
      paramIndex++;
    }

    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      conditions.push(`(
        im.item_name ILIKE $${paramIndex} OR
        im.item_code ILIKE $${paramIndex} OR
        iv.varient_name ILIKE $${paramIndex} OR
        iv.sku_code ILIKE $${paramIndex} OR
        s.batch_no ILIKE $${paramIndex} OR
        s.grn_id ILIKE $${paramIndex}
      )`);
      params.push(searchTerm);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');
    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const offset = (pageNum - 1) * limitNum;

    // Count query
    const countRes = await pool.query(
      `SELECT COUNT(*) FROM stock s 
       JOIN item_master im ON im.item_id = s.item_id 
       JOIN item_varient iv ON iv.id = s.item_varient_id 
       WHERE ${whereClause}`,
      params
    );
    const totalRecords = parseInt(countRes.rows[0].count, 10);

    const query = `
      SELECT 
        s.id AS stock_id,
        s.hospital_id,
        s.item_id,
        im.item_name,
        im.item_code,
        im.category_id,
        cat.category_name,
        s.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        s.store_id,
        sm.store_name,
        sm.store_code,
        s.grn_id,
        s.batch_no,
        s.expiry_date,
        s.quantity,
        s.selling_price,
        s.is_selling_item,
        s.created_at,
        s.updated_at
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      JOIN item_varient iv ON iv.id = s.item_varient_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN store_master sm ON sm.store_id = s.store_id
      WHERE ${whereClause}
      ORDER BY s.id DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1};
    `;

    params.push(limitNum, offset);
    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalRecords / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error in getAllBatches:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve stock batches',
      error: error.message,
    });
  }
};

/**
 * 5. Update / Adjust Batch Stock Quantity or Selling Price
 */
export const updateStockBatch = async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity, selling_price, is_selling_item } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Stock ID is required',
      });
    }

    const updates = [];
    const params = [parseInt(id, 10)];
    let paramIndex = 2;

    if (quantity !== undefined) {
      if (isNaN(quantity) || parseInt(quantity, 10) < 0) {
        return res.status(400).json({
          success: false,
          message: 'Quantity must be a positive integer',
        });
      }
      updates.push(`quantity = $${paramIndex}`);
      params.push(parseInt(quantity, 10));
      paramIndex++;
    }

    if (selling_price !== undefined) {
      const price = selling_price === null || selling_price === '' ? null : parseInt(selling_price, 10);
      updates.push(`selling_price = $${paramIndex}`);
      params.push(price);
      paramIndex++;
    }

    if (is_selling_item !== undefined) {
      const isSelling = is_selling_item === true || is_selling_item === 'true' || is_selling_item === 1;
      updates.push(`is_selling_item = $${paramIndex}`);
      params.push(isSelling);
      paramIndex++;
    }

    if (updates.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No fields provided for update',
      });
    }

    updates.push('updated_at = NOW()');

    const updateQuery = `
      UPDATE stock 
      SET ${updates.join(', ')}
      WHERE id = $1
      RETURNING *;
    `;

    const result = await pool.query(updateQuery, params);

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Stock record not found',
      });
    }

    return res.status(200).json({
      success: true,
      message: 'Stock record updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error in updateStockBatch:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update stock record',
      error: error.message,
    });
  }
};
