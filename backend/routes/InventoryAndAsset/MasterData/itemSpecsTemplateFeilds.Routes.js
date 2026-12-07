import express from 'express';
import {
  createTemplateField,
  getTemplateFields,
  updateTemplateField,
  deleteTemplateField
} from '../../../controllers/InventoryAndAssets/MasterData/itemSpecsTemplateFeilds.Controller.js';

const itemSpecsTemplateFeildsRouter = express.Router();

itemSpecsTemplateFeildsRouter.post('/', createTemplateField);
itemSpecsTemplateFeildsRouter.get('/', getTemplateFields);
itemSpecsTemplateFeildsRouter.put('/:id', updateTemplateField);
itemSpecsTemplateFeildsRouter.delete('/:id', deleteTemplateField);

export default itemSpecsTemplateFeildsRouter;