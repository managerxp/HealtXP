import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
  createCategory,
  getAllCategories,
  updateCategory,
  deleteCategory
} from "../../../controllers/InventoryAndAssets/MasterData/itemsCategory.Controller.js";

const itemsCategoryRouter = express.Router();
itemsCategoryRouter.use(authenticateToken);

itemsCategoryRouter.post("/create", createCategory);
itemsCategoryRouter.get("/", getAllCategories);
itemsCategoryRouter.put("/:id", updateCategory);
itemsCategoryRouter.delete("/:id", deleteCategory);

export default itemsCategoryRouter;