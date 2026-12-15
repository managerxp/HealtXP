import pool from "../../config/database.js";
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
// The billing screen does not ask for a visit: attach today's OPD visit so the bill stays on it.
const linkTodaysVisit = async (req, res, next) => {
  try {
    const { visits_id, patient_id } = req.body;
    if (!visits_id && Number(patient_id)) {
      const { rows } = await pool.query(
        "SELECT visit_id FROM opd_visits WHERE patient_id = $1 AND visit_date::date = CURRENT_DATE ORDER BY created_at DESC LIMIT 1",
        [patient_id],
      );
      if (rows[0]) req.body.visits_id = rows[0].visit_id;
    }
    next();
  } catch (error) {
    next(error);
  }
};

BillingRouter.post("/create-invoice", linkTodaysVisit, addInvoice);
BillingRouter.post("/create-invoice-with-payment", linkTodaysVisit, addInvoiceWithPayment);
BillingRouter.put("/update-discount/:invoice_id", updateInvoiceDiscount);
BillingRouter.get("/invoice/:id", getInvoiceById);

export default BillingRouter;