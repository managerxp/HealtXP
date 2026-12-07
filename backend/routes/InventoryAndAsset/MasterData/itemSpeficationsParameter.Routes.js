import express from 'express';
import {
  createSpecParameter,
  getSpecParameters,
  updateSpecParameter,
  deleteSpecParameter
} from '../../../controllers/InventoryAndAssets/MasterData/itemSpeficationsParameter.Controller.js';

const itemSpecsParameterRouter = express.Router();

itemSpecsParameterRouter.post('/', createSpecParameter);
itemSpecsParameterRouter.get('/', getSpecParameters);
itemSpecsParameterRouter.put('/:id', updateSpecParameter);
itemSpecsParameterRouter.delete('/:id', deleteSpecParameter);

export default itemSpecsParameterRouter;