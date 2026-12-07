import express from 'express';
import {
  createClinicalDecision,
  getAllClinicalDecisions,
  getClinicalDecisionById,
  getDecisionsByEmergencyId,
  getTodayClinicalDecisionsDetails,
  getAdmittedDecisionsDetails
} from '../../controllers/Emergency/EmergencyDescision.Controller.js';

const EmergencyDecisionRouter = express.Router();


EmergencyDecisionRouter.post('/', createClinicalDecision);
EmergencyDecisionRouter.get('/', getAllClinicalDecisions);
EmergencyDecisionRouter.get('/today', getTodayClinicalDecisionsDetails);
EmergencyDecisionRouter.get('/admitted', getAdmittedDecisionsDetails);
EmergencyDecisionRouter.get('/:id', getClinicalDecisionById);
EmergencyDecisionRouter.get('/emergency/:emergencyId', getDecisionsByEmergencyId);


export default EmergencyDecisionRouter;