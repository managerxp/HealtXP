import express from 'express';
import {
  createStore,
  getStores,
  updateStore,
  deleteStore
} from '../../../controllers/InventoryAndAssets/StoreManagement/StoreMaster.Controller.js';

const StoreMasterRouter = express.Router();

StoreMasterRouter.post('/', createStore);
StoreMasterRouter.get('/', getStores);
StoreMasterRouter.put('/:id', updateStore);
StoreMasterRouter.delete('/:id', deleteStore);

export default StoreMasterRouter;