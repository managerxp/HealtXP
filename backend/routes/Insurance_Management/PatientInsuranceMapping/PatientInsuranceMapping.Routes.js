import express from "express";
import {
  createPatientInsurance,
  updatePatientInsurance,
  deletePatientInsurance,
  getPoliciesByPatient,
} from "../../../controllers/Insurance_Management/PatientInsuranceMapping/PatientInsuranceMapping.Controller.js";

const PatientInsuranceMappingRouter = express.Router();

PatientInsuranceMappingRouter.post("/", createPatientInsurance);
PatientInsuranceMappingRouter.put("/:id", updatePatientInsurance);
PatientInsuranceMappingRouter.delete("/:id", deletePatientInsurance);
PatientInsuranceMappingRouter.get("/by-patient/:patientId", getPoliciesByPatient);

export default PatientInsuranceMappingRouter;