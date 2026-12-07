import express from 'express';
import {
  createBilling,
  getAllBilling,
    getBillingById,
    updateBilling,
    deleteBilling,
    getBillingSummary,
    settleBilling,
    getBillingByCasesheetId,
    updatePaymentStatus,
    processBillingPayment,
    groupByPatientAndCasesheet,
    updateServiceBillAmount
} from '../../controllers/BillingModule/Billing.Controller.js';

const billingRouter = express.Router();

billingRouter.post('/billings', createBilling);
billingRouter.get('/billings', getAllBilling);
billingRouter.get('/billings/grouped', groupByPatientAndCasesheet);
billingRouter.get('/billings/:billing_id', getBillingById);
billingRouter.put('/billings/:billing_id', updateBilling);
billingRouter.post('/billings/:billing_id/payment', processBillingPayment);
billingRouter.patch('/billings/:billing_id/payment-status', updatePaymentStatus);
billingRouter.delete('/billings/:billing_id', deleteBilling);
billingRouter.get('/billings/summary/:patient_id', getBillingSummary);
billingRouter.patch('/billings/:billing_id/settle', settleBilling);
billingRouter.get('/billings/casesheet/:casesheet_id', getBillingByCasesheetId);
billingRouter.patch('/billings/service/:service_consumed_id/update-amount', updateServiceBillAmount);

export default billingRouter;


