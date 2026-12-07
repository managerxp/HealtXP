import express from 'express';
import {
  createSlots,
  getSlots,
  getSlotById,
  updateSlot,
  deleteSlot,
  bulkDeleteSlots,
  reserveTimeSlot,
  releaseTimeSlot,
  bookTimeSlot,
  getSlotsByEmployeeId
} from '../controllers/masterslot.Controller.js';

const router = express.Router();

// Create slots
router.post('/slots', createSlots);

// Get all slots with optional filters
router.get('/', getSlots);

// Get single slot
router.get('/slots/:id', getSlotById);

// Update slot
router.put('/update/:id', updateSlot);

// Delete slot
router.delete('/slots/delete/:id', deleteSlot);

// Bulk delete slots
router.delete('/slots/bulk/delete', bulkDeleteSlots);

// Individual time slot management
router.patch('/slots/:id/reserve-time-slot', reserveTimeSlot);
router.patch('/slots/:id/release-time-slot', releaseTimeSlot);
router.patch('/slots/:id/book-time-slot', bookTimeSlot);
router.get('/employee/:emp_id', getSlotsByEmployeeId);


export default router;