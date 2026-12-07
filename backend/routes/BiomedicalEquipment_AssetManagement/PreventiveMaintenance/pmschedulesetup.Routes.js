import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
  getAllPMSchedules,
  addPMSchedule,
  updatePMSchedule,
  deletePMSchedule,
  togglePMScheduleStatus,
} from "../../../controllers/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/pmschedulesetup.Controller.js";    

const pmscheduleRouter = express.Router();
pmscheduleRouter.use(authenticateToken);

pmscheduleRouter.get("/", getAllPMSchedules);
pmscheduleRouter.post("/", addPMSchedule);
pmscheduleRouter.put("/:id", updatePMSchedule);
pmscheduleRouter.delete("/:id", deletePMSchedule);
pmscheduleRouter.put("/toggle-status/:id", togglePMScheduleStatus);

export default pmscheduleRouter;
