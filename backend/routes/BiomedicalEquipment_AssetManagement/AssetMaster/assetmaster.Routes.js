import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";

import {
    getAllAssets,
    addAsset,
    updateAsset,
    deleteAsset,
    getAssetLocation,
    assignAssetLocation,
    getAssetsforAMC,
    getAssetsforAMCEdit,
    getAssetById
} from "../../../controllers/BiomedicalEquipment_AssetManagement/AssetMaster/assetmaster.Controller.js";

const assetRouter = express.Router();
assetRouter.use(authenticateToken);

assetRouter.get("/get-all-assets", getAllAssets);
assetRouter.post("/add-asset", addAsset);
assetRouter.put("/update-asset/:asset_id", updateAsset);
assetRouter.delete("/delete-asset/:asset_id", deleteAsset);
assetRouter.get("/get-asset-location/:asset_id", getAssetLocation);
assetRouter.put("/assign-asset-location/:asset_id", assignAssetLocation);
assetRouter.get("/get-assets-for-amc", getAssetsforAMC);
assetRouter.get("/get-assets-for-amc-edit", getAssetsforAMCEdit);
assetRouter.get("/get-asset-by-id/:asset_id", getAssetById);

export default assetRouter;