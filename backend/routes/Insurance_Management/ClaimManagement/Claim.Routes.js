import express from "express";
import {
  createClaim,
  updateClaim,
  getAllClaims,
  getClaimById,
  deleteClaim,
  getPatientsforClaims,
  getPreAuthsByPatient
} from "../../../controllers/Insurance_Management/ClaimManagement/ClaimMaster.Controller.js";

import { claimFromAdmissionPreview, claimFromAdmission, claimTransition, claimPayment, claimHistory, claimableAdmissions } from "../../../controllers/Insurance_Management/ClaimManagement/ClaimFlow.Controller.js";

const claimRouter = express.Router();

claimRouter.get("/claimable-admissions", claimableAdmissions);
claimRouter.get("/from-admission/:admissionId", claimFromAdmissionPreview);
claimRouter.post("/from-admission/:admissionId", claimFromAdmission);
claimRouter.post("/:id/transition", claimTransition);
claimRouter.post("/:id/payment", claimPayment);
claimRouter.get("/:id/history", claimHistory);

claimRouter.post("/", createClaim);
claimRouter.put("/:id", updateClaim);
claimRouter.get("/", getAllClaims);
claimRouter.get("/patients", getPatientsforClaims);
claimRouter.get("/preauths/:patientId", getPreAuthsByPatient);
claimRouter.get("/:id", getClaimById);
claimRouter.delete("/:id", deleteClaim);

export default claimRouter;