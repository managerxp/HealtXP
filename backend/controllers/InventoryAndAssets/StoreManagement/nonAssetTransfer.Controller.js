import pool from '../../../config/database.js';

/**
 * Controller for Non-Asset Store-to-Store Transfers and Movement History
 *
 * Supports:
 * 1. Raising inter-store transfer requests for non-asset items
 * 2. Approving requests (executing atomic stock deduction at source store & addition at destination store)
 * 3. Rejecting requests
 * 4. Audit ledger of all movements across stores
 * 5. Checking non-asset available stock by store
 * 6. High-level KPIs and metrics
 */

// Helper: Generate unique transfer number (e.g. NAT-20261026-0001)
const generateTransferNumber = async (client, hospital_id) => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `NAT-${dateStr}`;

  const seqQuery = `
    SELECT COUNT(*)::int AS count 
    FROM non_asset_transfers 
    WHERE hospital_id = $1 AND transfer_number LIKE $2
  `;
  const res = await client.query(seqQuery, [hospital_id, `${prefix}%`]);
  const nextSeq = (res.rows[0].count || 0) + 1;
  const padded = String(nextSeq).padStart(4, '0');
  return `${prefix}-${padded}`;
};

/**
 * 1. GET Non-Asset Stock Available in a Store (for picking when raising a transfer)
 * Query: hospital_id, category_id, search
 */
export const getAvailableSourceStock = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const { store_id } = req.params;
    const { category_id, search } = req.query;

    if (!store_id) {
      return res.status(400).json({
        success: false,
        message: 'Source store ID is required',
      });
    }

    const conditions = [
      's.hospital_id = $1',
      's.store_id = $2',
      's.quantity > 0',
      '(im.is_asset = FALSE OR im.is_asset IS NULL)', // Non-asset only!
    ];
    const params = [hospital_id, parseInt(store_id, 10)];
    let paramIndex = 3;

    if (category_id && category_id !== 'all') {
      conditions.push(`im.category_id = $${paramIndex}`);
      params.push(parseInt(category_id, 10));
      paramIndex++;
    }

    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      conditions.push(`(
        im.item_name ILIKE $${paramIndex} OR
        im.item_code ILIKE $${paramIndex} OR
        iv.varient_name ILIKE $${paramIndex} OR
        iv.sku_code ILIKE $${paramIndex} OR
        s.batch_no ILIKE $${paramIndex}
      )`);
      params.push(searchTerm);
      paramIndex++;
    }

    const query = `
      SELECT 
        s.id AS stock_id,
        s.item_id,
        im.item_name,
        im.item_code,
        im.hsn_code,
        im.description AS item_description,
        im.category_id,
        cat.category_name,
        im.uom_id,
        uom.uom_name,
        uom.unit AS uom_unit,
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
        s.quantity AS available_quantity,
        s.selling_price,
        s.is_selling_item
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      JOIN item_varient iv ON iv.id = s.item_varient_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      LEFT JOIN store_master sm ON sm.store_id = s.store_id
      WHERE ${conditions.join(' AND ')}
      ORDER BY im.item_name ASC, iv.varient_name ASC, s.expiry_date ASC, s.id DESC
    `;

    const result = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      store_id: parseInt(store_id, 10),
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error('Error in getAvailableSourceStock:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve available non-asset stock',
      error: error.message,
    });
  }
};

/**
 * 2. GET Transfer Requests (with filtering, pagination, and item breakdowns)
 * Query: hospital_id, status, from_store_id, to_store_id, date_from, date_to, search, page, limit
 */
