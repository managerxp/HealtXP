import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
  registerBreakdown,
  getOpenBreakdowns,
  getBreakdownDetails,
  assignBreakdown,
  getEngineerBreakdowns,
  startBreakdownWork,
  closeBreakdown
} from "../../../controllers/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/breakdowncomplaintregister.Controller.js";

const breakdownRouter = express.Router();
breakdownRouter.use(authenticateToken);

breakdownRouter.post("/register", registerBreakdown);
breakdownRouter.get("/open", getOpenBreakdowns);
breakdownRouter.get("/details/:breakdown_id", getBreakdownDetails);
breakdownRouter.put("/assign/:breakdown_id", assignBreakdown);
breakdownRouter.get("/engineer", getEngineerBreakdowns);
breakdownRouter.put("/start/:breakdown_id", startBreakdownWork);  
breakdownRouter.put("/close/:breakdown_id", closeBreakdown);

export default breakdownRouter;
