import express from "express";
import {
  getPostopQueue,
  getPostopLocations,
  getPostopWorkspace,
  admitToRecoveryHandler,
  addRecoveryObservationHandler,
  updateRecoveryStatusHandler,
  transferPostopPatientHandler,
} from "../../controllers/SurgeryModule/otPostop.Controller.js";
import {
  authenticateToken,
  optionalAuthenticateToken,
} from "../../middleware/authMiddleware.js";
import {
  enforceHospitalIsolation,
  requireOtPermission,
} from "../../middleware/otRbac.middleware.js";

const otPostopRouter = express.Router();

otPostopRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

otPostopRouter.get("/bookings", getPostopQueue);
otPostopRouter.get("/locations", getPostopLocations);
otPostopRouter.get("/workspace/:scheduleId", getPostopWorkspace);
otPostopRouter.post("/workspace/:scheduleId/admit", authenticateToken, requireOtPermission("MANAGE_RECOVERY"), admitToRecoveryHandler);
otPostopRouter.post("/workspace/:scheduleId/observations", authenticateToken, requireOtPermission("MANAGE_RECOVERY"), addRecoveryObservationHandler);
otPostopRouter.patch("/workspace/:scheduleId/status", authenticateToken, requireOtPermission("MANAGE_RECOVERY"), updateRecoveryStatusHandler);
otPostopRouter.post("/workspace/:scheduleId/transfer", authenticateToken, requireOtPermission("TRANSFER_PATIENT"), transferPostopPatientHandler);

export default otPostopRouter;
