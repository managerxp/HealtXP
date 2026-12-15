import pool from '../../../config/database.js';
import { postGRNPurchaseVoucher } from '../../../services/accounting/accountingEngine.service.js';

/**
 * Helper: Generate next sequential GRN ID (format: GRN-YYYYMMDD-XXXX)
 */
export const generateGRNId = async (hospitalId, client = pool) => {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const prefix = `GRN-${hospitalId}-${dateStr}-`;

  const query = `
    SELECT id FROM grn
    WHERE hospital_id = $1 AND id LIKE $2
    ORDER BY id DESC
    LIMIT 1;
  `;
  const result = await client.query(query, [hospitalId, `${prefix}%`]);

  let seq = 1;
  if (result.rows.length > 0) {
    const lastId = result.rows[0].id;
    const parts = lastId.split('-');
    const lastNum = parseInt(parts[parts.length - 1], 10);
    if (!isNaN(lastNum)) {
      seq = lastNum + 1;
    }
  }
  return `${prefix}${String(seq).padStart(4, '0')}`;
};

/**
 * Helper: Generate next sequential Asset Codes for a given Item Code
 * Format: AST-{ITEM_CODE}-{XXXX} (e.g. AST-MED01-0001)
 * Configurable via `asset_code_settings` or defaults.
 */
export const generateAssetCodes = async (hospitalId, itemCode, count = 1, client = pool) => {
  let prefix = 'AST';
  let padding = 4;
  let includeItemCode = true;

  try {
    const settingsRes = await client.query(
      `SELECT prefix, include_item_code, seq_padding 
       FROM asset_code_settings 
       WHERE hospital_id = $1`,
      [hospitalId]
    );
    if (settingsRes.rows.length > 0) {
      const s = settingsRes.rows[0];
      if (s.prefix) prefix = s.prefix.trim();
      if (s.seq_padding) padding = parseInt(s.seq_padding, 10) || 4;
      if (s.include_item_code !== undefined && s.include_item_code !== null) {
        includeItemCode = Boolean(s.include_item_code);
      }
    }
  } catch (e) {
    // Fall back to standard defaults if settings query fails
  }

  const cleanItemCode = (itemCode || '').trim().toUpperCase();
  const codePrefix = includeItemCode && cleanItemCode ? `${prefix}-${cleanItemCode}-` : `${prefix}-`;

  const query = `
    SELECT asset_code 
    FROM assets
    WHERE hospital_id = $1 AND asset_code LIKE $2
    ORDER BY asset_id DESC
    LIMIT 200;
  `;
  const result = await client.query(query, [hospitalId, `${codePrefix}%`]);

  let maxSeq = 0;
  for (const row of result.rows) {
    const val = row.asset_code;
    const suffix = val.slice(codePrefix.length);
    const num = parseInt(suffix, 10);
    if (!isNaN(num) && num > maxSeq) {
      maxSeq = num;
    }
  }

  const codes = [];
  for (let k = 1; k <= count; k++) {
    const nextSeq = maxSeq + k;
    codes.push(`${codePrefix}${String(nextSeq).padStart(padding, '0')}`);
  }

  return codes;
};

/**
 * GET Asset Code Settings for a hospital
 */
export const getAssetCodeSettings = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || req.user?.hospital_id || 1;
    const result = await pool.query(
      `SELECT id, hospital_id, prefix, include_item_code, seq_padding, current_seq, created_at, updated_at
       FROM asset_code_settings
       WHERE hospital_id = $1`,
      [hospital_id]
    );

    if (result.rows.length === 0) {
      return res.status(200).json({
        success: true,
        data: {
          hospital_id,
          prefix: 'AST',
          include_item_code: true,
          seq_padding: 4,
          sample_format: 'AST-{ITEM_CODE}-0001',
        },
      });
    }

    const row = result.rows[0];
    return res.status(200).json({
      success: true,
      data: {
        ...row,
        sample_format: `${row.prefix}-${row.include_item_code ? '{ITEM_CODE}-' : ''}${'0'.repeat(Math.max(1, (row.seq_padding || 4) - 1))}1`,
      },
    });
  } catch (error) {
    console.error('Error fetching asset code settings:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch asset code settings',
      error: error.message,
    });
  }
};

