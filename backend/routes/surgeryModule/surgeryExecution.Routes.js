import express from 'express';
import {
    createSurgeryExecution,
    getAllSurgeryExecutions,
    getSurgeryExecutionById,
    updateSurgeryExecution,
    deleteSurgeryExecution,
    getSurgeryExecutionsByScheduleId,
    getSurgeryExecutionsByPatientId,
    getSurgeryExecutionsByOutcome,
    getSurgeryExecutionsByPatientStatus,
    getSurgeryExecutionStatistics
} from '../../controllers/surgeryModule/surgeryExecution.controller.js';

const surgeryExecutionRouter = express.Router();


surgeryExecutionRouter.post('/', createSurgeryExecution);
surgeryExecutionRouter.get('/', getAllSurgeryExecutions);
surgeryExecutionRouter.get('/:id', getSurgeryExecutionById);
surgeryExecutionRouter.put('/:id', updateSurgeryExecution);
surgeryExecutionRouter.delete('/:id', deleteSurgeryExecution);
surgeryExecutionRouter.get('/schedule/:scheduleId', getSurgeryExecutionsByScheduleId);
surgeryExecutionRouter.get('/patient/:patientId', getSurgeryExecutionsByPatientId);
surgeryExecutionRouter.get('/outcome/:outcome', getSurgeryExecutionsByOutcome);
surgeryExecutionRouter.get('/status/:status', getSurgeryExecutionsByPatientStatus);
surgeryExecutionRouter.get('/statistics/overview', getSurgeryExecutionStatistics);

export default surgeryExecutionRouter;