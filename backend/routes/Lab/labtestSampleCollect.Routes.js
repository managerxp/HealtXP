import express from 'express';
import {
  createSampleCollection,
  updateSampleCollection,
  getSampleCollectionById,
  getSampleCollectionsByTestOrderId,
  getSampleCollectionsByPatientId,
  getSampleCollectionsByStatus,
  deleteSampleCollection,
  getAllSampleCollections,
  updateSampleCollectionStatus,
  verifySampleCollection,
  getSampleVerificationHistory,
  getPendingSampleCollections,
  getSampleRejectedVerificationHistory
} from '../../controllers/Lab/labTestSampleCollect.Controller.js';

const labTestSampleCollectRouter = express.Router();


labTestSampleCollectRouter.post('/', createSampleCollection);
labTestSampleCollectRouter.get('/', getAllSampleCollections);
labTestSampleCollectRouter.get('/pending', getPendingSampleCollections);
labTestSampleCollectRouter.get('/verified', getSampleVerificationHistory);
labTestSampleCollectRouter.get('/verifyed', getSampleVerificationHistory);
labTestSampleCollectRouter.get('/rejected', getSampleRejectedVerificationHistory);
labTestSampleCollectRouter.get('/test-order/:test_order_id', getSampleCollectionsByTestOrderId);
labTestSampleCollectRouter.get('/patient/:patient_id', getSampleCollectionsByPatientId);
labTestSampleCollectRouter.get('/status/:status', getSampleCollectionsByStatus);
labTestSampleCollectRouter.get('/:id', getSampleCollectionById);
labTestSampleCollectRouter.put('/:id', updateSampleCollection);
labTestSampleCollectRouter.patch('/:id/verify', verifySampleCollection);
labTestSampleCollectRouter.delete('/:id', deleteSampleCollection);
labTestSampleCollectRouter.patch('/:id/status', updateSampleCollectionStatus);

export default labTestSampleCollectRouter;