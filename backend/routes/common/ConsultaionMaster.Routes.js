import express from 'express';
import {
  createConsultation,
  getAllConsultations,
  getConsultationById,
  updateConsultation,
  deleteConsultation,
  getConsultationsByEmployee,
} from '../../controllers/common/ConsulationMaster.Controller.js';

const ConsultMasterRouter = express.Router();

ConsultMasterRouter.post('/', createConsultation);
ConsultMasterRouter.get('/', getAllConsultations);
ConsultMasterRouter.get('/:id', getConsultationById);
ConsultMasterRouter.put('/:id', updateConsultation);
ConsultMasterRouter.delete('/:id', deleteConsultation);
ConsultMasterRouter.get('/employee/:emp_id', getConsultationsByEmployee);

export default ConsultMasterRouter;


