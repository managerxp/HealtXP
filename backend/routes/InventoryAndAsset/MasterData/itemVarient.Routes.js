import express from 'express';
import {
  createItemVariant,
  getItemVariants,
  updateItemVariant,
  deleteItemVariant
} from '../../../controllers/InventoryAndAssets/MasterData/itemVarient.Controller.js';

const itemVarientRouter = express.Router();

itemVarientRouter.post('/', createItemVariant);
itemVarientRouter.get('/', getItemVariants);
itemVarientRouter.put('/:id', updateItemVariant);
itemVarientRouter.delete('/:id', deleteItemVariant);

export default itemVarientRouter;