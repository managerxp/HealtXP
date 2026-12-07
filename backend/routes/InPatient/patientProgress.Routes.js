import express from 'express';
import {
    createProgressNote,
    getProgressNotesByPatient,
    getProgressNotesByCasesheet,
    getProgressNoteById,
    updateProgressNote,
    deleteProgressNote,
    getProgressNotesWithFilters
} from '../../controllers/InPatient/patientProgress.Controller.js';

const patientProgressRouter = express.Router();


patientProgressRouter.post('/', createProgressNote);
patientProgressRouter.get('/search', getProgressNotesWithFilters);
patientProgressRouter.get('/patient/:patient_id', getProgressNotesByPatient);
patientProgressRouter.get('/casesheet/:casesheet_id', getProgressNotesByCasesheet);
patientProgressRouter.get('/:progress_id', getProgressNoteById);
patientProgressRouter.put('/:progress_id', updateProgressNote);
patientProgressRouter.delete('/:progress_id', deleteProgressNote);
export default patientProgressRouter;