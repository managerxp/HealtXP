import express from 'express';
import {
  createInterpretation,
  updateInterpretation,
  verifyInterpretation,
  issueRadiologyReport,
  getInterpretationById,
  getInterpretationByOrderId,
  getInterpretationByFileId,
  getAllInterpretations,
  getPendingInterpretations,
  getPendingVerifications,
  rejectInterpretation,
  deleteInterpretation
} from '../../controllers/Radiology/radiologyInterpretation.Controller.js';

const radiologyInterpretationRouter = express.Router();

// Create / draft interpretation
radiologyInterpretationRouter.post('/', createInterpretation);

// Query interpretations
radiologyInterpretationRouter.get('/', getAllInterpretations);
radiologyInterpretationRouter.get('/pending', getPendingInterpretations);
radiologyInterpretationRouter.get('/pending-verifications', getPendingVerifications);
radiologyInterpretationRouter.get('/order/:order_id', getInterpretationByOrderId);
radiologyInterpretationRouter.get('/file/:file_id', getInterpretationByFileId);
radiologyInterpretationRouter.get('/:id', getInterpretationById);

// Update / lifecycle state transitions
radiologyInterpretationRouter.put('/:id', updateInterpretation);
radiologyInterpretationRouter.put('/:id/verify', verifyInterpretation);
radiologyInterpretationRouter.put('/:id/issue', issueRadiologyReport);
radiologyInterpretationRouter.put('/:id/reject', rejectInterpretation);
radiologyInterpretationRouter.delete('/:id', deleteInterpretation);

export default radiologyInterpretationRouter;
