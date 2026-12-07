import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";
import {
    transferAssetLocation,
    logAssetVerification,
    getAssetFullHistory
}
from "../../../controllers/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/assetmovementandtracking.Controller.js";

const assetMovementAndTrackingRouter = express.Router();
assetMovementAndTrackingRouter.use(authenticateToken);

assetMovementAndTrackingRouter.post("/transfer", transferAssetLocation);
assetMovementAndTrackingRouter.post("/log-asset-verification", logAssetVerification);
assetMovementAndTrackingRouter.get("/get-asset-full-history/:asset_id", getAssetFullHistory);

export default assetMovementAndTrackingRouter;