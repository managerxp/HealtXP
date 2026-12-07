import express from 'express';
import {
  createEmergencyTriage,
  getAllEmergencyTriage,
  getEmergencyTriageById,
  getTriageByPatientId,
  updateEmergencyTriage,
  deleteEmergencyTriage,
  getTriageStatistics
} from '../controllers/emergencyTriage.Controller.js';

const EmergencyTriageRouter = express.Router();

// Emergency Triage Routes
EmergencyTriageRouter.post('/create', createEmergencyTriage);
EmergencyTriageRouter.get('/', getAllEmergencyTriage);
EmergencyTriageRouter.get('/stats/overview', getTriageStatistics);
EmergencyTriageRouter.get('/patient/:patientId', getTriageByPatientId);
EmergencyTriageRouter.get('/:id', getEmergencyTriageById);
EmergencyTriageRouter.put('/:id', updateEmergencyTriage);
EmergencyTriageRouter.delete('/:id', deleteEmergencyTriage);

export default EmergencyTriageRouter;