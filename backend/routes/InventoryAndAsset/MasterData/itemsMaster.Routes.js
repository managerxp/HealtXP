import express from 'express';
import {
  createItem,
  getItems,
  updateItem,
  deleteItem
} from '../../../controllers/InventoryAndAssets/MasterData/itemMaster.Controller.js';

const ItemMaterRouter = express.Router();

ItemMaterRouter.post('/', createItem);
ItemMaterRouter.get('/', getItems);
ItemMaterRouter.put('/:id', updateItem);
ItemMaterRouter.delete('/:id', deleteItem);

export default ItemMaterRouter;