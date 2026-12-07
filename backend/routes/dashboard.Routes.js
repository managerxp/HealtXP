import express from 'express';
import {
  getDashboardStats,
  getTotalPatients,
  getTotalEmployees,
  getTotalAdmissions,
  getTodayAdmissions,
  getTotalOpdVisits,
  getTodayOpdVisits,
  getBedsStats,
  getPendingBills,
  getAccountsStats,
} from '../controllers/dashboard.Controller.js';

const dashboardRouter = express.Router();

// Get all dashboard statistics in one call
dashboardRouter.get('/stats', getDashboardStats);

// Individual statistics endpoints
dashboardRouter.get('/patients/total', getTotalPatients);
dashboardRouter.get('/employees/total', getTotalEmployees);
dashboardRouter.get('/admissions/total', getTotalAdmissions);
dashboardRouter.get('/admissions/today', getTodayAdmissions);
dashboardRouter.get('/opd-visits/total', getTotalOpdVisits);
dashboardRouter.get('/opd-visits/today', getTodayOpdVisits);
dashboardRouter.get('/beds/stats', getBedsStats);
dashboardRouter.get('/billing/pending', getPendingBills);
dashboardRouter.get('/accounts/stats', getAccountsStats);

export default dashboardRouter;
