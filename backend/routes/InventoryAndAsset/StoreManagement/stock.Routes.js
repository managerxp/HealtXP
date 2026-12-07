import express from 'express';
import {
  getGroupedStock,
  getBatchesForItemVariant,
  getStockMetrics,
  getAllBatches,
  updateStockBatch,
} from '../../../controllers/InventoryAndAssets/stock.Controller.js';

const router = express.Router();

/**
 * Stock Management Routes
 * Base URL: /api/stock
 */

// 1. GET Stock Metrics & KPIs (hospital_id as query param)
router.get('/metrics', getStockMetrics);

// 2. GET Flat Batch Ledger / All Batches
router.get('/batches', getAllBatches);

// 3. GET Batch-wise Stock for specific Item & Variant
router.get('/item/:itemId/variant/:variantId/batches', getBatchesForItemVariant);

// 4. Update / Adjust Stock Batch Quantity or Selling Price
router.put('/:id', updateStockBatch);

// 5. GET Grouped Stock (Grouped by item_id and item_varient_id with batches)
// Placed last so specific subpaths match first
router.get('/', getGroupedStock);

export default router;
