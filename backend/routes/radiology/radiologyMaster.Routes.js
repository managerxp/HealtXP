import express from 'express';
import {
    createRadiology,
    getAllRadiology,
    getRadiologyById,
    updateRadiology,
    deleteRadiology,
    hardDeleteRadiology,
    bulkDeleteRadiology,
    getRadiologyByModality,
    toggleRadiologyStatus
} from '../../controllers/radiology/radiologyMaster.Controller.js';

const radiologyMasterRouter = express.Router();



radiologyMasterRouter.post('/', createRadiology);
radiologyMasterRouter.get('/', getAllRadiology);
radiologyMasterRouter.get('/:id', getRadiologyById);
radiologyMasterRouter.put('/:id', updateRadiology);
radiologyMasterRouter.delete('/:id', deleteRadiology);
radiologyMasterRouter.delete('/:id/permanent', hardDeleteRadiology);
radiologyMasterRouter.post('/bulk-delete', bulkDeleteRadiology);
radiologyMasterRouter.get('/modality/:modality', getRadiologyByModality);
radiologyMasterRouter.patch('/:id/toggle-status', toggleRadiologyStatus);

export default radiologyMasterRouter;