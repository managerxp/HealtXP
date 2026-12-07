import express from "express"
import { addPurchaseEntry, getAllPurchaseEntries, getPurchaseEntryById, updatePurchaseEntry, deletePurchaseEntry } from "../controllers/purchaseentryController.js";

const purchaseEntryRouter = express.Router();

purchaseEntryRouter.get("/", getAllPurchaseEntries);
purchaseEntryRouter.get("/:id", getPurchaseEntryById);
purchaseEntryRouter.post("/", addPurchaseEntry);
purchaseEntryRouter.put("/:id", updatePurchaseEntry);
purchaseEntryRouter.delete("/:id", deletePurchaseEntry);

export default purchaseEntryRouter;