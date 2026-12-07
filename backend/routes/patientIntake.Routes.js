import express from 'express';
import {
  createPatientIntakeForm,
  getPatientIntakeForms,
  getIntakeFormById,
  updatePatientIntakeForm,
  deletePatientIntakeForm,
  getIntakeFormsWithFilters
} from '../controllers/patientIntake.Controller.js';

const patientIntakeRouter = express.Router();

patientIntakeRouter.post('/create', createPatientIntakeForm);
patientIntakeRouter.get('/patient/:patient_id', getPatientIntakeForms);
patientIntakeRouter.get('/:intake_id', getIntakeFormById);
patientIntakeRouter.put('/:intake_id', updatePatientIntakeForm);
patientIntakeRouter.delete('/:intake_id', deletePatientIntakeForm);
patientIntakeRouter.get('/', getIntakeFormsWithFilters);

export default patientIntakeRouter;