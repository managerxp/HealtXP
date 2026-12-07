import express from 'express';
import {
    getAllAccounts,
    getAccountsByDateRange
} from '../../controllers/BillingModule/accounts.Controller.js';

const accountsRouter = express.Router();


accountsRouter.get('/', getAllAccounts);
accountsRouter.get('/date-range', getAccountsByDateRange);

export default accountsRouter;
