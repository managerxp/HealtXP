import express from "express";
import {
    submitEnhancement,
    approveRejectEnhancement,
    getpendingEnhancementsbyPatient,
    getprocessedenhancementsbyPatient
} from "../../../controllers/Insurance_Management/PreAuthorization/PreAuthEnhancement.Controller.js";

const PreAuthEnhancementRouter = express.Router();

PreAuthEnhancementRouter.post("/", submitEnhancement);
PreAuthEnhancementRouter.put("/:enhancementId", approveRejectEnhancement);
PreAuthEnhancementRouter.get("/patient/pending/:patientId", getpendingEnhancementsbyPatient);
PreAuthEnhancementRouter.get("/patient/processed/:patientId", getprocessedenhancementsbyPatient);

export default PreAuthEnhancementRouter;