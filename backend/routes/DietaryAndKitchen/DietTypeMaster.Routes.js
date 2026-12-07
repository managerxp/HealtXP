import express from "express";
import {
  createDietType,
  deleteDietType,
  getDietTypeById,
  getDietTypes,
  updateDietType,
} from "../../controllers/DietaryAndKitchen/DietTypeMaster.Controller.js";

const dietTypeMasterRouter = express.Router();

dietTypeMasterRouter.post("/diet-types", createDietType);

dietTypeMasterRouter.get("/diet-types", getDietTypes);

dietTypeMasterRouter.get("/diet-types/:id", getDietTypeById);

dietTypeMasterRouter.put("/diet-types/:id", updateDietType);

dietTypeMasterRouter.delete("/diet-types/:id", deleteDietType);

export default dietTypeMasterRouter;
