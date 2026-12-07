import express from 'express';
import {
  createPayment,
  getAllPayments,
  getPaymentById
} from '../../controllers/BillingModule/payments.Controller.js';

const paymentsRouter = express.Router();

paymentsRouter.post('/', createPayment);
paymentsRouter.get('/', getAllPayments);
paymentsRouter.get('/:payment_id', getPaymentById);

export default paymentsRouter;