export const getTransferRequests = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const {
      status, // 'all', 'PENDING', 'APPROVED', 'REJECTED'
      from_store_id,
      to_store_id,
      date_from,
      date_to,
      search,
      page = 1,
      limit = 20,
      sortBy = 'requested_at',
      sortOrder = 'DESC',
    } = req.query;

    const conditions = ['t.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (status && status !== 'all') {
      conditions.push(`t.status = $${paramIndex}`);
      params.push(status.trim().toUpperCase());
      paramIndex++;
    }

    if (from_store_id && from_store_id !== 'all') {
      conditions.push(`t.from_store_id = $${paramIndex}`);
      params.push(parseInt(from_store_id, 10));
      paramIndex++;
    }

    if (to_store_id && to_store_id !== 'all') {
      conditions.push(`t.to_store_id = $${paramIndex}`);
      params.push(parseInt(to_store_id, 10));
      paramIndex++;
    }

    if (date_from) {
      conditions.push(`t.requested_at >= $${paramIndex}::timestamp`);
      params.push(`${date_from} 00:00:00`);
      paramIndex++;
    }

    if (date_to) {
      conditions.push(`t.requested_at <= $${paramIndex}::timestamp`);
      params.push(`${date_to} 23:59:59`);
      paramIndex++;
    }

    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      conditions.push(`(
        t.transfer_number ILIKE $${paramIndex} OR
        t.request_reason ILIKE $${paramIndex} OR
        t.requested_by_name ILIKE $${paramIndex} OR
        t.approved_by_name ILIKE $${paramIndex} OR
        fs.store_name ILIKE $${paramIndex} OR
        ts.store_name ILIKE $${paramIndex}
      )`);
      params.push(searchTerm);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    // Count total records
    const countQuery = `
      SELECT COUNT(*)::int AS total 
      FROM non_asset_transfers t
      LEFT JOIN store_master fs ON fs.store_id = t.from_store_id
      LEFT JOIN store_master ts ON ts.store_id = t.to_store_id
      WHERE ${whereClause}
    `;
    const countRes = await pool.query(countQuery, params);
    const totalRecords = countRes.rows[0].total || 0;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const offset = (pageNum - 1) * limitNum;

    // Allowed sort columns
    const allowedSortColumns = {
      requested_at: 't.requested_at',
      transfer_number: 't.transfer_number',
      status: 't.status',
      from_store_name: 'fs.store_name',
      to_store_name: 'ts.store_name',
    };
    const sortCol = allowedSortColumns[sortBy] || 't.requested_at';
    const sortDir = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const dataQuery = `
      SELECT 
        t.id,
        t.id AS transfer_id,
        t.transfer_number,
        t.hospital_id,
        t.from_store_id,
        fs.store_name AS from_store_name,
        fs.store_code AS from_store_code,
        fs.store_type AS from_store_type,
        t.to_store_id,
        ts.store_name AS to_store_name,
        ts.store_code AS to_store_code,
        ts.store_type AS to_store_type,
        t.status,
        t.request_reason,
        t.rejection_reason,
        t.requested_by,
        t.requested_by_name,
        t.approved_by,
        t.approved_by_name,
        t.requested_at,
        t.actioned_at,
        t.created_at,
        t.updated_at,
        COALESCE(
          JSON_AGG(
            JSON_BUILD_OBJECT(
              'item_transfer_id', ti.id,
              'item_id', ti.item_id,
              'item_name', im.item_name,
              'item_code', im.item_code,
              'category_name', cat.category_name,
              'uom_name', uom.uom_name,
              'item_varient_id', ti.item_varient_id,
              'varient_name', iv.varient_name,
              'varient_code', iv.varient_code,
              'sku_code', iv.sku_code,
              'pack_size', iv.pack_size,
              'batch_no', ti.batch_no,
              'expiry_date', ti.expiry_date,
              'requested_quantity', ti.requested_quantity,
              'transferred_quantity', ti.transferred_quantity,
              'unit_price', ti.unit_price,
              'selling_price', ti.selling_price,
              'source_stock_id', ti.source_stock_id,
              'destination_stock_id', ti.destination_stock_id,
              'status', ti.status
            )
          ) FILTER (WHERE ti.id IS NOT NULL),
          '[]'::json
        ) AS items,
        COUNT(ti.id)::int AS total_items_count,
        COALESCE(SUM(ti.requested_quantity), 0)::int AS total_requested_quantity,
        COALESCE(SUM(ti.transferred_quantity), 0)::int AS total_transferred_quantity
      FROM non_asset_transfers t
      LEFT JOIN store_master fs ON fs.store_id = t.from_store_id
      LEFT JOIN store_master ts ON ts.store_id = t.to_store_id
      LEFT JOIN non_asset_transfer_items ti ON ti.transfer_id = t.id
      LEFT JOIN item_master im ON im.item_id = ti.item_id
      LEFT JOIN item_varient iv ON iv.id = ti.item_varient_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      WHERE ${whereClause}
      GROUP BY t.id, fs.store_name, fs.store_code, fs.store_type, ts.store_name, ts.store_code, ts.store_type
      ORDER BY ${sortCol} ${sortDir}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limitNum, offset);
    const result = await pool.query(dataQuery, params);

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      count: result.rows.length,
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalRecords / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error in getTransferRequests:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve transfer requests',
      error: error.message,
    });
  }
};

/**
 * 3. GET Single Transfer Request by ID (with full items and history log)
 */
export const getTransferRequestById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Transfer ID is required',
      });
    }

    const requestQuery = `
      SELECT 
        t.id,
        t.id AS transfer_id,
        t.transfer_number,
        t.hospital_id,
        t.from_store_id,
        fs.store_name AS from_store_name,
        fs.store_code AS from_store_code,
        t.to_store_id,
        ts.store_name AS to_store_name,
        ts.store_code AS to_store_code,
        t.status,
        t.request_reason,
        t.rejection_reason,
        t.requested_by,
        t.requested_by_name,
        t.approved_by,
        t.approved_by_name,
        t.requested_at,
        t.actioned_at,
        t.created_at,
        t.updated_at
      FROM non_asset_transfers t
      LEFT JOIN store_master fs ON fs.store_id = t.from_store_id
      LEFT JOIN store_master ts ON ts.store_id = t.to_store_id
      WHERE t.id = $1
    `;
    const requestRes = await pool.query(requestQuery, [parseInt(id, 10)]);

    if (requestRes.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transfer request not found',
      });
    }

    const transfer = requestRes.rows[0];

    // Fetch items
    const itemsQuery = `
      SELECT 
        ti.id AS item_transfer_id,
        ti.transfer_id,
        ti.item_id,
        im.item_name,
        im.item_code,
        im.hsn_code,
        cat.category_name,
        uom.uom_name,
        uom.unit AS uom_unit,
        ti.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        ti.source_stock_id,
        ti.destination_stock_id,
        ti.batch_no,
        ti.expiry_date,
        ti.requested_quantity,
        ti.transferred_quantity,
        ti.unit_price,
        ti.selling_price,
        ti.status,
        ti.created_at,
        ti.updated_at
      FROM non_asset_transfer_items ti
      JOIN item_master im ON im.item_id = ti.item_id
      JOIN item_varient iv ON iv.id = ti.item_varient_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      WHERE ti.transfer_id = $1
      ORDER BY ti.id ASC
    `;
    const itemsRes = await pool.query(itemsQuery, [parseInt(id, 10)]);
    transfer.items = itemsRes.rows;

    // Fetch movement history for this transfer
    const historyQuery = `
      SELECT 
        h.movement_id,
        h.transfer_id,
        h.transfer_number,
        h.item_id,
        im.item_name,
        im.item_code,
        h.item_varient_id,
        iv.varient_name,
        h.batch_no,
        h.expiry_date,
        h.quantity,
        h.movement_type,
        h.action,
        h.performed_by_id,
        h.performed_by_name,
        h.remarks,
        h.created_at
      FROM non_asset_movement_history h
      LEFT JOIN item_master im ON im.item_id = h.item_id
      LEFT JOIN item_varient iv ON iv.id = h.item_varient_id
      WHERE h.transfer_id = $1
      ORDER BY h.movement_id ASC
    `;
    const historyRes = await pool.query(historyQuery, [parseInt(id, 10)]);
    transfer.history = historyRes.rows;

    return res.status(200).json({
      success: true,
      data: transfer,
    });
  } catch (error) {
    console.error('Error in getTransferRequestById:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve transfer request details',
      error: error.message,
    });
  }
};

/**
 * 4. CREATE / RAISE a Non-Asset Transfer Request
 * Body: {
 *   hospital_id,
 *   from_store_id,
 *   to_store_id,
 *   request_reason,
 *   requested_by,
 *   requested_by_name,
 *   items: [
 *     { item_id, item_varient_id, source_stock_id, batch_no, expiry_date, requested_quantity, selling_price }
 *   ]
 * }
 */
export const createTransferRequest = async (req, res) => {
  const client = await pool.connect();
  try {
    const hospital_id = req.body.hospital_id || (req.user && req.user.hospital_id) || 1;
    const {
      from_store_id,
      to_store_id,
      request_reason,
      requested_by,
      requested_by_name,
      items,
    } = req.body;

    // Validations
    if (!from_store_id || !to_store_id) {
      return res.status(400).json({
        success: false,
        message: 'Source store (from_store_id) and destination store (to_store_id) are required',
      });
    }

    if (parseInt(from_store_id, 10) === parseInt(to_store_id, 10)) {
      return res.status(400).json({
        success: false,
        message: 'Source store and destination store must be different',
      });
    }

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one item must be included in the transfer request',
      });
    }

    await client.query('BEGIN');

    // 1. Generate unique transfer number
    const transferNumber = await generateTransferNumber(client, hospital_id);

    // 2. Validate non-asset items and available stock at source store
    for (const item of items) {
      const { item_id, item_varient_id, batch_no, requested_quantity } = item;

      if (!item_id || !item_varient_id || !batch_no) {
        throw new Error('Each item must specify item_id, item_varient_id, and batch_no');
      }

      const reqQty = parseInt(requested_quantity, 10);
      if (isNaN(reqQty) || reqQty <= 0) {
        throw new Error(`Requested quantity for item ${item_id} must be greater than 0`);
      }

      // Check item is non-asset
      const itemMasterCheck = await client.query(
        'SELECT item_id, item_name, is_asset FROM item_master WHERE item_id = $1',
        [parseInt(item_id, 10)]
      );
      if (itemMasterCheck.rows.length === 0) {
        throw new Error(`Item with ID ${item_id} not found in item_master`);
      }
      if (itemMasterCheck.rows[0].is_asset === true) {
        throw new Error(
          `Item "${itemMasterCheck.rows[0].item_name}" is designated as an Asset. Non-asset transfer only permits consumable / non-asset items.`
        );
      }

      // Check current source store stock for this batch
      const stockCheck = await client.query(
        `SELECT id, quantity, expiry_date, selling_price, grn_id, is_selling_item 
         FROM stock 
         WHERE store_id = $1 AND item_id = $2 AND item_varient_id = $3 AND batch_no = $4`,
        [parseInt(from_store_id, 10), parseInt(item_id, 10), parseInt(item_varient_id, 10), batch_no]
      );

      if (stockCheck.rows.length === 0) {
        throw new Error(
          `Batch "${batch_no}" for item "${itemMasterCheck.rows[0].item_name}" does not exist in the source store`
        );
      }

      const availableQty = parseInt(stockCheck.rows[0].quantity, 10) || 0;
      if (availableQty < reqQty) {
        throw new Error(
          `Insufficient stock in source store for item "${itemMasterCheck.rows[0].item_name}" (Batch ${batch_no}). Available: ${availableQty}, Requested: ${reqQty}`
        );
      }

      // Attach stock record details
      item._source_stock_id = stockCheck.rows[0].id;
      item._expiry_date = stockCheck.rows[0].expiry_date || item.expiry_date || null;
      item._selling_price = stockCheck.rows[0].selling_price || item.selling_price || 0;
    }

    // 3. Insert Master Transfer Request
    const insertTransferQuery = `
      INSERT INTO non_asset_transfers (
        transfer_number,
        hospital_id,
        from_store_id,
        to_store_id,
        status,
        request_reason,
        requested_by,
        requested_by_name,
        requested_at,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, 'PENDING', $5, $6, $7, NOW(), NOW(), NOW())
      RETURNING *
    `;
    const requesterName = requested_by_name || (req.user && (req.user.name || req.user.username)) || 'Store User';
    const requesterId = requested_by || (req.user && req.user.id) || null;

    const transferRes = await client.query(insertTransferQuery, [
      transferNumber,
      hospital_id,
      parseInt(from_store_id, 10),
      parseInt(to_store_id, 10),
      request_reason || null,
      requesterId,
      requesterName,
    ]);
    const createdTransfer = transferRes.rows[0];

    // 4. Insert Transfer Items & Movement History Logs
    const insertedItems = [];
    for (const item of items) {
      const insertItemQuery = `
        INSERT INTO non_asset_transfer_items (
          transfer_id,
          item_id,
          item_varient_id,
          source_stock_id,
          batch_no,
          expiry_date,
          requested_quantity,
          transferred_quantity,
          unit_price,
          selling_price,
          status,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, 0, $8, $9, 'PENDING', NOW(), NOW())
        RETURNING *
      `;
      const itemRes = await client.query(insertItemQuery, [
        createdTransfer.id,
        parseInt(item.item_id, 10),
        parseInt(item.item_varient_id, 10),
        item._source_stock_id,
        item.batch_no,
        item._expiry_date,
        parseInt(item.requested_quantity, 10),
        item.unit_price || 0,
        item._selling_price || 0,
      ]);
      insertedItems.push(itemRes.rows[0]);

      // Log movement history: action = 'REQUEST_RAISED'
      const historyLogQuery = `
        INSERT INTO non_asset_movement_history (
          transfer_id,
          transfer_number,
          hospital_id,
          item_id,
          item_varient_id,
          from_store_id,
          to_store_id,
          batch_no,
          expiry_date,
          quantity,
          movement_type,
          action,
          performed_by_id,
          performed_by_name,
          remarks,
          created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'INTER_STORE_TRANSFER', 'REQUEST_RAISED', $11, $12, $13, NOW())
      `;
      await client.query(historyLogQuery, [
        createdTransfer.id,
        transferNumber,
        hospital_id,
        parseInt(item.item_id, 10),
        parseInt(item.item_varient_id, 10),
        parseInt(from_store_id, 10),
        parseInt(to_store_id, 10),
        item.batch_no,
        item._expiry_date,
        parseInt(item.requested_quantity, 10),
        requesterId,
        requesterName,
        request_reason || 'Transfer request initiated',
      ]);
    }

    await client.query('COMMIT');

    createdTransfer.items = insertedItems;

    return res.status(201).json({
      success: true,
      message: `Transfer request ${transferNumber} raised successfully. Awaiting approval.`,
      data: createdTransfer,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in createTransferRequest:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to create transfer request',
    });
  } finally {
    client.release();
  }
};

/**
 * 5. APPROVE a Transfer Request
 * Workflow:
 * - Checks that status is 'PENDING'
 * - Atomically deducts quantity from source store's stock row
 * - Checks or inserts destination store's stock row and adds transferred quantity
 * - Updates transfer request & items status to 'APPROVED'
 * - Writes audit entries to non_asset_movement_history ('APPROVED_AND_TRANSFERRED')
 */
export const approveTransferRequest = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { approved_by, approved_by_name, approval_remarks } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Transfer ID is required',
      });
    }

    await client.query('BEGIN');

    // 1. Lock and fetch transfer request
    const transferQuery = `
      SELECT * 
      FROM non_asset_transfers 
      WHERE id = $1 
      FOR UPDATE
    `;
    const transferRes = await client.query(transferQuery, [parseInt(id, 10)]);

    if (transferRes.rows.length === 0) {
      throw new Error('Transfer request not found');
    }

    const transfer = transferRes.rows[0];

    if (transfer.status !== 'PENDING') {
      throw new Error(`Transfer request is already ${transfer.status}. Only PENDING requests can be approved.`);
    }

    // 2. Fetch all items for this transfer
    const itemsQuery = `
      SELECT ti.*, im.item_name 
      FROM non_asset_transfer_items ti
      JOIN item_master im ON im.item_id = ti.item_id
      WHERE ti.transfer_id = $1
      FOR UPDATE
    `;
    const itemsRes = await client.query(itemsQuery, [transfer.id]);
    const items = itemsRes.rows;

    if (items.length === 0) {
      throw new Error('No items found associated with this transfer request');
    }

    const approverName = approved_by_name || (req.user && (req.user.name || req.user.username)) || 'Store Approver';
    const approverId = approved_by || (req.user && req.user.id) || null;

    // 3. Process each item: transfer stock between stores
    for (const item of items) {
      const transferQty = parseInt(item.requested_quantity, 10);

      // Lock source stock row
      const sourceStockQuery = `
        SELECT * 
        FROM stock 
        WHERE store_id = $1 AND item_id = $2 AND item_varient_id = $3 AND batch_no = $4 
        FOR UPDATE
      `;
      const sourceStockRes = await client.query(sourceStockQuery, [
        transfer.from_store_id,
        item.item_id,
        item.item_varient_id,
        item.batch_no,
      ]);

      if (sourceStockRes.rows.length === 0) {
        throw new Error(
          `Stock batch "${item.batch_no}" for item "${item.item_name}" not found in source store ID ${transfer.from_store_id}`
        );
      }

      const sourceStock = sourceStockRes.rows[0];
      const availableQty = parseInt(sourceStock.quantity, 10) || 0;

      if (availableQty < transferQty) {
        throw new Error(
          `Cannot approve: Insufficient stock for item "${item.item_name}" (Batch ${item.batch_no}) in source store. Available: ${availableQty}, Required: ${transferQty}`
        );
      }

      // Deduct from source store
      const deductSourceQuery = `
        UPDATE stock 
        SET quantity = quantity - $1, updated_at = NOW() 
        WHERE id = $2 
        RETURNING quantity
      `;
      await client.query(deductSourceQuery, [transferQty, sourceStock.id]);

      // Check destination store for existing batch
      const destStockQuery = `
        SELECT id, quantity 
        FROM stock 
        WHERE store_id = $1 AND item_id = $2 AND item_varient_id = $3 AND batch_no = $4 
        FOR UPDATE
      `;
      const destStockRes = await client.query(destStockQuery, [
        transfer.to_store_id,
        item.item_id,
        item.item_varient_id,
        item.batch_no,
      ]);

      let destinationStockId = null;

      if (destStockRes.rows.length > 0) {
        // Increment quantity in destination store
        destinationStockId = destStockRes.rows[0].id;
        const addDestQuery = `
          UPDATE stock 
          SET quantity = quantity + $1, updated_at = NOW() 
          WHERE id = $2 
          RETURNING id
        `;
        await client.query(addDestQuery, [transferQty, destinationStockId]);
      } else {
        // Calculate integer selling price safely for the destination stock record
        const isSellingItem = Boolean(
          sourceStock.is_selling_item === true ||
          sourceStock.is_selling_item === 'true' ||
          sourceStock.is_selling_item === 1
        );

        let destSellingPrice = null;
        const candidatePrice = (sourceStock.selling_price !== null && sourceStock.selling_price !== undefined && sourceStock.selling_price !== '')
          ? sourceStock.selling_price
          : item.selling_price;

        if (candidatePrice !== null && candidatePrice !== undefined && candidatePrice !== '') {
          const parsedPrice = Math.round(Number(candidatePrice));
          if (!isNaN(parsedPrice)) {
            if (parsedPrice > 0) {
              destSellingPrice = parsedPrice;
            } else if (parsedPrice === 0 && isSellingItem) {
              destSellingPrice = 0;
            }
          }
        }

        // Insert new row for destination store
        const insertDestQuery = `
          INSERT INTO stock (
            hospital_id,
            item_id,
            item_varient_id,
            store_id,
            grn_id,
            batch_no,
            expiry_date,
            selling_price,
            quantity,
            is_selling_item,
            created_at,
            updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
          RETURNING id
        `;
        const insertDestRes = await client.query(insertDestQuery, [
          parseInt(transfer.hospital_id, 10),
          parseInt(item.item_id, 10),
          parseInt(item.item_varient_id, 10),
          parseInt(transfer.to_store_id, 10),
          sourceStock.grn_id || null,
          item.batch_no,
          item.expiry_date || sourceStock.expiry_date || null,
          destSellingPrice,
          transferQty,
          isSellingItem,
        ]);
        destinationStockId = insertDestRes.rows[0].id;
      }

      // Update transfer item record
      const updateItemQuery = `
        UPDATE non_asset_transfer_items 
        SET 
          transferred_quantity = $1,
          destination_stock_id = $2,
          status = 'TRANSFERRED',
          updated_at = NOW() 
        WHERE id = $3
      `;
      await client.query(updateItemQuery, [transferQty, destinationStockId, item.id]);

      // Record movement history audit log
      const historyLogQuery = `
        INSERT INTO non_asset_movement_history (
          transfer_id,
          transfer_number,
          hospital_id,
          item_id,
          item_varient_id,
          from_store_id,
          to_store_id,
          batch_no,
          expiry_date,
          quantity,
          movement_type,
          action,
          performed_by_id,
          performed_by_name,
          remarks,
          created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'INTER_STORE_TRANSFER', 'APPROVED_AND_TRANSFERRED', $11, $12, $13, NOW())
      `;
      await client.query(historyLogQuery, [
        transfer.id,
        transfer.transfer_number,
        transfer.hospital_id,
        item.item_id,
        item.item_varient_id,
        transfer.from_store_id,
        transfer.to_store_id,
        item.batch_no,
        item.expiry_date,
        transferQty,
        approverId,
        approverName,
        approval_remarks || 'Transfer request approved and stock transferred successfully',
      ]);
    }

    // 4. Update master transfer record
    const updateTransferQuery = `
      UPDATE non_asset_transfers 
      SET 
        status = 'APPROVED',
        approved_by = $1,
        approved_by_name = $2,
        actioned_at = NOW(),
        updated_at = NOW() 
      WHERE id = $3 
      RETURNING *
    `;
    const updatedTransferRes = await client.query(updateTransferQuery, [
      approverId,
      approverName,
      transfer.id,
    ]);

    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: `Transfer request ${transfer.transfer_number} approved and stock moved successfully between stores.`,
      data: updatedTransferRes.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in approveTransferRequest:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to approve transfer request',
    });
  } finally {
    client.release();
  }
};

/**
 * 6. REJECT a Transfer Request
 * Body: { rejection_reason, approved_by, approved_by_name }
 */
export const rejectTransferRequest = async (req, res) => {
  const client = await pool.connect();
  try {
    const { id } = req.params;
    const { rejection_reason, approved_by, approved_by_name } = req.body;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'Transfer ID is required',
      });
    }

    if (!rejection_reason || rejection_reason.trim() === '') {
      return res.status(400).json({
        success: false,
        message: 'Rejection reason is required',
      });
    }

    await client.query('BEGIN');

    const transferQuery = `
      SELECT * FROM non_asset_transfers 
      WHERE id = $1 
      FOR UPDATE
    `;
    const transferRes = await client.query(transferQuery, [parseInt(id, 10)]);

    if (transferRes.rows.length === 0) {
      throw new Error('Transfer request not found');
    }

    const transfer = transferRes.rows[0];

    if (transfer.status !== 'PENDING') {
      throw new Error(`Transfer request is already ${transfer.status}. Only PENDING requests can be rejected.`);
    }

    const rejecterName = approved_by_name || (req.user && (req.user.name || req.user.username)) || 'Store Approver';
    const rejecterId = approved_by || (req.user && req.user.id) || null;

    // Update items to REJECTED
    await client.query(
      `UPDATE non_asset_transfer_items SET status = 'REJECTED', updated_at = NOW() WHERE transfer_id = $1`,
      [transfer.id]
    );

    // Update master transfer
    const updateTransferQuery = `
      UPDATE non_asset_transfers 
      SET 
        status = 'REJECTED',
        rejection_reason = $1,
        approved_by = $2,
        approved_by_name = $3,
        actioned_at = NOW(),
        updated_at = NOW() 
      WHERE id = $4 
      RETURNING *
    `;
    const updatedTransferRes = await client.query(updateTransferQuery, [
      rejection_reason.trim(),
      rejecterId,
      rejecterName,
      transfer.id,
    ]);

    // Fetch items to write history
    const itemsRes = await client.query(
      `SELECT * FROM non_asset_transfer_items WHERE transfer_id = $1`,
      [transfer.id]
    );

    for (const item of itemsRes.rows) {
      const historyLogQuery = `
        INSERT INTO non_asset_movement_history (
          transfer_id,
          transfer_number,
          hospital_id,
          item_id,
          item_varient_id,
          from_store_id,
          to_store_id,
          batch_no,
          expiry_date,
          quantity,
          movement_type,
          action,
          performed_by_id,
          performed_by_name,
          remarks,
          created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'INTER_STORE_TRANSFER', 'REQUEST_REJECTED', $11, $12, $13, NOW())
      `;
      await client.query(historyLogQuery, [
        transfer.id,
        transfer.transfer_number,
        transfer.hospital_id,
        item.item_id,
        item.item_varient_id,
        transfer.from_store_id,
        transfer.to_store_id,
        item.batch_no,
        item.expiry_date,
        item.requested_quantity,
        rejecterId,
        rejecterName,
        `Rejected: ${rejection_reason}`,
      ]);
    }

    await client.query('COMMIT');

    return res.status(200).json({
      success: true,
      message: `Transfer request ${transfer.transfer_number} rejected.`,
      data: updatedTransferRes.rows[0],
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error in rejectTransferRequest:', error);
    return res.status(400).json({
      success: false,
      message: error.message || 'Failed to reject transfer request',
    });
  } finally {
    client.release();
  }
};

/**
 * 7. GET Movement History Ledger
 * Returns chronological ledger of all non-asset item movements across stores
 * Query: hospital_id, action, from_store_id, to_store_id, item_id, date_from, date_to, search, page, limit
 */
export const getMovementHistory = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const {
      action, // 'all', 'REQUEST_RAISED', 'APPROVED_AND_TRANSFERRED', 'REQUEST_REJECTED'
      from_store_id,
      to_store_id,
      item_id,
      date_from,
      date_to,
      search,
      page = 1,
      limit = 25,
      sortOrder = 'DESC',
    } = req.query;

    const conditions = ['h.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (action && action !== 'all') {
      conditions.push(`h.action = $${paramIndex}`);
      params.push(action.trim());
      paramIndex++;
    }

    if (from_store_id && from_store_id !== 'all') {
      conditions.push(`h.from_store_id = $${paramIndex}`);
      params.push(parseInt(from_store_id, 10));
      paramIndex++;
    }

    if (to_store_id && to_store_id !== 'all') {
      conditions.push(`h.to_store_id = $${paramIndex}`);
      params.push(parseInt(to_store_id, 10));
      paramIndex++;
    }

    if (item_id && item_id !== 'all') {
      conditions.push(`h.item_id = $${paramIndex}`);
      params.push(parseInt(item_id, 10));
      paramIndex++;
    }

    if (date_from) {
      conditions.push(`h.created_at >= $${paramIndex}::timestamp`);
      params.push(`${date_from} 00:00:00`);
      paramIndex++;
    }

    if (date_to) {
      conditions.push(`h.created_at <= $${paramIndex}::timestamp`);
      params.push(`${date_to} 23:59:59`);
      paramIndex++;
    }

    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      conditions.push(`(
        h.transfer_number ILIKE $${paramIndex} OR
        im.item_name ILIKE $${paramIndex} OR
        im.item_code ILIKE $${paramIndex} OR
        iv.varient_name ILIKE $${paramIndex} OR
        h.batch_no ILIKE $${paramIndex} OR
        h.performed_by_name ILIKE $${paramIndex} OR
        fs.store_name ILIKE $${paramIndex} OR
        ts.store_name ILIKE $${paramIndex} OR
        h.remarks ILIKE $${paramIndex}
      )`);
      params.push(searchTerm);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    // Count total records
    const countQuery = `
      SELECT COUNT(*)::int AS total 
      FROM non_asset_movement_history h
      JOIN item_master im ON im.item_id = h.item_id
      JOIN item_varient iv ON iv.id = h.item_varient_id
      LEFT JOIN store_master fs ON fs.store_id = h.from_store_id
      LEFT JOIN store_master ts ON ts.store_id = h.to_store_id
      WHERE ${whereClause}
    `;
    const countRes = await pool.query(countQuery, params);
    const totalRecords = countRes.rows[0].total || 0;

    const pageNum = Math.max(1, parseInt(page, 10));
    const limitNum = Math.max(1, parseInt(limit, 10));
    const offset = (pageNum - 1) * limitNum;
    const sortDir = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    const dataQuery = `
      SELECT 
        h.movement_id,
        h.transfer_id,
        h.transfer_number,
        h.hospital_id,
        h.item_id,
        im.item_name,
        im.item_code,
        cat.category_name,
        uom.uom_name,
        uom.unit AS uom_unit,
        h.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        h.from_store_id,
        fs.store_name AS from_store_name,
        fs.store_code AS from_store_code,
        h.to_store_id,
        ts.store_name AS to_store_name,
        ts.store_code AS to_store_code,
        h.batch_no,
        h.expiry_date,
        h.quantity,
        h.movement_type,
        h.action,
        h.performed_by_id,
        h.performed_by_name,
        h.remarks,
        h.created_at
      FROM non_asset_movement_history h
      JOIN item_master im ON im.item_id = h.item_id
      JOIN item_varient iv ON iv.id = h.item_varient_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN uom_master uom ON uom.uom_id = im.uom_id
      LEFT JOIN store_master fs ON fs.store_id = h.from_store_id
      LEFT JOIN store_master ts ON ts.store_id = h.to_store_id
      WHERE ${whereClause}
      ORDER BY h.movement_id ${sortDir}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;

    params.push(limitNum, offset);
    const result = await pool.query(dataQuery, params);

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      count: result.rows.length,
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalRecords / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error in getMovementHistory:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve movement history',
      error: error.message,
    });
  }
};

