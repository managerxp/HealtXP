import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
  getAllPMFrequencies,
  addPMFrequency,
  updatePMFrequency,
  deletePMFrequency,
  togglePMFrequencyStatus,
} from "../../../controllers/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/pmfrequencysetup.Controller.js";

const pmFrequencyRouter = express.Router();
pmFrequencyRouter.use(authenticateToken);

pmFrequencyRouter.get("/", getAllPMFrequencies);
pmFrequencyRouter.post("/", addPMFrequency);
pmFrequencyRouter.put("/:id", updatePMFrequency);
pmFrequencyRouter.delete("/:id", deletePMFrequency);
pmFrequencyRouter.put("/toggle-status/:id", togglePMFrequencyStatus);

export default pmFrequencyRouter;
