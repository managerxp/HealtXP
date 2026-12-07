import express from 'express';
import {
  getManufacturers,
  getManufacturerById,
  createManufacturer,
  updateManufacturer,
  deleteManufacturer
} from '../controllers/manufacturerController.js';

const router = express.Router();

// GET all manufacturers
router.get('/', getManufacturers);

// GET single manufacturer by ID
router.get('/:id', getManufacturerById);

// POST create new manufacturer
router.post('/', createManufacturer);

// PUT update existing manufacturer
router.put('/:id', updateManufacturer);

// DELETE manufacturer
router.delete('/:id', deleteManufacturer);

export default router;