/**
 * UPDATE/UPSERT Asset Code Settings for a hospital
 */
export const updateAssetCodeSettings = async (req, res) => {
  try {
    const hospital_id = req.body.hospital_id || req.user?.hospital_id || 1;
    const { prefix = 'AST', include_item_code = true, seq_padding = 4 } = req.body;

    const query = `
      INSERT INTO asset_code_settings (
        hospital_id, prefix, include_item_code, seq_padding, updated_at
      ) VALUES ($1, $2, $3, $4, NOW())
      ON CONFLICT (hospital_id) DO UPDATE SET
        prefix = EXCLUDED.prefix,
        include_item_code = EXCLUDED.include_item_code,
        seq_padding = EXCLUDED.seq_padding,
        updated_at = NOW()
      RETURNING *;
    `;

    const result = await pool.query(query, [
      hospital_id,
      String(prefix).trim().toUpperCase(),
      Boolean(include_item_code),
      Math.max(2, Math.min(10, parseInt(seq_padding, 10) || 4)),
    ]);

    return res.status(200).json({
      success: true,
      message: 'Asset code settings updated successfully',
      data: result.rows[0],
    });
  } catch (error) {
    console.error('Error updating asset code settings:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update asset code settings',
      error: error.message,
    });
  }
};

/**
 * 1. GET Next GRN Number Endpoint
 */
export const getNextGRNNumber = async (req, res) => {
  try {
    const hospital_id = req.query.hospital_id || req.body.hospital_id || 1;
    const nextNumber = await generateGRNId(hospital_id);
    return res.status(200).json({
      success: true,
      data: nextNumber,
    });
  } catch (error) {
    console.error('Error generating GRN number:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate GRN number',
      error: error.message,
    });
  }                                                                                                                                                                  
};

/**
 * 2. GET Variant Specifications (existing values or template definition)
 */
export const getVariantSpecifications = async (req, res) => {
  try {
    const { varientId } = req.params;
    const hospital_id = req.query.hospital_id || 1;

    if (!varientId) {
      return res.status(400).json({
        success: false,
        message: 'Item Variant ID is required',
      });
    }

    // Check if variant exists
    const variantCheck = await pool.query(
      `SELECT v.id, v.item_id, v.varient_name, v.varient_code, v.pack_size, v.sku_code,
              im.item_name, im.item_code
       FROM item_varient v
       JOIN item_master im ON im.item_id = v.item_id
       WHERE v.id = $1`,
      [varientId]
    );

    if (variantCheck.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Item Variant not found',
      });
    }

    // Check if specifications values exist
    const specsQuery = `
      SELECT 
        sv.id,
        sv.template_id,
        st.template_name,
        sv.parameter_id,
        p.parameter_name,
        p.parameter_unit,
        p.description AS parameter_description,
        sv.value
      FROM item_specfication_values sv
      LEFT JOIN item_specfication_template st ON st.id = sv.template_id
      LEFT JOIN items_specfications_parameter p ON p.id = sv.parameter_id
      WHERE sv.item_varient_id = $1 AND sv.hospital_id = $2
      ORDER BY sv.id ASC;
    `;

    const specsResult = await pool.query(specsQuery, [varientId, hospital_id]);
    const hasExistingSpecs = specsResult.rows.length > 0;

    return res.status(200).json({
      success: true,
      data: {
        variant: variantCheck.rows[0],
        hasExistingSpecs,
        template_id: hasExistingSpecs ? specsResult.rows[0].template_id : null,
        template_name: hasExistingSpecs ? specsResult.rows[0].template_name : null,
        specifications: specsResult.rows,
      },
    });
  } catch (error) {
    console.error('Error fetching variant specifications:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch variant specifications',
      error: error.message,
    });
  }
};

/**
 * 3. CREATE Goods Receipt Note (GRN) with Line Items, Stock Calculation, and Variant Specifications
 */
