import express from 'express';
import {
    createIPDDischargeClearance,
    getIPDDischargeClearanceById,
    getIPDDischargeClearanceByDischargeId,
    getIPDDischargeClearanceByAdmissionId,
    getIPDDischargeClearanceByCasesheetId,
    getAllIPDDischargeClearances,
    updateIPDDischargeClearance,
    deleteIPDDischargeClearance,
    checkDischargeClearanceExists
} from '../../controllers/InPatient/ipdClerance.Controller.js';

const ipdCleranceRouter = express.Router();


ipdCleranceRouter.post('/', createIPDDischargeClearance);
ipdCleranceRouter.get('/', getAllIPDDischargeClearances);
ipdCleranceRouter.get('/:clearance_id', getIPDDischargeClearanceById);
ipdCleranceRouter.get('/discharge/:disharge_id', getIPDDischargeClearanceByDischargeId);
ipdCleranceRouter.get('/admission/:admission_id', getIPDDischargeClearanceByAdmissionId);
ipdCleranceRouter.get('/casesheet/:casesheet_id', getIPDDischargeClearanceByCasesheetId);
ipdCleranceRouter.get('/check/:disharge_id', checkDischargeClearanceExists);
ipdCleranceRouter.put('/:clearance_id', updateIPDDischargeClearance);
ipdCleranceRouter.delete('/:clearance_id', deleteIPDDischargeClearance);

export default ipdCleranceRouter;