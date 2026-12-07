import express from 'express';
import {
  getAllICDCodes,
  getICDCodesByCategory,
  searchICDCodes,
  getICDCodeById,
  getICDCategories,
  addICDCode
} from '../../controllers/common/ICDmaster.Controller.js';

const icdMasterRouter = express.Router();

// Get all ICD codes
icdMasterRouter.get('/', getAllICDCodes);

// Add a new ICD code
icdMasterRouter.post('/', addICDCode);
icdMasterRouter.post('/add', addICDCode);

// Get all unique categories
icdMasterRouter.get('/categories', getICDCategories);

// Search ICD codes
icdMasterRouter.get('/search', searchICDCodes);

// Get ICD codes by category
icdMasterRouter.get('/category', getICDCodesByCategory);
icdMasterRouter.get('/category/:category', getICDCodesByCategory);

// Get specific ICD code by ID
icdMasterRouter.get('/:id', getICDCodeById);

export default icdMasterRouter;