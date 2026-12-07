import express from 'express';
import {
  createVendor,
  getVendors,
  updateVendor,
  deleteVendor
} from '../../../controllers/InventoryAndAssets/MasterData/VendorMaster.Controller.js';

const vendorMasterRouter = express.Router();

vendorMasterRouter.post('/', createVendor);
vendorMasterRouter.post('/add', createVendor);
vendorMasterRouter.get('/', getVendors);
vendorMasterRouter.put('/:id', updateVendor);
vendorMasterRouter.put('/update/:id', updateVendor);
vendorMasterRouter.delete('/delete/:id', deleteVendor);

export default vendorMasterRouter;