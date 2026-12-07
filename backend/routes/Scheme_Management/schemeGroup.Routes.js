import express from 'express';
import {
    getAllSchemeGroupPrices,
    createSchemeGroupPrice,
    updateSchemeGroupPrice,
    deleteSchemeGroupPrice
} from '../../controllers/Scheme_Management/schemeGroup.Controller.js';

const schemeGroupRouter = express.Router();

schemeGroupRouter.get('/', getAllSchemeGroupPrices);
schemeGroupRouter.post('/', createSchemeGroupPrice);
schemeGroupRouter.put('/:id', updateSchemeGroupPrice);
schemeGroupRouter.delete('/:id', deleteSchemeGroupPrice);

export default schemeGroupRouter;
