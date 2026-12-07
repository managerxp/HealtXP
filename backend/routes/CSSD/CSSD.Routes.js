import express from "express";
import { authenticateToken } from "../../middleware/authMiddleware.js";

import {
    // Collection & Receipt
    createReceipt,
    getReceipts,
    getReceiptById,
    // Inspection & Packaging
    createInspection,
    updateInspection,
    getInspections,
    getPendingReceiptItems,
    // Sterilization & Batch Management
    createBatch,
    updateBatch,
    getBatches,
    getBatchById,
    getPendingPackages,
    // Validation & QA
    createIndicatorTest,
    updateIndicatorTest,
    getIndicatorTests,
    // Storage & Inventory
    createInventoryEntry,
    getInventory,
    // Issue & Distribution
    createIssue,
    acknowledgeIssue,
    getIssues,
    // Recall & Audit
    createRecall,
    resolveRecall,
    getRecalls,
    getAuditLogs,
    // Dashboard
    getDashboardStats,
    getDashboardStatsByDateRange,
    updateReceipt,
    updateInventory,
    updateIssue

} from "../../controllers/CSSD/CSSD.Controller.js";

const CSSDRoutes = express.Router();
CSSDRoutes.use(authenticateToken);

// Collection & Receipt
CSSDRoutes.post('/receipts', createReceipt);
CSSDRoutes.get('/receipts', getReceipts);
CSSDRoutes.get('/receipts/:id', getReceiptById);
CSSDRoutes.put('/receipts/:id', updateReceipt);
// Inspection & Packaging
CSSDRoutes.post('/inspections', createInspection);
CSSDRoutes.put('/inspections/:id', updateInspection);
CSSDRoutes.get('/inspections', getInspections);
CSSDRoutes.get('/pending-receipt-items', getPendingReceiptItems);
// Sterilization & Batch Management
CSSDRoutes.post('/batches', createBatch);
CSSDRoutes.put('/batches/:id', updateBatch);
CSSDRoutes.get('/batches', getBatches);
CSSDRoutes.get('/batches/:id', getBatchById);
CSSDRoutes.get('/pending-packages', getPendingPackages);
// Validation & QA
CSSDRoutes.post('/indicator-tests', createIndicatorTest);
CSSDRoutes.put('/indicator-tests/:id', updateIndicatorTest);
CSSDRoutes.get('/indicator-tests', getIndicatorTests);
// Storage & Inventory
CSSDRoutes.post('/inventory', createInventoryEntry);
CSSDRoutes.get('/inventory', getInventory);
CSSDRoutes.put('/inventory/:id', updateInventory);
// Issue & Distribution
CSSDRoutes.post('/issues', createIssue);
CSSDRoutes.get('/issues', getIssues);
CSSDRoutes.put('/issues/inventory/:id', updateIssue);
CSSDRoutes.put('/issues/:id', acknowledgeIssue);
// Recall & Audit
CSSDRoutes.post('/recalls', createRecall);
CSSDRoutes.put('/recalls/:id', resolveRecall);
CSSDRoutes.get('/recalls', getRecalls);
CSSDRoutes.get('/audit-logs', getAuditLogs);
// Dashboard
CSSDRoutes.get('/dashboard-stats', getDashboardStats);
CSSDRoutes.get('/dashboard-stats/range', getDashboardStatsByDateRange);


export default CSSDRoutes;
