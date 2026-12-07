import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";

import {
    getAllAssetCategories,
    addAssetCategory,
    updateAssetCategory,
    deleteAssetCategory,
    toggleAssetCategoryStatus
} from "../../../controllers/BiomedicalEquipment_AssetManagement/AssetMaster/assetcategorymaster.Controller.js";

const assetCategoryRouter = express.Router();
assetCategoryRouter.use(authenticateToken);

assetCategoryRouter.get("/", getAllAssetCategories);
assetCategoryRouter.post("/", addAssetCategory);
assetCategoryRouter.put("/:id", updateAssetCategory);
assetCategoryRouter.delete("/:id", deleteAssetCategory);
assetCategoryRouter.put("/toggle-status/:id", toggleAssetCategoryStatus);

export default assetCategoryRouter;
