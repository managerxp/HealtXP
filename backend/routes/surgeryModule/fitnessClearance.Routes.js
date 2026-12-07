import express from 'express';
import {
    createFitnessClearance,
    getAllFitnessClearances,
    getFitnessClearanceById,
    updateFitnessClearance,
    deleteFitnessClearance,
    getFitnessClearanceByPatientId,
    getFitnessClearanceBySurgeryOrderId
} from '../../controllers/SurgeryModule/fitnessClearance.Controller.js';

const fitnessClearanceRouter = express.Router();


fitnessClearanceRouter.post('/', createFitnessClearance);
fitnessClearanceRouter.get('/', getAllFitnessClearances);
fitnessClearanceRouter.get('/:id', getFitnessClearanceById);
fitnessClearanceRouter.get('/patient/:patientId', getFitnessClearanceByPatientId);
fitnessClearanceRouter.put('/:id', updateFitnessClearance);
fitnessClearanceRouter.delete('/:id', deleteFitnessClearance);
fitnessClearanceRouter.get('/surgeryOrder/:surgeryOrderId', getFitnessClearanceBySurgeryOrderId);

export default fitnessClearanceRouter;