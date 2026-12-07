import express from "express";
import {
  createDiscount,
  getAllDiscounts,
  updateDiscount,
} from "../../controllers/discounts/Discounts.Controller.js";

const discountRouter = express.Router();

discountRouter.post("/", createDiscount);
discountRouter.get("/", getAllDiscounts);
discountRouter.put("/:discount_id", updateDiscount);

export default discountRouter;
