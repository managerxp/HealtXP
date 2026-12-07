import express from 'express';
import {
    getAllSchemePercentageDiscounts,
    createSchemePercentageDiscount,
    updateSchemePercentageDiscount,
    deleteSchemePercentageDiscount
} from '../../controllers/Scheme_Management/schemePercentage.Controller.js';    


const schemePercentageRouter = express.Router();


schemePercentageRouter.get('/', getAllSchemePercentageDiscounts);
schemePercentageRouter.post('/', createSchemePercentageDiscount);
schemePercentageRouter.put('/:id', updateSchemePercentageDiscount);
schemePercentageRouter.delete('/:id', deleteSchemePercentageDiscount);

export default schemePercentageRouter;