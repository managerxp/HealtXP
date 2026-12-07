import express from "express";
import {
    saveApproval,
    getPatientsForPreauthApproval,
    getApprovedPreAuthsByPatient,
    getPendingApprovalsByPatient,
} from "../../../controllers/Insurance_Management/PreAuthorization/PreAuthApproval.Controller.js";

const preAuthApprovalRouter = express.Router();

preAuthApprovalRouter.post("/", saveApproval);
preAuthApprovalRouter.get("/patients", getPatientsForPreauthApproval);
preAuthApprovalRouter.get("/patient/:patientId/pending", getPendingApprovalsByPatient);
preAuthApprovalRouter.get("/patient/:patientId/approved", getApprovedPreAuthsByPatient);

export default preAuthApprovalRouter;