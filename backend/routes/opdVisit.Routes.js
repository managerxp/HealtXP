import { createOpdFollowUpVisit,
    getAllOpdVisits,
    getTodayOpdVisits,
    getOpdVisitsByDate,
 } from '../controllers/opdVisit.Controller.js';
import express from 'express';


const opdVisistRouter = express.Router();

opdVisistRouter.post('/opd/follow-up', createOpdFollowUpVisit);
opdVisistRouter.get('/', getAllOpdVisits);
opdVisistRouter.get('/today', getTodayOpdVisits);
opdVisistRouter.get('/date', getOpdVisitsByDate);

export default opdVisistRouter;