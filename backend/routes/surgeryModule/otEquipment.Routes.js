import express from "express";
import {
  getOtEquipmentLookups,
  getOtRoomEquipment,
  getEquipmentRequirements,
  createEquipmentRequirement,
  updateEquipmentRequirement,
  deleteEquipmentRequirement,
  checkEquipmentAvailability,
} from "../../controllers/SurgeryModule/otEquipment.Controller.js";
import {
  authenticateToken,
  optionalAuthenticateToken,
} from "../../middleware/authMiddleware.js";
import {
  enforceHospitalIsolation,
  requireOtPermission,
} from "../../middleware/otRbac.middleware.js";

const otEquipmentRouter = express.Router();

otEquipmentRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

otEquipmentRouter.get("/lookups", getOtEquipmentLookups);
otEquipmentRouter.get("/rooms/:roomId", getOtRoomEquipment);
otEquipmentRouter.get("/requirements", getEquipmentRequirements);
otEquipmentRouter.post("/requirements", authenticateToken, requireOtPermission("MANAGE_OT_CONFIG"), createEquipmentRequirement);
otEquipmentRouter.put("/requirements/:id", authenticateToken, requireOtPermission("MANAGE_OT_CONFIG"), updateEquipmentRequirement);
otEquipmentRouter.delete("/requirements/:id", authenticateToken, requireOtPermission("MANAGE_OT_CONFIG"), deleteEquipmentRequirement);
otEquipmentRouter.get("/availability-check", checkEquipmentAvailability);
otEquipmentRouter.post("/availability-check", checkEquipmentAvailability);

export default otEquipmentRouter;
