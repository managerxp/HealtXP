import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";

import {
    createAMCContract,
    getActiveAMCContracts,
    getAMCContractDetailsById,
    remapAMCAssets,
    getAMCExpiryReminder,
    getAMCRenewalData,
    renewAMCContract
} from "../../../controllers/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/amccontract.Controller.js";

const AMCContractRouter = express.Router();
AMCContractRouter.use(authenticateToken);

AMCContractRouter.post("/create", createAMCContract);
AMCContractRouter.get("/get-active-contracts", getActiveAMCContracts);
AMCContractRouter.get("/get-amc-contract-details/:id", getAMCContractDetailsById);
AMCContractRouter.put("/remap-assets/:id", remapAMCAssets);
AMCContractRouter.get("/get-amc-expiry-reminder", getAMCExpiryReminder);
AMCContractRouter.get("/get-amc-renewal-data/:id", getAMCRenewalData);
AMCContractRouter.put("/renew-amc-contract/:id", renewAMCContract);

export default AMCContractRouter;