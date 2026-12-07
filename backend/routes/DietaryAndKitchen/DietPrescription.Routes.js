import express from "express";
import {
  createDietPrescription,
  getAllDietPrescriptions,
} from "../../controllers/DietaryAndKitchen/DietPrescription.Controller.js";
import { runMealScheduler } from "../../services/mealScheduler.js";

const dietPrescriptionRouter = express.Router();

dietPrescriptionRouter.post("/", createDietPrescription);

dietPrescriptionRouter.get("/", getAllDietPrescriptions);

dietPrescriptionRouter.get("/daily", runMealScheduler);

export default dietPrescriptionRouter;
