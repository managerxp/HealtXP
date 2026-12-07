// preSurgeryVitals.routes.js
import express from 'express';
import {
  createPreSurgeryVitals,
  getAllPreSurgeryVitals,
  getPreSurgeryVitalsById,
  getPreSurgeryVitalsByPatientId,
  getPreSurgeryVitalsByOrderId,
  updatePreSurgeryVitals,
  deletePreSurgeryVitals,
  deletePreSurgeryVitalsByPatientId
} from '../../controllers/SurgeryModule/preSurgeryVitals.Controller.js';

const preSurgeryVitals = express.Router();

// List routes first
preSurgeryVitals.post('/', createPreSurgeryVitals);
preSurgeryVitals.get('/', getAllPreSurgeryVitals);

// Specific path routes before parameterized routes
preSurgeryVitals.get('/patient/:patientId', getPreSurgeryVitalsByPatientId);
preSurgeryVitals.get('/order/:orderId', getPreSurgeryVitalsByOrderId);
preSurgeryVitals.delete('/patient/:patientId', deletePreSurgeryVitalsByPatientId);

// Parameterized routes at the end
preSurgeryVitals.get('/:id', getPreSurgeryVitalsById);
preSurgeryVitals.put('/:id', updatePreSurgeryVitals);
preSurgeryVitals.delete('/:id', deletePreSurgeryVitals);

export default preSurgeryVitals;