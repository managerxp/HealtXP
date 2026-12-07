import express from "express";
import {
  createPreAuthQuery,
  respondToQuery,
  getPatientsForPreauthQuery,
  getPreAuthQueriesbyPatient
} from "../../../controllers/Insurance_Management/PreAuthorization/PreAuthQuery.Controller.js";

const PreAuthQueryRouter = express.Router();

PreAuthQueryRouter.post("/", createPreAuthQuery);                
PreAuthQueryRouter.put("/:queryId/respond", respondToQuery); 
PreAuthQueryRouter.get("/patients", getPatientsForPreauthQuery); 
PreAuthQueryRouter.get("/patient/:patientId", getPreAuthQueriesbyPatient);   

export default PreAuthQueryRouter;