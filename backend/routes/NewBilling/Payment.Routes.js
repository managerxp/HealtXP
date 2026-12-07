import express from "express";
import { 
    createPayment,
    getPaymentsByHospital
} from '../../controllers/NewBill/Payment.Controller.js';

const InvoicePaymentRouter = express.Router();

InvoicePaymentRouter.post('/', createPayment);
InvoicePaymentRouter.get('/', getPaymentsByHospital);

export default InvoicePaymentRouter;