export const createGRN = async (req, res) => {
  const client = await pool.connect();

  try {
    const {
      id: customId,
      hospital_id,
      vendor_id,
      store_id, // Destination store where items enter stock
      invoice_number,
      invoice_date,
      grn_date,
    } = req.body;

    // Support uploaded invoice file or path
    const invoice = req.file
      ? `/uploads/invoices/${req.file.filename}`
      : req.body.invoice && String(req.body.invoice).trim()
      ? String(req.body.invoice).trim()
      : null;

    // Support parsed items or JSON string from multipart/form-data
    let items = req.body.items;
    if (typeof items === 'string') {
      try {
        items = JSON.parse(items);
      } catch (e) {
        items = [];
      }
    }

    // Basic Validations
    if (!hospital_id) {
      return res.status(400).json({
        success: false,
        message: 'Hospital ID is required',
      });
    }

    if (!vendor_id) {
      return res.status(400).json({
        success: false,
        message: 'Vendor is required',
      });
    }

    if (!store_id) {
      return res.status(400).json({
        success: false,
        message: 'Destination Store is required to allocate stock',
      });
    }

    if (!invoice_number || !invoice_number.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Invoice Number is required',
      });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'At least one item must be added to the GRN',
      });
    }

    await client.query('BEGIN');

    // Validate Vendor
    const vendorCheck = await client.query(
      'SELECT vendor_id, vendor_name FROM vendor_master WHERE vendor_id = $1 AND hospital_id = $2',
      [vendor_id, hospital_id]
    );
    if (vendorCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Vendor not found for this hospital',
      });
    }

    // Validate Store
    const storeCheck = await client.query(
      'SELECT store_id, store_name FROM store_master WHERE store_id = $1 AND hospital_id = $2',
      [store_id, hospital_id]
    );
    if (storeCheck.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({
        success: false,
        message: 'Destination store not found for this hospital',
      });
    }

    // Determine GRN ID
    let grnId = customId && customId.trim() ? customId.trim() : null;
    if (!grnId) {
      grnId = await generateGRNId(hospital_id, client);
    }

    // Check uniqueness of GRN ID
    const grnIdCheck = await client.query(
      'SELECT id FROM grn WHERE id = $1',
      [grnId]
    );
    if (grnIdCheck.rows.length > 0) {
      await client.query('ROLLBACK');
      return res.status(400).json({
        success: false,
        message: `GRN ID "${grnId}" already exists. Please choose a unique ID or leave empty to auto-generate.`,
      });
    }

    // Insert into `grn` table
    const insertGRNQuery = `
      INSERT INTO grn (
        id,
        hospital_id,
        vendor_id,
        invoice_number,
        invoice_date,
        invoice,
        grn_date,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, NOW(), NOW())
      RETURNING *;
    `;
    const grnResult = await client.query(insertGRNQuery, [
      grnId,
      hospital_id,
      vendor_id,
      invoice_number.trim(),
      invoice_date || new Date(),
      invoice || null,
      grn_date || new Date(),
    ]);

    const createdGRN = grnResult.rows[0];
    const createdItems = [];
    const createdStockRecords = [];
    const createdAssets = [];
    let totalStockUnitsAdded = 0;

    // Process each line item
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const item_id = parseInt(item.item_id, 10);
      const item_varient_id = parseInt(item.item_varient_id, 10);
      const packQuantity = parseInt(item.quantity, 10);
      const batch_no = item.batch_no ? String(item.batch_no).trim() : '';
      const expiry_date = item.expiry_date ? String(item.expiry_date).trim() : null;

      if (!item_id) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Item Master is missing for row ${i + 1}`,
        });
      }

      if (!item_varient_id) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Item Variant is required for row ${i + 1}`,
        });
      }

      if (isNaN(packQuantity) || packQuantity <= 0) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Quantity must be greater than 0 for item row ${i + 1}`,
        });
      }

      if (!batch_no) {
        await client.query('ROLLBACK');
        return res.status(400).json({
          success: false,
          message: `Batch number is required for item row ${i + 1}`,
        });
      }

      // Fetch item master details to check is_asset and get item_code
      const itemMasterQuery = await client.query(
        `SELECT item_id, item_code, item_name, is_asset, is_issueable
         FROM item_master
         WHERE item_id = $1 AND hospital_id = $2`,
        [item_id, hospital_id]
      );

      if (itemMasterQuery.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: `Item Master #${item_id} not found for this hospital at row ${i + 1}`,
        });
      }

      const itemMaster = itemMasterQuery.rows[0];
      const isAsset = itemMaster.is_asset === true || itemMaster.is_asset === 'true' || itemMaster.is_asset === 1;

      // Fetch variant pack_size from database
      const variantQuery = await client.query(
        `SELECT id, item_id, varient_name, pack_size, sku_code
         FROM item_varient
         WHERE id = $1 AND item_id = $2`,
        [item_varient_id, item_id]
      );

      if (variantQuery.rows.length === 0) {
        await client.query('ROLLBACK');
        return res.status(404).json({
          success: false,
          message: `Item Variant #${item_varient_id} does not match Item Master #${item_id} at row ${i + 1}`,
        });
      }

      const variant = variantQuery.rows[0];
      const packSize = parseInt(variant.pack_size, 10) || 1;

      // ── Calculated Units to Add to Stock: Pack Quantity * Pack Size ──
      const stockUnits = packQuantity * packSize;
      totalStockUnitsAdded += stockUnits;

      // Handle Pricing
      const unitPrice = parseInt(item.unit_price, 10) || 0;
      const isSellingItem = item.is_selling_item === true || item.is_selling_item === 'true' || item.is_selling_item === 1;
      const sellingPrice = isSellingItem && item.selling_price ? parseInt(item.selling_price, 10) : null;

      // 1. Insert into `grn_items`
      const insertGrnItemQuery = `
        INSERT INTO grn_items (
          grn_id,
          item_id,
          item_varient_id,
          unit_price,
          quantity,
          batch_no,
          expiry_date,
          is_selling_item,
          selling_price,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW(), NOW())
        RETURNING *;
      `;
      const grnItemRes = await client.query(insertGrnItemQuery, [
        grnId,
        item_id,
        item_varient_id,
        unitPrice,
        packQuantity,
        batch_no,
        expiry_date,
        isSellingItem,
        sellingPrice,
      ]);
      const createdItem = grnItemRes.rows[0];

      // 2. Insert into `stock` table
      const insertStockQuery = `
        INSERT INTO stock (
          hospital_id,
          item_id,
          item_varient_id,
          store_id,
          grn_id,
          batch_no,
          expiry_date,
          selling_price,
          is_selling_item,
          quantity,
          created_at,
          updated_at
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NOW(), NOW())
        RETURNING *;
      `;
      const stockRes = await client.query(insertStockQuery, [
        hospital_id,
        item_id,
        item_varient_id,
        store_id,
        grnId,
        batch_no,
        expiry_date,
        sellingPrice,
        isSellingItem,
        stockUnits,
      ]);

      // 3. Handle Assets: If item is flagged as an asset, generate individual records in `assets` table
      const itemAssets = [];
      if (isAsset) {
        let providedSerialNumbers = [];
        if (Array.isArray(item.serial_numbers)) {
          providedSerialNumbers = item.serial_numbers;
        } else if (typeof item.serial_numbers === 'string' && item.serial_numbers.trim()) {
          providedSerialNumbers = item.serial_numbers.split(',').map((s) => s.trim());
        } else if (item.serial_number && String(item.serial_number).trim()) {
          providedSerialNumbers = [String(item.serial_number).trim()];
        }

        const generatedCodes = await generateAssetCodes(
          hospital_id,
          itemMaster.item_code,
          stockUnits,
          client
        );

        for (let unitIdx = 0; unitIdx < stockUnits; unitIdx++) {
          const assetCode = generatedCodes[unitIdx];
          const serialNo = providedSerialNumbers[unitIdx] || (stockUnits === 1 && item.serial_number ? String(item.serial_number).trim() : null);

          const insertAssetQuery = `
            INSERT INTO assets (
              hospital_id,
              item_id,
              item_varient_id,
              variant_id,
              grn_id,
              grn_item_id,
              store_id,
              asset_code,
              batch_no,
              serial_number,
              unit_price,
              status,
              created_by,
              created_at,
              updated_at
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, NOW(), NOW())
            RETURNING *;
          `;

          const assetRes = await client.query(insertAssetQuery, [
            hospital_id,
            item_id,
            item_varient_id,
            item_varient_id,
            grnId,
            createdItem.id,
            store_id,
            assetCode,
            batch_no,
            serialNo,
            unitPrice,
            'IN_STORE',
            req.user?.id || req.body.created_by || null,
          ]);

          itemAssets.push(assetRes.rows[0]);
          createdAssets.push(assetRes.rows[0]);
        }
      }

      createdItems.push({
        ...createdItem,
        item_code: itemMaster.item_code,
        item_name: itemMaster.item_name,
        is_asset: isAsset,
        varient_name: variant.varient_name,
        pack_size: packSize,
        sku_code: variant.sku_code,
        stock_units: stockUnits,
        unit_price: unitPrice,
        is_selling_item: isSellingItem,
        selling_price: sellingPrice,
        assets: itemAssets,
      });
      createdStockRecords.push(stockRes.rows[0]);

      // 3. Handle Item Specifications
      // If template_id and specifications array are supplied, save them into `item_specfication_values`
      if (item.template_id && Array.isArray(item.specifications) && item.specifications.length > 0) {
        const template_id = parseInt(item.template_id, 10);

        for (const spec of item.specifications) {
          const parameter_id = parseInt(spec.parameter_id, 10);
          const value = spec.value ? String(spec.value).trim() : '';

          if (parameter_id && value) {
            // Check if existing value exists for (hospital_id, item_varient_id, parameter_id)
            const existingSpecQuery = `
              SELECT id FROM item_specfication_values
              WHERE hospital_id = $1 AND item_varient_id = $2 AND parameter_id = $3
            `;
            const existingSpecRes = await client.query(existingSpecQuery, [
              hospital_id,
              item_varient_id,
              parameter_id,
            ]);

            if (existingSpecRes.rows.length > 0) {
              // Update existing specification value
              await client.query(
                `UPDATE item_specfication_values
                 SET value = $1, template_id = $2, updated_at = NOW()
                 WHERE id = $3`,
                [value, template_id, existingSpecRes.rows[0].id]
              );
            } else {
              // Insert new specification value
              await client.query(
                `INSERT INTO item_specfication_values (
                   hospital_id,
                   template_id,
                   parameter_id,
                   item_varient_id,
                   value,
                   created_at,
                   updated_at
                 ) VALUES ($1, $2, $3, $4, $5, NOW(), NOW())`,
                [hospital_id, template_id, parameter_id, item_varient_id, value]
              );
            }
          }
        }
      }
    }

    // Accounting Integration: Recognize Credit Purchase Voucher for GRN
    const grnTotalAmount = createdItems.reduce(
      (sum, it) => sum + Number(it.quantity || 0) * Number(it.unit_price || 0),
      0
    );
    if (grnTotalAmount > 0) {
      await postGRNPurchaseVoucher(client, {
        hospitalId: hospital_id,
        grnId,
        vendorId: vendor_id,
        invoiceNumber: invoice_number.trim(),
        invoiceDate: invoice_date,
        grnDate: grn_date,
        totalAmount: grnTotalAmount,
        createdBy: req.user?.id || req.body.created_by || null,
      });
    }

    await client.query('COMMIT');

    return res.status(201).json({
      success: true,
      message: `GRN "${grnId}" created successfully with ${createdItems.length} items (${totalStockUnitsAdded} total units allocated to stock${createdAssets.length > 0 ? `, ${createdAssets.length} asset records generated` : ''}).`,
      data: {
        grn: createdGRN,
        items: createdItems,
        assets: createdAssets,
        total_items: createdItems.length,
        total_stock_units: totalStockUnitsAdded,
        total_assets_created: createdAssets.length,
        store_id,
        store_name: storeCheck.rows[0].store_name,
        vendor_name: vendorCheck.rows[0].vendor_name,
      },
    });
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error creating GRN:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create GRN',
      error: error.message,
    });
  } finally {
    client.release();
  }
};

