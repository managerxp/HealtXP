import express from 'express';
import {
  createBedAllocation,
  getAllBedAllocations,
  getBedAllocationById,
  updateBedAllocation,
  dischargePatient,
  deleteBedAllocation,
  getAvailableBeds,
  getPatientBedHistory,
  getActiveBedAllocationByPatientId,
  releaseBed,
  transferBed
} from '../controllers/bedAllocations.Controller.js';

const bedAllocationsRouter = express.Router();

// Bed allocation routes
bedAllocationsRouter.post('/create', createBedAllocation);
bedAllocationsRouter.get('/', getAllBedAllocations);
bedAllocationsRouter.get('/allocations/:allocation_id', getBedAllocationById);
bedAllocationsRouter.put('/allocations/:allocation_id', updateBedAllocation);
bedAllocationsRouter.post('/allocations/:allocation_id/discharge', dischargePatient);
bedAllocationsRouter.delete('/allocations/:allocation_id', deleteBedAllocation);
bedAllocationsRouter.get('/patients/active/:patient_id', getActiveBedAllocationByPatientId);

// New routes for bed release and transfer
bedAllocationsRouter.post('/allocations/:allocation_id/release', releaseBed);
bedAllocationsRouter.post('/allocations/:allocation_id/transfer', transferBed);

// Utility routes
bedAllocationsRouter.get('/beds/available', getAvailableBeds);
bedAllocationsRouter.get('/patients/:patient_id/bed-history', getPatientBedHistory);

export default bedAllocationsRouter;