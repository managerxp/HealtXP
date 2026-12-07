import express from 'express';
import {
  getAssetMovements,
  getMovementAssets,
  getAssetMovementTimeline,
} from '../../../controllers/InventoryAndAssets/assetMovement.Controller.js';

const router = express.Router();

/**
 * Asset Movement Routes
 * Base URLs: /api/asset-movement or /api/assets/movement
 */

// Display function for asset movements (hospital_id is accepted as query param)
router.get('/', getAssetMovements);
router.get('/list', getAssetMovements);
router.get('/display', getAssetMovements);

// Dropdown / Selector helper to search & pick an asset
router.get('/assets', getMovementAssets);

// Get movement timeline for a specific asset
router.get('/timeline/:asset_id', getAssetMovementTimeline);
router.get('/:asset_id', getAssetMovementTimeline);

export default router;
