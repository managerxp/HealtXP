import express from 'express';
import {
    getAllLonicCodes,
    getLonicCodesByClass
} from '../../controllers/Lab/LonicCodesMaster.Controller.js';

const lonicCodesRouter = express.Router();

lonicCodesRouter.get('/', getAllLonicCodes);
lonicCodesRouter.get('/by-class', getLonicCodesByClass);

export default lonicCodesRouter;

