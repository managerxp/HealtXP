import express from 'express';
import {
  createInsurance,
  getAllInsurance,
  getInsuranceById,
  getInsuranceByPatientId,
  updateInsurance,
  deleteInsurance,
  getInsuranceStats,
  validateInsurance
} from '../controllers/insurance.Controller.js';

const insuranceRouter = express.Router();

// Insurance routes
insuranceRouter.post('/create', createInsurance);
insuranceRouter.get('/', getAllInsurance);
insuranceRouter.get('/stats', getInsuranceStats);
insuranceRouter.get('/validate', validateInsurance);
insuranceRouter.get('/patient/:patient_id', getInsuranceByPatientId);
insuranceRouter.get('/:id', getInsuranceById);
insuranceRouter.put('/:id', updateInsurance);
insuranceRouter.delete('/:id', deleteInsurance);

export default insuranceRouter;