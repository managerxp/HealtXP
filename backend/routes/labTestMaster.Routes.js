import express from 'express';
import {
  createMasterLabTest,
  getAllMasterLabTests,
  getMasterLabTestById,
  updateMasterLabTest,
  deleteMasterLabTest,
  importStandardLabTests
} from '../controllers/labTestMaster.Controller.js';

const labTestMasterRouter = express.Router();


labTestMasterRouter.get('/', getAllMasterLabTests);
labTestMasterRouter.post('/create', createMasterLabTest);
labTestMasterRouter.post('/import-standard', importStandardLabTests);
labTestMasterRouter.get('/:id', getMasterLabTestById);
labTestMasterRouter.put('/:id', updateMasterLabTest);
labTestMasterRouter.delete('/:id', deleteMasterLabTest);

export default labTestMasterRouter;