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
} from "../../controllers/common/plan.Controller.js";

const PlanRouter = express.Router();

PlanRouter.get("/", getAllPlans);
PlanRouter.get("/active", getActivePlans);
PlanRouter.get("/seats", getSeats);
PlanRouter.get("/subscriptions", getAllSubscriptions);
PlanRouter.get("/subscription/:hospital_id", getHospitalSubscription);
PlanRouter.post("/subscribe", subscribeHospitalToPlan);
PlanRouter.post("/", createPlan);
PlanRouter.put("/:plan_id/status", togglePlanStatus);
PlanRouter.put("/:plan_id", updatePlan);
PlanRouter.delete("/:plan_id", deletePlan);

export default PlanRouter;
