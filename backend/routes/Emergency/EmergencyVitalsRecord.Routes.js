
import express from 'express';
import {
  createVitalSign,
  getAllVitalSigns,
  getVitalSignById,
  getVitalSignsByEmergencyId,
  getPendingVitalSignsWithPatientInfo
} from '../../controllers/Emergency/EmergencyVitalsRecord.Controller.js';

const EmergencyVitalsRouter = express.Router();


EmergencyVitalsRouter.post('/', createVitalSign);
EmergencyVitalsRouter.get('/', getAllVitalSigns);
EmergencyVitalsRouter.get('/pending', getPendingVitalSignsWithPatientInfo);
EmergencyVitalsRouter.get('/:id', getVitalSignById);
EmergencyVitalsRouter.get('/emergency/:emergency_id/vital-signs', getVitalSignsByEmergencyId);

export default EmergencyVitalsRouter;