import express from 'express';
import {
  createReferral,
  getAllReferrals,
  getReferralById,
  updateReferral,
  deleteReferral,
  getReferralsByPatientId,
  getReferralsByDepartment,
  getReferralStats
} from '../controllers/referrals.Controller.js';

const referralRouter = express.Router();

// Referral routes

referralRouter.get('/', getAllReferrals);
referralRouter.post('/create', createReferral);
referralRouter.get('/referrals/stats', getReferralStats);
referralRouter.get('/referrals/:id', getReferralById);
referralRouter.put('/referrals/:id', updateReferral);
referralRouter.delete('/referrals/:id', deleteReferral);
referralRouter.get('/patients/:patientId/referrals', getReferralsByPatientId);
referralRouter.get('/departments/:department/referrals', getReferralsByDepartment);

export default referralRouter;