import express from "express";
import {
  createPrescription,
  getPrescriptions,
  getPrescriptionsByPatientId,
  getPrescriptionById
} from "../controllers/prescription.Controller.js";

const prescriptionRouter = express.Router();

prescriptionRouter.post("/", createPrescription);
prescriptionRouter.post("/create", createPrescription);
prescriptionRouter.get("/", getPrescriptions);
prescriptionRouter.get("/patient/:patientId", getPrescriptionsByPatientId);
prescriptionRouter.get("/:id", getPrescriptionById);

export default prescriptionRouter;