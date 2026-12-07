import express from 'express';
import {
    createVital,
    getVitals,
    getVitalById,
    getVitalsByCasesheetId,
    getVitalsByPatientId
} from '../../controllers/OPD/opdVitals.Controller.js';

const opdVitalsRouter = express.Router();

opdVitalsRouter.post('/', createVital);
opdVitalsRouter.get('/', getVitals);
opdVitalsRouter.get('/casesheet', getVitalsByCasesheetId);
opdVitalsRouter.get('/patient', getVitalsByPatientId);
opdVitalsRouter.get('/:id', getVitalById);

export default opdVitalsRouter;