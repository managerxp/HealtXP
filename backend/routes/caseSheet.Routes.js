import express from 'express';
import {
  createCasesheet,
  getCasesheetById,
  getCasesheetsByPatientId,
  updateCasesheet,
  updateNursingNotes,
  deleteCasesheet,
  getNursingNotes,
  getAllCasesheets,
  getInpatientCasesheets,
  getInpatientsByEmpId,
  updateExaminationFields,
  getEmergencyInpatients,
  getOPDCasesheets,
  getOPDpatientsByEmpId,
  getEmergencyCaseSheet,
  getIPDConversionCasesheets,
  convertOPDtoIPD
} from '../controllers/caseSheet.Controller.js';

const caseSheetRouter = express.Router();

// Casesheet routes
caseSheetRouter.get('/', getAllCasesheets); 
caseSheetRouter.get('/inpatients', getInpatientCasesheets); 
caseSheetRouter.get('/patient/:patientId', getCasesheetsByPatientId); 
caseSheetRouter.get('/emergency', getEmergencyCaseSheet);
caseSheetRouter.get('/ipd-conversion', getIPDConversionCasesheets);
caseSheetRouter.get('/:id', getCasesheetById); 
caseSheetRouter.get('/opd/:hospital_id', getOPDCasesheets);
caseSheetRouter.get('/:id/nursing-notes', getNursingNotes); 
caseSheetRouter.post('/', createCasesheet); 
caseSheetRouter.put('/:id', updateCasesheet); 
caseSheetRouter.put('/examination/:id', updateExaminationFields);
caseSheetRouter.patch('/:id/nursing-notes', updateNursingNotes); 
caseSheetRouter.delete('/:id', deleteCasesheet); 
caseSheetRouter.get('/inpatients/employee/:empId', getInpatientsByEmpId);
caseSheetRouter.get('/opd/employee/:empId', getOPDpatientsByEmpId);
caseSheetRouter.put('/convert-to-ipd/:id', convertOPDtoIPD);



export default caseSheetRouter;