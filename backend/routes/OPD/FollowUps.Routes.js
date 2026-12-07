import express from 'express';
import {
    createFollowUp,
    getTodayFollowUps
} from '../../controllers/OPD/FollowUps.Controller.js';

const FollowUpsRouter = express.Router();

FollowUpsRouter.post('/', createFollowUp);
FollowUpsRouter.get('/today', getTodayFollowUps);

export default FollowUpsRouter;