import express from 'express';
import {
    createNursingCareNote,
    getNursingCareNotesByPatient,
    getNursingCareNotesByCasesheet,
    getNursingCareNoteById,
    updateNursingCareNote,
    deleteNursingCareNote,
    getNursingCareNotesWithFilters,
    getVitalSignsByCasesheet
} from '../../controllers/InPatient/nursingCareNotes.Controller.js';

const nursingCareNotesRouter = express.Router();


nursingCareNotesRouter.post('/', createNursingCareNote);
nursingCareNotesRouter.get('/patient/:patient_id', getNursingCareNotesByPatient);
nursingCareNotesRouter.get('/casesheet/:casesheet_id', getNursingCareNotesByCasesheet);
nursingCareNotesRouter.get('/vitalsigns/:casesheet_id', getVitalSignsByCasesheet);
nursingCareNotesRouter.get('/:note_id', getNursingCareNoteById);
nursingCareNotesRouter.put('/:note_id', updateNursingCareNote);
nursingCareNotesRouter.delete('/:note_id', deleteNursingCareNote);
nursingCareNotesRouter.get('/', getNursingCareNotesWithFilters);
export default nursingCareNotesRouter;