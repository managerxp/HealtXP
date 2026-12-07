import express from 'express';
import { 
  getOpdCasesheets, 
  getAllCasesheets, 
  getCasesheetById,
  updateCasesheetDetails,
  updateCasesheetMedicalDetails 
} from '../../controllers/Onboarding/CaseSheet.Controller.js';

const CaseSheetRouter = express.Router();


CaseSheetRouter.get('/opd', getOpdCasesheets);
CaseSheetRouter.get('/', getAllCasesheets);
CaseSheetRouter.get('/:id', getCasesheetById);
CaseSheetRouter.put('/:id', updateCasesheetDetails);
CaseSheetRouter.put('/medical-details/:id', updateCasesheetMedicalDetails);

export default CaseSheetRouter;