import express from "express";
import {
  createTax,
  getAllTaxes,
  updateTax,
} from "../../controllers/tax/Tax.Controller.js";

const taxRouter = express.Router();

taxRouter.post("/", createTax);
taxRouter.get("/", getAllTaxes);
taxRouter.put("/:tax_id", updateTax);

export default taxRouter;
