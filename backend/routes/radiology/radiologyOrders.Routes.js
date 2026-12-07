import express from 'express';
import {
    createRadiologyOrder,
    getAllRadiologyOrders,
    getRadiologyOrderById,
    updateRadiologyOrder,
    deleteRadiologyOrder,
    hardDeleteRadiologyOrder,
    updateOrderStatus,
    getOrdersByPatient,
    getOrdersByStatus,
    getOrderStatistics,
    bulkUpdateOrderStatus,
    getRadiologyOrderStatus
} from '../../controllers/Radiology/radiologyOrders.Controller.js';

const radiologyOrdersRouter = express.Router();


radiologyOrdersRouter.post('/', createRadiologyOrder);
radiologyOrdersRouter.get('/', getAllRadiologyOrders);
radiologyOrdersRouter.get('/ordered', getRadiologyOrderStatus);
radiologyOrdersRouter.get('/statistics', getOrderStatistics);
radiologyOrdersRouter.get('/:id', getRadiologyOrderById);
radiologyOrdersRouter.put('/:id', updateRadiologyOrder);
radiologyOrdersRouter.delete('/:id', deleteRadiologyOrder);

// Additional routes
radiologyOrdersRouter.delete('/:id/permanent', hardDeleteRadiologyOrder);
radiologyOrdersRouter.patch('/:id/status', updateOrderStatus);
radiologyOrdersRouter.get('/patient/:patient_id', getOrdersByPatient);
radiologyOrdersRouter.get('/status/:status', getOrdersByStatus);
radiologyOrdersRouter.post('/bulk/update-status', bulkUpdateOrderStatus);

export default radiologyOrdersRouter;