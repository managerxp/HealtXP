import express from 'express';
import { getAssets } from '../../../controllers/InventoryAndAssets/asset.Controller.js';
import {
  assignAssetLocation,
  getAssetLocations,
  getAssetLocationByAssetId,
  unassignAssetLocation,
  getLocationHierarchy,
  getAssetMovementHistory,
} from '../../../controllers/InventoryAndAssets/assetLocation.Controller.js';
import assetMovementRouter from './assetMovement.Routes.js';

const router = express.Router();

/**
 * Assets Routes
 * Base URL: /api/assets or /api/inventory-assets
 */

// Display Assets (hospital_id is accepted as query param)
router.get('/', getAssets);
router.get('/display', getAssets);

// Asset Location Management Routes
router.post('/location/assign', assignAssetLocation);
router.get('/location/hierarchy', getLocationHierarchy);
router.get('/location/all', getAssetLocations);
router.get('/location/movement/:asset_id', getAssetMovementHistory);
router.get('/location/:asset_id', getAssetLocationByAssetId);
router.delete('/location/:id', unassignAssetLocation);
router.post('/location/unassign', unassignAssetLocation);

// Asset Movement Dedicated Sub-routes (/api/assets/movement/... and /api/assets/movements/...)
router.use('/movement', assetMovementRouter);
router.use('/movements', assetMovementRouter);

export default router;

