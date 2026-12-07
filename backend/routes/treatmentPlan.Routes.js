import express from 'express';
import {
  createTreatmentPlan,
  getAllTreatmentPlans,
  getTreatmentPlanById,
  updateTreatmentPlan,
  deleteTreatmentPlan,
  getTreatmentPlansByPatientId,
  getTreatmentPlansByCasesheetId
} from '../controllers/treatmentPlan.Controller.js';

const TreatmentPlanRouter = express.Router();

TreatmentPlanRouter.post('/create', createTreatmentPlan);
TreatmentPlanRouter.get('/', getAllTreatmentPlans);
TreatmentPlanRouter.get('/:id', getTreatmentPlanById);
TreatmentPlanRouter.put('/:id', updateTreatmentPlan);
TreatmentPlanRouter.delete('/:id', deleteTreatmentPlan);
TreatmentPlanRouter.get('/patient/:patientId', getTreatmentPlansByPatientId);
TreatmentPlanRouter.get('/casesheet/:casesheetId', getTreatmentPlansByCasesheetId);

export default TreatmentPlanRouter;