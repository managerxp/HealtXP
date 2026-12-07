import express from "express";
import {
  createLabResultInterpretation,
  getPendingVerifications,
  verifyInterpretation,
  getVerifiedInterpretations
} from "../../controllers/Lab/LabInterpretation.Controller.js";

const labInterpretationRouter = express.Router();

labInterpretationRouter.post("/", createLabResultInterpretation);
labInterpretationRouter.get("/pending-verifications", getPendingVerifications);
labInterpretationRouter.put("/verify/:interpretation_id", verifyInterpretation);
labInterpretationRouter.get("/verified-interpretations", getVerifiedInterpretations);

export default labInterpretationRouter;