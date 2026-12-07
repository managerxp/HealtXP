import express from "express";
import { 
    createQuotation, 
    getQuotations
    } from "../../controllers/NewBill/Quotations .Controller.js";

const QuotationsRouter = express.Router();

QuotationsRouter.post("/", createQuotation);
QuotationsRouter.get("/", getQuotations);

export default QuotationsRouter;