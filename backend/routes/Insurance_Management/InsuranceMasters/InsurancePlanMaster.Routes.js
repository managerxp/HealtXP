import express from "express";
import {
  createInsurancePlan,
  getAllInsurancePlans,
  getInsurancePlanById,
  updateInsurancePlan,
  deleteInsurancePlan,
  getPlansByInsuranceId
} from "../../../controllers/Insurance_Management/InsuranceMasters/InsurancePlanMaster.Controller.js";

const InsurancePlanRouter = express.Router();

InsurancePlanRouter.post("/", createInsurancePlan);
InsurancePlanRouter.get("/", getAllInsurancePlans);
InsurancePlanRouter.get("/:id", getInsurancePlanById);
InsurancePlanRouter.get("/by-insurance/:insurance_id", getPlansByInsuranceId);
InsurancePlanRouter.put("/:id", updateInsurancePlan);
InsurancePlanRouter.delete("/:id", deleteInsurancePlan);

export default InsurancePlanRouter;