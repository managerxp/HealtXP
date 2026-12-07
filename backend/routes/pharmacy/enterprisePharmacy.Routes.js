import express from "express";
import {
  getPharmacyDashboardMetrics,
  getPharmacyStores,
  getUserAssignedStore,
  getStoreIndents,
  getPharmacyCounters,
  createOrUpdatePharmacyCounter,
  getPharmacyPrescriptions,
  getPrescriptionStockAvailability,
  getFEFOBatchRecommendations,
  executeMedicineDispensing,
  getDispenses,
  getDispenseDetails,
  processMedicineReturn,
  cancelDispensing,
  createPharmacyRequest,
  getPharmacyRequests,
  getPharmacyRequestById,
  approveOrRejectPharmacyRequest,
  getPharmacyStoresStockSummary,
  getPharmacyStockVisibility,
  getPharmacyDailySalesReport,
  getMedicineConsumptionReport,
  getPharmacyReturnsReport,
} from "../../controllers/pharmacy/enterprisePharmacy.Controller.js";

const router = express.Router();

// Dashboard
router.get("/dashboard", getPharmacyDashboardMetrics);

// Stores & User Store Indent
router.get("/stores", getPharmacyStores);
router.get("/stores/stock-summary", getPharmacyStoresStockSummary);
router.get("/user-store", getUserAssignedStore);
router.get("/store-indents", getStoreIndents);
router.get("/counters", getPharmacyCounters);
router.post("/counters", createOrUpdatePharmacyCounter);

// Prescriptions
router.get("/prescriptions", getPharmacyPrescriptions);
router.get("/prescriptions/:id/availability", getPrescriptionStockAvailability);

// Stock & FEFO
router.get("/stock", getPharmacyStockVisibility);
router.get("/stock/fefo-recommendation", getFEFOBatchRecommendations);

// Dispensing Engine
router.post("/dispense", executeMedicineDispensing);
router.get("/dispense", getDispenses);
router.get("/dispense/:id", getDispenseDetails);
router.post("/dispense/:id/cancel", cancelDispensing);

// Returns
router.post("/returns", processMedicineReturn);
router.get("/returns", getPharmacyReturnsReport);

// Ward / Department Requests
router.post("/requests", createPharmacyRequest);
router.get("/requests", getPharmacyRequests);
router.get("/requests/:id", getPharmacyRequestById);
router.put("/requests/:id/status", approveOrRejectPharmacyRequest);

// Reports
router.get("/reports/daily-sales", getPharmacyDailySalesReport);
router.get("/reports/medicine-consumption", getMedicineConsumptionReport);
router.get("/reports/returns", getPharmacyReturnsReport);

export default router;

