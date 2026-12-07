import express from 'express';
import {
  createUOM,
  getUOMs,
  updateUOM,
  deleteUOM
} from '../../../controllers/InventoryAndAssets/MasterData/UOMmaster.Controller.js';

const UOMmasterRouter = express.Router();

UOMmasterRouter.post('/', createUOM);
UOMmasterRouter.get('/', getUOMs);
UOMmasterRouter.put('/:id', updateUOM);
UOMmasterRouter.delete('/:id', deleteUOM);

export default UOMmasterRouter;