import express from 'express';
import {
    createInsuranceCompany,
    getAllInsuranceCompanies,
    getInsuranceCompanyById,
    updateInsuranceCompany,
    deleteInsuranceCompany
} from '../../../controllers/Insurance_Management/InsuranceMasters/InsuranceMaster.Controller.js';

const InsuranceMasterRouter = express.Router();

InsuranceMasterRouter.post('/', createInsuranceCompany);
InsuranceMasterRouter.get('/', getAllInsuranceCompanies);
InsuranceMasterRouter.get('/:id', getInsuranceCompanyById);
InsuranceMasterRouter.put('/:id', updateInsuranceCompany);
InsuranceMasterRouter.delete('/:id', deleteInsuranceCompany);

export default InsuranceMasterRouter;
