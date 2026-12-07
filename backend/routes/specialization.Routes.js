import express from 'express';
import {
  getAllSpecializations,
  getSpecializationById,
  createSpecialization,
  updateSpecialization,
  deleteSpecialization,
  searchSpecializations
} from '../controllers/specialization.Controller.js';

const router = express.Router();

// GET /api/specializations - Get all specializations
router.get('/', getAllSpecializations);

// GET /api/specializations/search?query=cardio - Search specializations
router.get('/search', searchSpecializations);

// GET /api/specializations/:id - Get specialization by ID
router.get('/:id', getSpecializationById);

// POST /api/specializations - Create new specialization
router.post('/', createSpecialization);

// PUT /api/specializations/:id - Update specialization
router.put('/:id', updateSpecialization);

// DELETE /api/specializations/:id - Delete specialization
router.delete('/:id', deleteSpecialization);

export default router;