import express from 'express';
import {
  getActiveVisits,
  getVisitById,
  getTodayVisits,
  updatePatientVitalsAndNotes,
  updateVisitMedicalDetails,
  completeNurseTriage,
  getOpFlowConfig,
  updateHospitalOpFlowConfig,
  updateDoctorOpFlowConfig,
  getVitalsSettings,
  updateVitalsSettings
} from '../../controllers/OPD/OPDVisits.Controller.js';

const OPDVisitsRouter = express.Router();

OPDVisitsRouter.get('/today', getTodayVisits);
OPDVisitsRouter.get('/active', getActiveVisits);
OPDVisitsRouter.get('/op-flow-config', getOpFlowConfig);
OPDVisitsRouter.put('/op-flow-config/hospital', updateHospitalOpFlowConfig);
OPDVisitsRouter.put('/op-flow-config/doctor/:employee_id', updateDoctorOpFlowConfig);
OPDVisitsRouter.put('/vitals-notes/:id', updatePatientVitalsAndNotes);
OPDVisitsRouter.get('/vitals-settings', getVitalsSettings);
OPDVisitsRouter.put('/vitals-settings', updateVitalsSettings);
OPDVisitsRouter.put('/medical-details/:id', updateVisitMedicalDetails);
OPDVisitsRouter.put('/:id/send-to-doctor', completeNurseTriage);
OPDVisitsRouter.get('/:id', getVisitById);

export default OPDVisitsRouter;
