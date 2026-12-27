import express from "express";
import {
  getAllPlans,
  getActivePlans,
  createPlan,
  updatePlan,
  togglePlanStatus,
  deletePlan,
  getHospitalSubscription,
  subscribeHospitalToPlan,
  getAllSubscriptions,
  getSeats,
  getMyFeatures,
  setBranches,
  getBranchRequests,
} from "../../controllers/common/plan.Controller.js";

import { startPlanPayment, verifyPlanPayment, listInvoices, showInvoice, addCredits } from "../planPay.js";

const PlanRouter = express.Router();

PlanRouter.get("/", getAllPlans);
PlanRouter.get("/active", getActivePlans);
PlanRouter.get("/seats", getSeats);
PlanRouter.get("/my-features", getMyFeatures);
PlanRouter.get("/subscriptions", getAllSubscriptions);
PlanRouter.get("/subscription/:hospital_id", getHospitalSubscription);
PlanRouter.post("/subscribe", subscribeHospitalToPlan);
PlanRouter.post("/pay", startPlanPayment);
PlanRouter.post("/pay/verify", verifyPlanPayment);
PlanRouter.post("/credits", addCredits);
PlanRouter.get("/invoices", listInvoices);
PlanRouter.get("/invoices/:id", showInvoice);
PlanRouter.get("/branches", getBranchRequests);
PlanRouter.post("/branches", setBranches);
PlanRouter.post("/", createPlan);
PlanRouter.put("/:plan_id/status", togglePlanStatus);
PlanRouter.put("/:plan_id", updatePlan);
PlanRouter.delete("/:plan_id", deletePlan);

export default PlanRouter;
