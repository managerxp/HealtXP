import express from 'express';
import { 
    createOpdCheckIn, 
    getOpdCheckIns,
    createOpdCheckInWithoutPayment
 } from '../../controllers/Onboarding/checkIn.controller.js';

const CheckINRouter = express.Router();


CheckINRouter.post('/opd', createOpdCheckIn);
CheckINRouter.get('/opd', getOpdCheckIns);
CheckINRouter.post('/opd/without-payment', createOpdCheckInWithoutPayment);

export default CheckINRouter;