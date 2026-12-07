import express from "express";
import {
  createDrugItem,
  getAllDrugItems,
  getDrugItemById,
  updateDrugItem,
  deleteDrugItem,
  getDrugItemsByItemId
} from "../../controllers/itemsMaster/drugItems.Controller.js";

const drugsItemsRouter = express.Router();


drugsItemsRouter.post("/create", createDrugItem);
drugsItemsRouter.get("/", getAllDrugItems);
drugsItemsRouter.get("/:id", getDrugItemById);
drugsItemsRouter.put("/:id", updateDrugItem);
drugsItemsRouter.delete("/:id", deleteDrugItem);
drugsItemsRouter.get("/item/:item_id", getDrugItemsByItemId);

export default drugsItemsRouter;