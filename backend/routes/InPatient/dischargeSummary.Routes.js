import express from 'express';
import {
    createDischargeSummary,
    getDischargeSummariesByPatient,
    getDischargeSummariesByCasesheet,
    getDischargeSummaryByAdmission,
    getDischargeSummaryById,
    updateDischargeSummary,
    deleteDischargeSummary,
    getDischargeSummariesWithFilters,
    getAllDischargeSummaries
} from '../../controllers/InPatient/dischargeSummary.Controller.js';

const dischargeSummaryRoutes = express.Router();


dischargeSummaryRoutes.post('/', createDischargeSummary);
dischargeSummaryRoutes.get('/', getAllDischargeSummaries);
dischargeSummaryRoutes.get('/filter', getDischargeSummariesWithFilters);
dischargeSummaryRoutes.get('/:summary_id', getDischargeSummaryById);
dischargeSummaryRoutes.put('/:summary_id', updateDischargeSummary);
dischargeSummaryRoutes.delete('/:summary_id', deleteDischargeSummary);
dischargeSummaryRoutes.get('/patients/:patient_id', getDischargeSummariesByPatient);
dischargeSummaryRoutes.get('/casesheets/:casesheet_id', getDischargeSummariesByCasesheet);
dischargeSummaryRoutes.get('/admissions/:admission_id', getDischargeSummaryByAdmission);

export default dischargeSummaryRoutes;   