import express from "express";
import multer from "multer";
import {
  getPreopQueue,
  getPreopWorkspace,
  upsertPreopAssessment,
  upsertPreopConsent,
  reviewPreopInvestigation,
  updatePreopChecklistItem,
  authorizeEmergencyException,
  getChecklistConfig,
  createChecklistConfigItem,
  updateChecklistConfigItem,
} from "../../controllers/SurgeryModule/otPreop.Controller.js";
import {
  authenticateToken,
  optionalAuthenticateToken,
} from "../../middleware/authMiddleware.js";
import {
  enforceHospitalIsolation,
  requireOtPermission,
} from "../../middleware/otRbac.middleware.js";

const consentUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const otPreopRouter = express.Router();

otPreopRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

otPreopRouter.get("/bookings", getPreopQueue);
otPreopRouter.get("/workspace/:scheduleId", getPreopWorkspace);
otPreopRouter.put("/workspace/:scheduleId/assessment", authenticateToken, requireOtPermission("COMPLETE_PREOP_ASSESSMENT"), upsertPreopAssessment);
otPreopRouter.post("/workspace/:scheduleId/consents", authenticateToken, requireOtPermission("COMPLETE_PREOP_ASSESSMENT"), consentUpload.single("file"), upsertPreopConsent);
otPreopRouter.put("/workspace/:scheduleId/investigations/review", authenticateToken, requireOtPermission("COMPLETE_PREOP_ASSESSMENT"), reviewPreopInvestigation);
otPreopRouter.put("/workspace/:scheduleId/checklist/:configId", authenticateToken, requireOtPermission("COMPLETE_SURGICAL_CHECKLIST"), updatePreopChecklistItem);
otPreopRouter.post("/workspace/:scheduleId/emergency-override", authenticateToken, requireOtPermission("COMPLETE_PREOP_ASSESSMENT"), authorizeEmergencyException);

otPreopRouter.get("/checklist-config", getChecklistConfig);
otPreopRouter.post("/checklist-config", authenticateToken, requireOtPermission("MANAGE_OT_CONFIG"), createChecklistConfigItem);
otPreopRouter.put("/checklist-config/:configId", authenticateToken, requireOtPermission("MANAGE_OT_CONFIG"), updateChecklistConfigItem);

export default otPreopRouter;
