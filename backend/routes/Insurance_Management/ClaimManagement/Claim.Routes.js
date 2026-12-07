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

const claimRouter = express.Router();

claimRouter.post("/", createClaim);
claimRouter.put("/:id", updateClaim);
claimRouter.get("/", getAllClaims);
claimRouter.get("/patients", getPatientsforClaims);
claimRouter.get("/preauths/:patientId", getPreAuthsByPatient);
claimRouter.get("/:id", getClaimById);
claimRouter.delete("/:id", deleteClaim);

export default claimRouter;