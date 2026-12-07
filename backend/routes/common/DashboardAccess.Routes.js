import express from 'express';
import {
  createDashboardAccess,
  getDashboardAccess,
  checkDashboardAccess,
  deleteDashboardAccess
} from '../../controllers/common/DasboardAccess.Controller.js';

const DashboardAccessRouter = express.Router();

DashboardAccessRouter.post('/', createDashboardAccess);
DashboardAccessRouter.get('/', getDashboardAccess);
DashboardAccessRouter.get('/check', checkDashboardAccess);
DashboardAccessRouter.delete('/:id', deleteDashboardAccess);

export default DashboardAccessRouter;