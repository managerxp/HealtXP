import express from 'express';
import {
  createCompleteSurgery,
  getCompleteSurgeryDetails,
  updateScheduleStatus,
  addTeamMember,
  removeTeamMember,
  updateActualTimes
} from '../../controllers/SurgeryModule/surgeryPlans.Controlller.js';

const surgeryPlansRouter = express.Router();

surgeryPlansRouter.post('/', createCompleteSurgery);
surgeryPlansRouter.get('/:order_id', getCompleteSurgeryDetails);
surgeryPlansRouter.put('/schedule/:schedule_id/status', updateScheduleStatus);
surgeryPlansRouter.put('/schedule/:schedule_id/times', updateActualTimes);
surgeryPlansRouter.post('/schedule/:schedule_id/team', addTeamMember);
surgeryPlansRouter.delete('/team/:team_id', removeTeamMember);

export default surgeryPlansRouter;