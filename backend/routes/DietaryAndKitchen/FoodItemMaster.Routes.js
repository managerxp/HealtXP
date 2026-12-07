import express from "express";
import {
  createFoodItem,
  deleteFoodItem,
  getAllFoodItems,
  getFoodItemById,
  updateFoodItem,
} from "../../controllers/DietaryAndKitchen/FoodItemMaster.Controller.js";

const foodItemsMasterRouter = express.Router();

foodItemsMasterRouter.post("/food-items", createFoodItem);

foodItemsMasterRouter.get("/food-items", getAllFoodItems);

foodItemsMasterRouter.get("/food-items/:id", getFoodItemById);

foodItemsMasterRouter.put("/food-items/:id", updateFoodItem);

foodItemsMasterRouter.delete("/food-items/:id", deleteFoodItem);

export default foodItemsMasterRouter;
