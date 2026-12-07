import express from 'express';
import {
    createMAR,
    getAllMAR,
    getMARById
} from '../../controllers/InPatient/mar.Controller.js';

const marRouter = express.Router();

marRouter.post('/', createMAR);
marRouter.get('/', getAllMAR);
marRouter.get('/:id', getMARById);

export default marRouter;
