import express from 'express';
import {
  createTicket,
  getAllTickets,
  getMarAdministrationTickets,
  getTicketById,
  updateTicket,
  deleteTicket,
  addStage,
  markStageAsCompleted,
  closeTicket
} from '../../controllers/Tasks/taskTickets.Controller.js';

const taskRouter = express.Router();

// Ticket routes
taskRouter.post('/', createTicket);
taskRouter.get('/', getAllTickets);
taskRouter.get('/mar-administration', getMarAdministrationTickets);

// Stage routes (place before generic /:id to avoid conflicts)
taskRouter.post('/:ticket_id/stages', addStage);
taskRouter.patch('/:stage_id/complete', markStageAsCompleted);
taskRouter.patch('/:ticket_id/close', closeTicket);

// Generic ticket routes
taskRouter.get('/:id', getTicketById);
taskRouter.put('/:id', updateTicket);
taskRouter.delete('/:id', deleteTicket);

export default taskRouter;
