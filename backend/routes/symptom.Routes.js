import express from 'express';
import {
  getAllSymptoms,
  getSymptomById,
  createSymptom,
  updateSymptom,
  deleteSymptom,
  searchSymptoms,
  getSymptomsBySpecialization,
  analyzeSymptoms,
  getSymptomsAutocomplete,
  getAllSpecializationsForDropdown
} from '../controllers/symptom.Controller.js';

const router = express.Router();

// GET /api/symptoms - Get all symptoms
router.get('/', getAllSymptoms);

// GET /api/symptoms/autocomplete?query=fev - Get symptoms for autocomplete
router.get('/autocomplete', getSymptomsAutocomplete);

// GET /api/symptoms/specializations - Get all specializations for dropdown
router.get('/specializations', getAllSpecializationsForDropdown);

// GET /api/symptoms/search?query=fever - Search symptoms
router.get('/search', searchSymptoms);

// GET /api/symptoms/specialization/:sp_id - Get symptoms by specialization
router.get('/specialization/:sp_id', getSymptomsBySpecialization);

// POST /api/symptoms/analyze - Analyze symptoms and suggest specialization
router.post('/analyze', analyzeSymptoms);

// GET /api/symptoms/:id - Get symptom by ID
router.get('/:id', getSymptomById);

// POST /api/symptoms - Create new symptom
router.post('/', createSymptom);

// PUT /api/symptoms/:id - Update symptom
router.put('/:id', updateSymptom);

// DELETE /api/symptoms/:id - Delete symptom
router.delete('/:id', deleteSymptom);

export default router;