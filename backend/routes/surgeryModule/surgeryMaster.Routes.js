import express from 'express';
import {
    createSurgery,
    updateSurgery,
    toggleSurgeryStatus,
    deleteSurgery,
    hardDeleteSurgery,
    getAllSurgeries,
    getSurgeryById,
    getActiveSurgeries,
    getSurgerySpecialties
} from '../../controllers/SurgeryModule/surgeryMaster.Controller.js';
import {
    authenticateToken,
    optionalAuthenticateToken
} from '../../middleware/authMiddleware.js';
import {
    enforceHospitalIsolation,
    requireOtPermission
} from '../../middleware/otRbac.middleware.js';

const surgeryMasterRouter = express.Router();

surgeryMasterRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

surgeryMasterRouter.post('/', authenticateToken, requireOtPermission('MANAGE_SURGERY_MASTER'), createSurgery);
surgeryMasterRouter.get('/', getAllSurgeries);
surgeryMasterRouter.get('/active', getActiveSurgeries);
surgeryMasterRouter.get('/specialties', getSurgerySpecialties);
surgeryMasterRouter.get('/:id', getSurgeryById);
surgeryMasterRouter.put('/:id', authenticateToken, requireOtPermission('MANAGE_SURGERY_MASTER'), updateSurgery);
surgeryMasterRouter.patch('/:id/status', authenticateToken, requireOtPermission('MANAGE_SURGERY_MASTER'), toggleSurgeryStatus);
surgeryMasterRouter.delete('/:id', authenticateToken, requireOtPermission('MANAGE_SURGERY_MASTER'), deleteSurgery);
surgeryMasterRouter.delete('/:id/permanent', authenticateToken, requireOtPermission('MANAGE_SURGERY_MASTER'), hardDeleteSurgery);

export default surgeryMasterRouter;
