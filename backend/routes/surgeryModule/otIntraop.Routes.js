import express from "express";
import {
  getIntraopQueue,
  getIntraopWorkspace,
  recordOtPatientEntry,
  updateSafetyChecklistItem,
  upsertAnaesthesiaRecord,
  upsertSurgeryExecutionDetails,
  addEquipmentOrConsumableSelection,
  recordConsumableStockIssue,
  returnConsumedStockItem,
  removeUnconsumedSelection,
  finalizeSurgeryRecord,
  getIntraopChecklistConfig,
} from "../../controllers/SurgeryModule/otIntraop.Controller.js";
import {
  authenticateToken,
  optionalAuthenticateToken,
} from "../../middleware/authMiddleware.js";
import {
  enforceHospitalIsolation,
  requireOtPermission,
} from "../../middleware/otRbac.middleware.js";

const otIntraopRouter = express.Router();

otIntraopRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

otIntraopRouter.get("/bookings", getIntraopQueue);
otIntraopRouter.get("/workspace/:scheduleId", getIntraopWorkspace);
otIntraopRouter.put("/workspace/:scheduleId/entry", authenticateToken, requireOtPermission("COMPLETE_SURGICAL_CHECKLIST"), recordOtPatientEntry);
otIntraopRouter.put("/workspace/:scheduleId/checklist/:configId", authenticateToken, requireOtPermission("COMPLETE_SURGICAL_CHECKLIST"), updateSafetyChecklistItem);
otIntraopRouter.put("/workspace/:scheduleId/anaesthesia", authenticateToken, requireOtPermission("RECORD_ANAESTHESIA"), upsertAnaesthesiaRecord);
otIntraopRouter.put("/workspace/:scheduleId/execution", authenticateToken, requireOtPermission("RECORD_OPERATION_NOTES"), upsertSurgeryExecutionDetails);
otIntraopRouter.post("/workspace/:scheduleId/resources", authenticateToken, requireOtPermission("RECORD_OPERATION_NOTES"), addEquipmentOrConsumableSelection);
otIntraopRouter.post("/workspace/:scheduleId/resources/:usageId/consume", authenticateToken, requireOtPermission("RECORD_OPERATION_NOTES"), recordConsumableStockIssue);
otIntraopRouter.post("/workspace/:scheduleId/resources/:usageId/return", authenticateToken, requireOtPermission("RECORD_OPERATION_NOTES"), returnConsumedStockItem);
otIntraopRouter.delete("/workspace/:scheduleId/resources/:usageId", authenticateToken, requireOtPermission("RECORD_OPERATION_NOTES"), removeUnconsumedSelection);
otIntraopRouter.post("/workspace/:scheduleId/finalize", authenticateToken, requireOtPermission("COMPLETE_SURGERY"), finalizeSurgeryRecord);
otIntraopRouter.get("/checklist-config", getIntraopChecklistConfig);

export default otIntraopRouter;
