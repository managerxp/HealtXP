import express from 'express';
import {
    createStoreIncharge,
    getStoreIncharges,
    updateStoreIncharge,
    deleteStoreIncharge
} from '../../../controllers/InventoryAndAssets/StoreManagement/StoreIncharge.Controller.js';

const StoreInchargeRouter = express.Router();

StoreInchargeRouter.post('/', createStoreIncharge);
StoreInchargeRouter.get('/', getStoreIncharges);
StoreInchargeRouter.put('/:id', updateStoreIncharge);
StoreInchargeRouter.delete('/:id', deleteStoreIncharge);

export default StoreInchargeRouter;