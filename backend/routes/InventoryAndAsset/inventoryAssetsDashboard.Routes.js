import express from 'express';
import {
  getDashboardSummary,
  getAssetStatusDistribution,
  getCategoryBreakdown,
  getStoreAllocation,
  getRecentMovementsFeed,
  getRecentGRNsFeed,
  getCriticalAlerts,
} from '../../controllers/InventoryAndAssets/inventoryAssetsDashboard.Controller.js';

const router = express.Router();

/**
 * Assets and Inventory Dashboard Routes
 * Base URL: /api/inventory-assets/dashboard or /api/assets-inventory-dashboard
 */

// Executive Summary KPIs
router.get('/summary', getDashboardSummary);
router.get('/', getDashboardSummary);

// Status Distribution (In Store, Assigned, Maintenance, Disposed)
router.get('/status-distribution', getAssetStatusDistribution);

// Category Valuation & Items Breakdown
router.get('/category-breakdown', getCategoryBreakdown);
router.get('/categories', getCategoryBreakdown);

// Store-wise Asset & Stock Allocation
router.get('/store-allocation', getStoreAllocation);
router.get('/stores', getStoreAllocation);

// Recent Live Movement Feed
router.get('/recent-movements', getRecentMovementsFeed);
router.get('/movements-feed', getRecentMovementsFeed);

// Recent GRN Inward Register
router.get('/recent-grns', getRecentGRNsFeed);
router.get('/grns-feed', getRecentGRNsFeed);

// Critical Stock & Asset Alerts
router.get('/alerts', getCriticalAlerts);
router.get('/critical-alerts', getCriticalAlerts);

export default router;
