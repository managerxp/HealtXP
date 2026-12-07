import express from "express";
import {
  createPrice,
  deletePrice,
  getAvailableInventoryAndPrices,
  getBloodBillingDetails,
  getPrices,
  issueOutsiderBloodAndCreateBill,
  updatePrice,
} from "../../controllers/BloodManagement/BloodBankBilling.Controller.js";

const bloodBillingRouter = express.Router();

bloodBillingRouter.put("/component-price/:id", updatePrice);
bloodBillingRouter.delete("/component-price/:id", deletePrice);
bloodBillingRouter.post("/component-price", createPrice);
bloodBillingRouter.get("/component-prices", getPrices);

bloodBillingRouter.get("/inventory-prices", getAvailableInventoryAndPrices);

//Issue Bllod to Outsider And Create Bill
bloodBillingRouter.post("/issue-blood", issueOutsiderBloodAndCreateBill);

bloodBillingRouter.get("/details", getBloodBillingDetails);

export default bloodBillingRouter;
