import express from 'express';
import {
  createCheckIn,
  getCheckIns,
  getCheckInById,
  getCheckInByAppointmentId,
  updateCheckIn,
  deleteCheckIn,
  getCheckInsByPatientId,
  getCheckInOPD,
  createInpatientCheckIn, 
  getCheckInInpatient 
} from '../controllers/checkin.Controller.js';

const checkInRouter = express.Router();

// Check-in routes
checkInRouter.get('/', getCheckIns);
checkInRouter.post('/create', createCheckIn);
checkInRouter.get('/opd', getCheckInOPD);
checkInRouter.get('/inpatient', getCheckInInpatient);
checkInRouter.get('/:id', getCheckInById);
checkInRouter.get('/appointment/:appointment_id', getCheckInByAppointmentId);
checkInRouter.put('/:id', updateCheckIn);
checkInRouter.delete('/:id', deleteCheckIn);
checkInRouter.get('/patients/:patient_id', getCheckInsByPatientId);
checkInRouter.post('/create-inpatient', createInpatientCheckIn); // Add this route



export default checkInRouter;
