import express from 'express';
import {
  createPreAuthDraft,
  getPreAuthById,
  updatePreAuthDraft,
  getEditPreAuthByPatient,
  getAllDraftPreAuths,
  submitPreAuth
} from '../../../controllers/Insurance_Management/PreAuthorization/PreAuth.Controller.js';

const preauthRouter = express.Router();

preauthRouter.post('/', createPreAuthDraft);
preauthRouter.post('/:preauthId/submit', submitPreAuth);
preauthRouter.get('/drafts', getAllDraftPreAuths);
preauthRouter.get('/:id', getPreAuthById);

preauthRouter.get('/edit-by-patient-id/:patientId', getEditPreAuthByPatient);
preauthRouter.put('/:id', updatePreAuthDraft);

export default preauthRouter;