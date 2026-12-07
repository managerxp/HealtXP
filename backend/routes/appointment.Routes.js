import express from 'express';
import {
  getAllAppointments,
  getAppointmentById,
  createAppointment,
  updateAppointment,
  deleteAppointment,
  getAppointmentsByPatientId,
  getAppointmentsByEmpId,
  getTodayAppointmentsCount,
  cancelAppointment,
  rescheduleAppointment
} from '../controllers/appointment.Controller.js';

const router = express.Router();

router.get('/today-count', getTodayAppointmentsCount);
router.get('/', getAllAppointments);
router.get('/:id', getAppointmentById);
router.post('/', createAppointment);
router.put('/:id', updateAppointment);
router.put('/:id/cancel', cancelAppointment);
router.put('/:id/reschedule', rescheduleAppointment); 
router.delete('/:id', deleteAppointment);
router.get('/patient/:patientId', getAppointmentsByPatientId);
router.get('/employee/:empId', getAppointmentsByEmpId);

export default router;