import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
  getassetsforDisposal,
  getassetdetailsforDisposalbyId,
  createAssetDisposalRequest,
  getMyDisposalRequests,
  getPendingDisposalRequests,
  approveRejectDisposalRequest,
  getDisposalHistory
} from "../../../controllers/BiomedicalEquipment_AssetManagement/AssetDisposal/assetdisposal.Controller.js";

const assetDisposalRouter = express.Router();
assetDisposalRouter.use(authenticateToken);

assetDisposalRouter.get("/get-assets-for-disposal", getassetsforDisposal);
assetDisposalRouter.get("/get-asset-details-for-disposal/:asset_id", getassetdetailsforDisposalbyId);
assetDisposalRouter.post("/create-asset-disposal-request", createAssetDisposalRequest);
assetDisposalRouter.get("/get-my-disposal-requests/:user_id", getMyDisposalRequests); 
assetDisposalRouter.get("/get-pending-disposal-requests", getPendingDisposalRequests); 
assetDisposalRouter.put("/approve-reject-disposal-request/:disposal_id", approveRejectDisposalRequest); 
assetDisposalRouter.get("/get-disposal-history", getDisposalHistory);

export default assetDisposalRouter;