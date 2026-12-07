import express from "express";
import {
    getUnpaidInvoices,
    addInvoice,
    addInvoiceWithPayment,
    updateInvoiceDiscount,
    getInvoiceById,
    getPaidInvoices,
    getInvoiceStatistics,
    getAdmissionBillingStatement
} from "../../controllers/NewBill/Billing.Controller.js";
const BillingRouter = express.Router();


BillingRouter.get("/unpaid-invoices", getUnpaidInvoices);
BillingRouter.get("/paid-invoices", getPaidInvoices);
BillingRouter.get("/invoice-statistics", getInvoiceStatistics);
BillingRouter.get("/admission-statement/:admission_id", getAdmissionBillingStatement);
BillingRouter.post("/create-invoice", addInvoice);
BillingRouter.post("/create-invoice-with-payment", addInvoiceWithPayment);
BillingRouter.put("/update-discount/:invoice_id", updateInvoiceDiscount);
BillingRouter.get("/invoice/:id", getInvoiceById);

export default BillingRouter;