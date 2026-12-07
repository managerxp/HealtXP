import express from 'express';
import {
    createSurgeryClearance,
    getAllSurgeryClearances,
    getSurgeryClearanceById,
    updateSurgeryClearance,
    deleteSurgeryClearance,
    getClearancesByPatient,
    getClearancesByOrder,
    getClearancesByType,
    updateClearanceStatus,
    bulkCreateSurgeryClearances,
    getGroupedClearancesByOrder
} from '../../controllers/SurgeryModule/surgeryClearance.Controller.js';

const surgeryClearanceRouter = express.Router();

// Routes
surgeryClearanceRouter.post('/', createSurgeryClearance);
surgeryClearanceRouter.post('/bulk', bulkCreateSurgeryClearances);
surgeryClearanceRouter.get('/', getAllSurgeryClearances);
surgeryClearanceRouter.get('/orders/grouped', getGroupedClearancesByOrder);
surgeryClearanceRouter.get('/:id', getSurgeryClearanceById);
surgeryClearanceRouter.put('/:id', updateSurgeryClearance);
surgeryClearanceRouter.delete('/:id', deleteSurgeryClearance);
surgeryClearanceRouter.get('/patients/:patientId/clearances', getClearancesByPatient);
surgeryClearanceRouter.get('/orders/:orderId/clearances', getClearancesByOrder);
surgeryClearanceRouter.get('/clearance-types/:clearanceType/clearances', getClearancesByType);
surgeryClearanceRouter.patch('/:id/status', updateClearanceStatus);

export default surgeryClearanceRouter;