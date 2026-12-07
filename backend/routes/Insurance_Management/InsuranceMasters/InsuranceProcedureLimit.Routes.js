import express from "express";
import {
  createProcedureLimit,
  getAllProcedureLimits,
  getProcedureLimitById,
  updateProcedureLimit,
  deleteProcedureLimit,
} from "../../../controllers/Insurance_Management/InsuranceMasters/InsuranceProcedureLimit.Controller.js";

const InsuranceProcedureLimitRouter = express.Router();

InsuranceProcedureLimitRouter.post("/", createProcedureLimit);
InsuranceProcedureLimitRouter.get("/", getAllProcedureLimits);
InsuranceProcedureLimitRouter.get("/:id", getProcedureLimitById);
InsuranceProcedureLimitRouter.put("/:id", updateProcedureLimit);
InsuranceProcedureLimitRouter.delete("/:id", deleteProcedureLimit);

export default InsuranceProcedureLimitRouter;