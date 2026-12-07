import express from "express";
import {
  getActiveAdmissions,
  getActiveAdmissionsDetails,
  getAllAdmissions,
  getPatientLocationById,
  getAdmissionByPatientAndCaseSheet
} from "../controllers/admissions.Controller.js";

const admissionsRouter = express.Router();

admissionsRouter.get("/", getAllAdmissions);

admissionsRouter.get("/active-admissions", getActiveAdmissions);

admissionsRouter.get("/active-admissions/details", getActiveAdmissionsDetails);

admissionsRouter.get("/patient-location/:patient_id", getPatientLocationById);

admissionsRouter.get("/admission-by-patient-casesheet", getAdmissionByPatientAndCaseSheet); 


export default admissionsRouter;