/**
 * 4. GET All GRNs (Paginated, Searchable, Filterable)
 */
export const getGRNs = async (req, res) => {
  try {
    const {
      hospital_id = 1,
      vendor_id,
      store_id,
      search,
      startDate,
      endDate,
      page = 1,
      limit = 10,
      sortBy = 'grn_date',
      sortOrder = 'DESC',
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ['g.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (vendor_id && vendor_id !== 'all') {
      conditions.push(`g.vendor_id = $${paramIndex}`);
      params.push(vendor_id);
      paramIndex++;
    }

    if (store_id && store_id !== 'all') {
      conditions.push(`EXISTS (
        SELECT 1 FROM stock s WHERE s.grn_id = g.id AND s.store_id = $${paramIndex}
      )`);
      params.push(store_id);
      paramIndex++;
    }

    if (search && search.trim()) {
      conditions.push(`(
        g.id ILIKE $${paramIndex} OR
        g.invoice_number ILIKE $${paramIndex} OR
        vm.vendor_name ILIKE $${paramIndex} OR
        vm.company_name ILIKE $${paramIndex}
      )`);
      params.push(`%${search.trim()}%`);
      paramIndex++;
    }

    if (startDate) {
      conditions.push(`g.grn_date >= $${paramIndex}`);
      params.push(startDate);
      paramIndex++;
    }

    if (endDate) {
      conditions.push(`g.grn_date <= $${paramIndex}`);
      params.push(endDate);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    // Allowed sort columns
    const allowedSortColumns = {
      id: 'g.id',
      grn_date: 'g.grn_date',
      invoice_number: 'g.invoice_number',
      invoice_date: 'g.invoice_date',
      created_at: 'g.created_at',
      vendor_name: 'vm.vendor_name',
    };
    const sortCol = allowedSortColumns[sortBy] || 'g.grn_date';
    const sortDir = sortOrder.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';

    // Count query
    const countQuery = `
      SELECT COUNT(DISTINCT g.id) AS total
      FROM grn g
      JOIN vendor_master vm ON vm.vendor_id = g.vendor_id
      WHERE ${whereClause};
    `;
    const countResult = await pool.query(countQuery, params);
    const totalRecords = parseInt(countResult.rows[0]?.total || 0, 10);

    // Data query with aggregated item & stock metrics
    const dataQuery = `
      SELECT 
        g.id,
        g.hospital_id,
        g.vendor_id,
        vm.vendor_name,
        vm.vendor_code,
        vm.company_name,
        g.invoice_number,
        g.invoice_date,
        g.invoice,
        g.grn_date,
        g.created_at,
        g.updated_at,
        COUNT(DISTINCT gi.id) AS total_items,
        COALESCE(SUM(gi.quantity), 0) AS total_pack_quantity,
        COALESCE((
          SELECT COUNT(*) FROM assets a WHERE a.grn_id = g.id
        ), 0) AS total_assets,
        COALESCE((
          SELECT SUM(s.quantity) FROM stock s WHERE s.grn_id = g.id
        ), 0) AS total_stock_units,
        COALESCE((
          SELECT sm.store_name 
          FROM stock s 
          JOIN store_master sm ON sm.store_id = s.store_id 
          WHERE s.grn_id = g.id 
          LIMIT 1
        ), 'Not Assigned') AS destination_store_name,
        COALESCE((
          SELECT s.store_id 
          FROM stock s 
          WHERE s.grn_id = g.id 
          LIMIT 1
        ), NULL) AS destination_store_id
      FROM grn g
      JOIN vendor_master vm ON vm.vendor_id = g.vendor_id
      LEFT JOIN grn_items gi ON gi.grn_id = g.id
      WHERE ${whereClause}
      GROUP BY g.id, vm.vendor_id, vm.vendor_name, vm.vendor_code, vm.company_name
      ORDER BY ${sortCol} ${sortDir}
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1};
    `;

    params.push(limitNum, offset);
    const dataResult = await pool.query(dataQuery, params);

    return res.status(200).json({
      success: true,
      data: dataResult.rows,
      pagination: {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalRecords / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error fetching GRNs:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch GRN list',
      error: error.message,
    });
  }
};

/**
 * 5. GET GRN By ID (Complete Details)
 */
export const getGRNById = async (req, res) => {
  try {
    const { id } = req.params;
    const hospital_id = req.query.hospital_id || 1;

    if (!id) {
      return res.status(400).json({
        success: false,
        message: 'GRN ID is required',
      });
    }

    // 1. Fetch GRN header
    const grnQuery = `
      SELECT 
        g.id,
        g.hospital_id,
        g.vendor_id,
        vm.vendor_name,
        vm.vendor_code,
        vm.company_name,
        vm.contact_number AS vendor_contact,
        vm.email AS vendor_email,
        vm.address AS vendor_address,
        g.invoice_number,
        g.invoice_date,
        g.invoice,
        g.grn_date,
        g.created_at,
        g.updated_at
      FROM grn g
      JOIN vendor_master vm ON vm.vendor_id = g.vendor_id
      WHERE g.id = $1 AND g.hospital_id = $2;
    `;
    const grnResult = await pool.query(grnQuery, [id, hospital_id]);

    if (grnResult.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'GRN not found',
      });
    }

    const grnData = grnResult.rows[0];

    // 2. Fetch destination store from stock
    const storeInfoQuery = `
      SELECT DISTINCT s.store_id, sm.store_name, sm.store_code, sm.store_type
      FROM stock s
      JOIN store_master sm ON sm.store_id = s.store_id
      WHERE s.grn_id = $1
      LIMIT 1;
    `;
    const storeResult = await pool.query(storeInfoQuery, [id]);
    const storeInfo = storeResult.rows[0] || null;

    // 3. Fetch Line Items with variant details and calculated stock units
    const itemsQuery = `
      SELECT 
        gi.id,
        gi.grn_id,
        gi.item_id,
        im.item_name,
        im.item_code,
        im.hsn_code,
        im.category_id,
        cat.category_name,
        im.subcategory_id,
        sub.subcategory_name,
        gi.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        gi.unit_price,
        gi.is_selling_item,
        gi.selling_price,
        gi.quantity AS pack_quantity,
        (gi.quantity * iv.pack_size) AS total_stock_units,
        (gi.quantity * gi.unit_price) AS total_item_cost,
        gi.batch_no,
        gi.expiry_date,
        gi.created_at
      FROM grn_items gi
      JOIN item_master im ON im.item_id = gi.item_id
      JOIN item_varient iv ON iv.id = gi.item_varient_id
      LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
      LEFT JOIN items_subcategory_master sub ON sub.subcategory_id = im.subcategory_id
      WHERE gi.grn_id = $1
      ORDER BY gi.id ASC;
    `;
    const itemsResult = await pool.query(itemsQuery, [id]);

    // 4. Fetch specifications for all variants present in this GRN
    const variantIds = [...new Set(itemsResult.rows.map((r) => r.item_varient_id))];
    let specsMap = {};

    if (variantIds.length > 0) {
      const specsQuery = `
        SELECT 
          sv.id,
          sv.item_varient_id,
          sv.template_id,
          st.template_name,
          sv.parameter_id,
          p.parameter_name,
          p.parameter_unit,
          sv.value
        FROM item_specfication_values sv
        LEFT JOIN item_specfication_template st ON st.id = sv.template_id
        LEFT JOIN items_specfications_parameter p ON p.id = sv.parameter_id
        WHERE sv.item_varient_id = ANY($1::int[]) AND sv.hospital_id = $2
        ORDER BY sv.id ASC;
      `;
      const specsRes = await pool.query(specsQuery, [variantIds, hospital_id]);

      specsRes.rows.forEach((sp) => {
        if (!specsMap[sp.item_varient_id]) {
          specsMap[sp.item_varient_id] = [];
        }
        specsMap[sp.item_varient_id].push(sp);
      });
    }

    // 5. Fetch Assets created for this GRN (if any)
    const assetsQuery = `
      SELECT 
        a.asset_id,
        a.hospital_id,
        a.item_id,
        a.item_varient_id,
        a.grn_id,
        a.grn_item_id,
        a.store_id,
        a.asset_code,
        a.batch_no,
        a.serial_number,
        a.unit_price,
        a.status,
        a.created_at
      FROM assets a
      WHERE a.grn_id = $1 AND a.hospital_id = $2
      ORDER BY a.asset_id ASC;
    `;
    const assetsRes = await pool.query(assetsQuery, [id, hospital_id]);
    const grnAssets = assetsRes.rows || [];

    // Attach specifications and assets to items
    const enrichedItems = itemsResult.rows.map((item) => ({
      ...item,
      specifications: specsMap[item.item_varient_id] || [],
      assets: grnAssets.filter((ast) => ast.grn_item_id === item.id),
    }));

    return res.status(200).json({
      success: true,
      data: {
        ...grnData,
        store: storeInfo,
        items: enrichedItems,
        assets: grnAssets,
        total_items: enrichedItems.length,
        total_assets: grnAssets.length,
        total_stock_units: enrichedItems.reduce(
          (sum, it) => sum + (parseInt(it.total_stock_units, 10) || 0),
          0
        ),
      },
    });
  } catch (error) {
    console.error('Error fetching GRN by ID:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch GRN details',
      error: error.message,
    });
  }
};

