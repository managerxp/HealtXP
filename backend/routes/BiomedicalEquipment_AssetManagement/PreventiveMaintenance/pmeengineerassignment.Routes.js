import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
  getAllAssignments,
  assignEngineer,
  updateAssignment,
  toggleAssignmentStatus,
  deleteAssignment,
} from "../../../controllers/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/pmeengineerassignment.Controller.js";

const pmeengineerassignmentRouter = express.Router();
pmeengineerassignmentRouter.use(authenticateToken);

pmeengineerassignmentRouter.get("/", getAllAssignments);
pmeengineerassignmentRouter.post("/", assignEngineer);
pmeengineerassignmentRouter.put("/:id", updateAssignment);
pmeengineerassignmentRouter.put("/toggle-status/:id", toggleAssignmentStatus);
pmeengineerassignmentRouter.delete("/:id", deleteAssignment);

export default pmeengineerassignmentRouter;
