import express from "express";
import {
  createDrugItem,
  getAllDrugItems,
  getDrugItemById,
  updateDrugItem,
  deleteDrugItem,
  getDrugItemsByItemId
} from "../../controllers/itemsMaster/drugItems.Controller.js";
import { suggest } from "../../services/rxnorm.js";

const drugsItemsRouter = express.Router();


drugsItemsRouter.post("/create", createDrugItem);
drugsItemsRouter.get("/", getAllDrugItems);
// name suggestions from RxNorm; only the typed medicine text leaves the server
drugsItemsRouter.get("/rxnorm/suggest", async (req, res) => res.json({ success: true, data: await suggest(req.query.q) }));
drugsItemsRouter.get("/:id", getDrugItemById);
drugsItemsRouter.put("/:id", updateDrugItem);
drugsItemsRouter.delete("/:id", deleteDrugItem);
drugsItemsRouter.get("/item/:item_id", getDrugItemsByItemId);

export default drugsItemsRouter;