import express from 'express';
import {
  createEmergencyRegistration,
  getAllEmergencyRegistrations,
  getEmergencyRegistrationById,
  getActiveEmergencyRegistrations
} from '../../controllers/Emergency/EmergencyPatientRegistration.Controller.js';

const EmergencyPatientRegistraionRouter = express.Router();

// Routes
EmergencyPatientRegistraionRouter.post('/', createEmergencyRegistration);
EmergencyPatientRegistraionRouter.get('/', getAllEmergencyRegistrations);
EmergencyPatientRegistraionRouter.get('/active', getActiveEmergencyRegistrations);
EmergencyPatientRegistraionRouter.get('/:id', getEmergencyRegistrationById);

export default EmergencyPatientRegistraionRouter;