import express from 'express';
import {
  createLabTestResult,
  getAllLabTestResults,
  getLabTestResultById,
  uploadImage,
  getLabTestResultsByCaseSheetId,
  getPendingInterpretationResults
} from '../../controllers/Lab/LabTestResultEntry.Controller.js';

const labTestResultEntryRouter = express.Router();


labTestResultEntryRouter.post('/', uploadImage, createLabTestResult);
labTestResultEntryRouter.get('/', getAllLabTestResults);
labTestResultEntryRouter.get('/pending-interpretation', getPendingInterpretationResults);
labTestResultEntryRouter.get('/:id', getLabTestResultById);
labTestResultEntryRouter.get('/caseSheet/:casesheet_id', getLabTestResultsByCaseSheetId);

export default labTestResultEntryRouter;