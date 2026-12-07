import express from 'express';
import {
  getStatusLog
} from '../../../controllers/Insurance_Management/PreAuthorization/PreAuthStatus.Controller.js';

const preauthStatusRouter = express.Router();

preauthStatusRouter.get('/:id/status-log', getStatusLog);

export default preauthStatusRouter;