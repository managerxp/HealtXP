import express from "express";
import {
  getMedicineCategories,
  createMedicineCategory,
  updateMedicineCategory,
  deleteMedicineCategory
} from "../controllers/medicineCategory.Controller.js";

const medicineCategoryRouter = express.Router();

// Display all categories
medicineCategoryRouter.get("/", getMedicineCategories);

// Create new category
medicineCategoryRouter.post("/create", createMedicineCategory);

// Edit category
medicineCategoryRouter.put("/:id", updateMedicineCategory);

// Delete category
medicineCategoryRouter.delete("/:id", deleteMedicineCategory);

export default medicineCategoryRouter;