import express from 'express';
import {
  createAdvancePayment,
    getAdvancePayments,
    getAdvancePaymentsByPatient
} from '../../controllers/BillingModule/advancePayment.Controller.js';

const advancePaymentRouter = express.Router();

advancePaymentRouter.post('/', createAdvancePayment);
advancePaymentRouter.get('/', getAdvancePayments);
advancePaymentRouter.get('/patient/:patient_id', getAdvancePaymentsByPatient);

export default advancePaymentRouter;
