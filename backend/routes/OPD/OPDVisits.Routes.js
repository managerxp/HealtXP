import express from 'express';
import {
  getActiveVisits,
  getVisitById,
  getTodayVisits,
  updatePatientVitalsAndNotes,
  updateVisitMedicalDetails
} from '../../controllers/OPD/OPDVisits.Controller.js';

const OPDVisitsRouter = express.Router();

OPDVisitsRouter.get('/today', getTodayVisits);
OPDVisitsRouter.get('/active', getActiveVisits);
OPDVisitsRouter.get('/:id', getVisitById);
OPDVisitsRouter.put('/vitals-notes/:id', updatePatientVitalsAndNotes);
OPDVisitsRouter.put('/medical-details/:id', updateVisitMedicalDetails);


export default OPDVisitsRouter;