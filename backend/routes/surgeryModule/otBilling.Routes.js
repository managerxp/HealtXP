import express from "express";
import {
  getOtBillingPolicy,
  updateOtBillingPolicy,
  getServiceSyncAudit,
  syncAllSurgeriesToServices,
  getBillableSurgeriesList,
  getSurgeryBillingDetail,
  billSurgeryHandler,
  getInventoryReconciliationHandler,
} from "../../controllers/SurgeryModule/otBilling.Controller.js";
import {
  authenticateToken,
  optionalAuthenticateToken,
} from "../../middleware/authMiddleware.js";
import {
  enforceHospitalIsolation,
  requireOtPermission,
} from "../../middleware/otRbac.middleware.js";

const otBillingRouter = express.Router();

otBillingRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

otBillingRouter.get("/policy", getOtBillingPolicy);
otBillingRouter.put("/policy", authenticateToken, requireOtPermission("MANAGE_OT_CONFIG"), updateOtBillingPolicy);
otBillingRouter.get("/service-sync-audit", getServiceSyncAudit);
otBillingRouter.post("/service-sync-repair", authenticateToken, requireOtPermission("MANAGE_SURGERY_MASTER"), syncAllSurgeriesToServices);
otBillingRouter.get("/surgeries", getBillableSurgeriesList);
otBillingRouter.get("/surgeries/:scheduleId/detail", getSurgeryBillingDetail);
otBillingRouter.post("/surgeries/:scheduleId/bill", authenticateToken, billSurgeryHandler);
otBillingRouter.get("/inventory-reconciliation", getInventoryReconciliationHandler);

export default otBillingRouter;
