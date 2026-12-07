import express from 'express';
import {
  createSpecTemplate,
  getSpecTemplates,
  updateSpecTemplate,
  deleteSpecTemplate
} from '../../../controllers/InventoryAndAssets/MasterData/itemSpecsTemplate.Controller.js';

const itemSpecsTemplateRouter = express.Router();

itemSpecsTemplateRouter.post('/', createSpecTemplate);
itemSpecsTemplateRouter.get('/', getSpecTemplates);
itemSpecsTemplateRouter.put('/:id', updateSpecTemplate);
itemSpecsTemplateRouter.delete('/:id', deleteSpecTemplate);

export default itemSpecsTemplateRouter;