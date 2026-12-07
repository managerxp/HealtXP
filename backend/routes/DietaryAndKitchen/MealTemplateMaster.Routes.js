import express from "express";
import {
  createMealTemplate,
  deleteMealTemplate,
  getAllMealTemplates,
  getMealTemplatesByDietType,
  updateMealTemplate,
} from "../../controllers/DietaryAndKitchen/MealTemplateMaster.Controller.js";

const mealTemplateMasterRouter = express.Router();

mealTemplateMasterRouter.post("/", createMealTemplate);

mealTemplateMasterRouter.get("/", getAllMealTemplates);

mealTemplateMasterRouter.put("/:id", updateMealTemplate);

mealTemplateMasterRouter.delete("/:id", deleteMealTemplate);

//get Meal TemplatesByDietType
mealTemplateMasterRouter.get("/:diet_type_id", getMealTemplatesByDietType);

export default mealTemplateMasterRouter;
