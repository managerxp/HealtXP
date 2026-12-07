import express from "express";
import {
    getAllSchemes,
    createScheme,
    updateScheme,
    deleteScheme,
    getSchemeTypesTariff,
    getSchemeTypesPercentage,
    getSchemeTypesCategory
} from "../../controllers/Scheme_Management/schememaster.Controller.js";
const SchemeMasterRouter = express.Router();

// Routes   
SchemeMasterRouter.get("/", getAllSchemes);
SchemeMasterRouter.post("/", createScheme);
SchemeMasterRouter.get("/schemetypes/tariff", getSchemeTypesTariff);
SchemeMasterRouter.get("/schemetypes/percentage", getSchemeTypesPercentage);
SchemeMasterRouter.get("/schemetypes/category", getSchemeTypesCategory);
SchemeMasterRouter.put("/:id", updateScheme);
SchemeMasterRouter.delete("/:id", deleteScheme);

export default SchemeMasterRouter;