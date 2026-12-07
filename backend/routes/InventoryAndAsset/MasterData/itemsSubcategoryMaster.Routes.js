import express from "express";
import {
  createSubcategory,
  deleteSubcategory,
  getAllSubcategories,
  getSubcategoryById,
  updateSubcategory,
  getDrugsSubcategories,
  getSurgicalConsumablesSubcategories,
  getGeneralConsumablesSubcategories,
  getPPESubcategories,
  getHousekeepingSubcategories,
  getLaboratorySubcategories,
  getRadiologySubcategories,
  getBiomedicalSubcategories,
  getGeneralSubcategories,
  getLinenSubcategories,
  getAllCategories,
  getsubcategoriesByCategory
} from "../../../controllers/InventoryAndAssets/MasterData/itemsSubcategoryMaster.Controller.js";

const itemsSubcategoryMasterRouter = express.Router();


itemsSubcategoryMasterRouter.post("/", createSubcategory);

itemsSubcategoryMasterRouter.get("/", getAllSubcategories);
itemsSubcategoryMasterRouter.get("/categories", getAllCategories);

// Specialized routes for different subcategory types 
itemsSubcategoryMasterRouter.get('/drugs', getDrugsSubcategories);
itemsSubcategoryMasterRouter.get('/surgical-consumables', getSurgicalConsumablesSubcategories);
itemsSubcategoryMasterRouter.get('/general-consumables', getGeneralConsumablesSubcategories);
itemsSubcategoryMasterRouter.get('/ppe', getPPESubcategories);
itemsSubcategoryMasterRouter.get('/housekeeping', getHousekeepingSubcategories);
itemsSubcategoryMasterRouter.get('/laboratory', getLaboratorySubcategories);
itemsSubcategoryMasterRouter.get('/radiology', getRadiologySubcategories);
itemsSubcategoryMasterRouter.get('/biomedical', getBiomedicalSubcategories);
itemsSubcategoryMasterRouter.get('/general', getGeneralSubcategories);
itemsSubcategoryMasterRouter.get('/linen', getLinenSubcategories);

itemsSubcategoryMasterRouter.get('/category/:category_id', getsubcategoriesByCategory);
itemsSubcategoryMasterRouter.get("/:id", getSubcategoryById);
itemsSubcategoryMasterRouter.put("/:id", updateSubcategory);
itemsSubcategoryMasterRouter.delete("/:id", deleteSubcategory);

export default itemsSubcategoryMasterRouter;