/**
 * 6. GET Stock Inventory List (Filtered by store, item, variant, search)
 */
export const getStockInventory = async (req, res) => {
  try {
    const {
      hospital_id = 1,
      store_id,
      item_id,
      item_varient_id,
      search,
      page = 1,
      limit = 10,
    } = req.query;

    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.max(1, Math.min(100, parseInt(limit, 10) || 10));
    const offset = (pageNum - 1) * limitNum;

    const conditions = ['s.hospital_id = $1'];
    const params = [hospital_id];
    let paramIndex = 2;

    if (store_id && store_id !== 'all') {
      conditions.push(`s.store_id = $${paramIndex}`);
      params.push(store_id);
      paramIndex++;
    }

    if (item_id && item_id !== 'all') {
      conditions.push(`s.item_id = $${paramIndex}`);
      params.push(item_id);
      paramIndex++;
    }

    if (item_varient_id && item_varient_id !== 'all') {
      conditions.push(`s.item_varient_id = $${paramIndex}`);
      params.push(item_varient_id);
      paramIndex++;
    }

    if (search && search.trim()) {
      conditions.push(`(
        im.item_name ILIKE $${paramIndex} OR
        im.item_code ILIKE $${paramIndex} OR
        iv.varient_name ILIKE $${paramIndex} OR
        iv.sku_code ILIKE $${paramIndex} OR
        s.batch_no ILIKE $${paramIndex} OR
        s.grn_id ILIKE $${paramIndex}
      )`);
      params.push(`%${search.trim()}%`);
      paramIndex++;
    }

    const whereClause = conditions.join(' AND ');

    const countQuery = `
      SELECT COUNT(*) AS total
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      JOIN item_varient iv ON iv.id = s.item_varient_id
      JOIN store_master sm ON sm.store_id = s.store_id
      WHERE ${whereClause};
    `;
    const countResult = await pool.query(countQuery, params);
    const totalRecords = parseInt(countResult.rows[0]?.total || 0, 10);

    const dataQuery = `
      SELECT 
        s.id,
        s.hospital_id,
        s.item_id,
        im.item_name,
        im.item_code,
        im.hsn_code,
        s.item_varient_id,
        iv.varient_name,
        iv.varient_code,
        iv.pack_size,
        iv.sku_code,
        s.store_id,
        sm.store_name,
        s.grn_id,
        s.batch_no,
        s.expiry_date,
        s.selling_price,
        s.is_selling_item,
        s.quantity,
        s.created_at,
        s.updated_at
      FROM stock s
      JOIN item_master im ON im.item_id = s.item_id
      JOIN item_varient iv ON iv.id = s.item_varient_id
      JOIN store_master sm ON sm.store_id = s.store_id
      WHERE ${whereClause}
      ORDER BY s.id DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1};
    `;

    params.push(limitNum, offset);
    const dataResult = await pool.query(dataQuery, params);

    return res.status(200).json({
      success: true,
      data: dataResult.rows,
      pagination: {
        total: totalRecords,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(totalRecords / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error fetching stock inventory:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to fetch stock inventory',
      error: error.message,
    });
  }
};