/**
 * 8. GET High-Level Transfer Metrics & Analytics
 * Query: hospital_id, store_id
 */
export const getTransferMetrics = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || (req.user && req.user.hospital_id) || 1;
    const { store_id } = req.query;

    const conditions = ['t.hospital_id = $1'];
    const params = [hospital_id];

    if (store_id && store_id !== 'all') {
      conditions.push('(t.from_store_id = $2 OR t.to_store_id = $2)');
      params.push(parseInt(store_id, 10));
    }

    const whereClause = conditions.join(' AND ');

    const metricsQuery = `
      SELECT 
        COUNT(*)::int AS total_requests,
        COUNT(CASE WHEN t.status = 'PENDING' THEN 1 END)::int AS pending_requests,
        COUNT(CASE WHEN t.status = 'APPROVED' THEN 1 END)::int AS approved_requests,
        COUNT(CASE WHEN t.status = 'REJECTED' THEN 1 END)::int AS rejected_requests,
        COALESCE(
          (SELECT SUM(ti.transferred_quantity)::int 
           FROM non_asset_transfer_items ti 
           JOIN non_asset_transfers nt ON nt.id = ti.transfer_id 
           WHERE nt.status = 'APPROVED' AND nt.hospital_id = $1),
          0
        ) AS total_units_transferred,
        COALESCE(
          (SELECT COUNT(DISTINCT ti.item_id)::int 
           FROM non_asset_transfer_items ti 
           JOIN non_asset_transfers nt ON nt.id = ti.transfer_id 
           WHERE nt.status = 'APPROVED' AND nt.hospital_id = $1),
          0
        ) AS total_unique_items_moved
      FROM non_asset_transfers t
      WHERE ${whereClause}
    `;

    const result = await pool.query(metricsQuery, params);
    const metrics = result.rows[0] || {};

    return res.status(200).json({
      success: true,
      hospital_id: parseInt(hospital_id, 10),
      data: {
        total_requests: metrics.total_requests || 0,
        pending_requests: metrics.pending_requests || 0,
        approved_requests: metrics.approved_requests || 0,
        rejected_requests: metrics.rejected_requests || 0,
        total_units_transferred: metrics.total_units_transferred || 0,
        total_unique_items_moved: metrics.total_unique_items_moved || 0,
      },
    });
  } catch (error) {
    console.error('Error in getTransferMetrics:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve transfer metrics',
      error: error.message,
    });
  }
};
