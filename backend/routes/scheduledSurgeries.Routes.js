import express from 'express';
import {
  createScheduledSurgery,
  getAllScheduledSurgeries,
  getScheduledSurgeryById,
  updateScheduledSurgery,
  addPostOpNotes,
  deleteScheduledSurgery,
  getSurgeriesByPatientId
} from '../controllers/scheduledSurgeries.Controller.js';

const scheduledSurgeriesRouter = express.Router();

scheduledSurgeriesRouter.post('/create', createScheduledSurgery);
scheduledSurgeriesRouter.get('/', getAllScheduledSurgeries);
scheduledSurgeriesRouter.get('/:id', getScheduledSurgeryById);
scheduledSurgeriesRouter.put('/:id', updateScheduledSurgery);
scheduledSurgeriesRouter.patch('/:id/post-op-notes', addPostOpNotes);
scheduledSurgeriesRouter.delete('/:id', deleteScheduledSurgery);
scheduledSurgeriesRouter.get('/patient/:patientId', getSurgeriesByPatientId);

export default scheduledSurgeriesRouter;