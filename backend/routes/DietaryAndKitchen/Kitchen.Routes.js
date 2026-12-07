import express from "express";
import {
  getKitchenDashboard,
  markItemAsPrepared,
  markMealAsDelivered,
  markMealAsPrepared,
} from "../../controllers/DietaryAndKitchen/Kitchen.Controller.js";

const kitchenRouter = express.Router();

kitchenRouter.get("/dashboard/:date", getKitchenDashboard);
kitchenRouter.post("/mark-meal-prepared", markMealAsPrepared);
kitchenRouter.post("/mark-item-prepared", markItemAsPrepared);
kitchenRouter.post("/mark-meal-delivered", markMealAsDelivered);

export default kitchenRouter;
