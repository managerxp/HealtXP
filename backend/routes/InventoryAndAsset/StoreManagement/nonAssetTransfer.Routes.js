import express from 'express';
import {
  getTransferRequests,
  getTransferRequestById,
  createTransferRequest,
  approveTransferRequest,
  rejectTransferRequest,
  getMovementHistory,
  getAvailableSourceStock,
  getTransferMetrics,
} from '../../../controllers/InventoryAndAssets/StoreManagement/nonAssetTransfer.Controller.js';

const router = express.Router();

/**
 * Non-Asset Store-to-Store Transfer Routes
 * Base URL: /api/non-asset-transfers
 */

// 1. Transfer Metrics & KPIs
router.get('/metrics', getTransferMetrics);

// 2. Complete Movement History Ledger
router.get('/movement-history', getMovementHistory);

// 3. Available Non-Asset Stock in Source Store (for transfer selection)
router.get('/available-stock/:store_id', getAvailableSourceStock);

// 4. Approve Transfer Request (executes atomic stock movement between stores)
router.put('/:id/approve', approveTransferRequest);

// 5. Reject Transfer Request
router.put('/:id/reject', rejectTransferRequest);

// 6. Get Single Transfer Request Details
router.get('/:id', getTransferRequestById);

// 7. Create / Raise New Transfer Request
router.post('/', createTransferRequest);

// 8. List Transfer Requests (with status/store/date filters)
router.get('/', getTransferRequests);

export default router;
