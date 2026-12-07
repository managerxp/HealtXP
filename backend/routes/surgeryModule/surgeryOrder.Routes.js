import express from 'express';
import {
    createSurgeryOrder,
    getAllSurgeryOrders,
    getSurgeryOrderById,
    updateSurgeryOrder,
    deleteSurgeryOrder,
    getSurgeryOrdersByPatient,
    getSurgeryOrdersByStatus,
    updateSurgeryOrderStatus,
    getScheduledSurgeryOrders,
    getOTScheduledSurgeryOrders,
    getInProgressScheduledSurgeryOrders
} from '../../controllers/SurgeryModule/surgeryOrder.Controller.js';

const surgeryOrdersRouter = express.Router();

// Specific routes first
surgeryOrdersRouter.get('/scheduled', getScheduledSurgeryOrders);
surgeryOrdersRouter.get('/ot-scheduled', getOTScheduledSurgeryOrders);

// Then generic/list routes
surgeryOrdersRouter.post('/', createSurgeryOrder);
surgeryOrdersRouter.get('/', getAllSurgeryOrders);

// Then parameterized routes
surgeryOrdersRouter.get('/patient/:patientId', getSurgeryOrdersByPatient);
surgeryOrdersRouter.get('/status/:status', getSurgeryOrdersByStatus);
surgeryOrdersRouter.get('/in-progress', getInProgressScheduledSurgeryOrders);
surgeryOrdersRouter.put('/:id', updateSurgeryOrder);
surgeryOrdersRouter.patch('/:id/status', updateSurgeryOrderStatus);
surgeryOrdersRouter.get('/:id', getSurgeryOrderById);
surgeryOrdersRouter.delete('/:id', deleteSurgeryOrder);

export default surgeryOrdersRouter;