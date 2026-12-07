import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
    getAssignedPMTasks,
    startPM,
    getPMExecutionDetails,
    savePMProgress,
    completePM
} from "../../../controllers/BiomedicalEquipment_AssetManagement/PreventiveMaintenanceExecution/pmexecution.Controller.js";

const pmexecutionRouter = express.Router();
pmexecutionRouter.use(authenticateToken);

pmexecutionRouter.get("/assigned-tasks/:user_id", getAssignedPMTasks);
pmexecutionRouter.post("/start-pm", startPM);
pmexecutionRouter.get("/details/:maintenance_log_id", getPMExecutionDetails);
pmexecutionRouter.put("/save-progress/:maintenance_log_id", savePMProgress);
pmexecutionRouter.put("/complete/:maintenance_log_id", completePM);

export default pmexecutionRouter;