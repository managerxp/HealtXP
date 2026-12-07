import express from 'express';
import {
  createLabLabel,
  getLabLabels,
  getLabLabelById,
  markLabelAsUsed,
  getAvailableLabLabels
} from '../../controllers/Lab/labLableGeneration.controller.js';

const labLabelsRouter = express.Router();


labLabelsRouter.post('/', createLabLabel);
labLabelsRouter.get('/', getLabLabels);
labLabelsRouter.get('/available', getAvailableLabLabels);
labLabelsRouter.get('/:label_id', getLabLabelById);
labLabelsRouter.put('/:label_id/mark-used', markLabelAsUsed);

export default labLabelsRouter;