import express from "express";

import {
  getShiftTemplates,
  addShiftTemplate,
  updateShiftTemplate,
  deleteShiftTemplate,
  getShiftTemplatesByRole,
  getShiftTemplatesByID
} from "../controllers/shifttemplates.Controller.js";

import { shift_templatesValidations } from "../validations/validator.js";
import { handleValidation } from "../middleware/validate.js";
const shifttemplatesRouter = express.Router();

shifttemplatesRouter.get("/", getShiftTemplates);
shifttemplatesRouter.post("/", shift_templatesValidations, handleValidation, addShiftTemplate);
shifttemplatesRouter.get("/:role", getShiftTemplatesByRole);
shifttemplatesRouter.put("/:id", shift_templatesValidations, handleValidation, updateShiftTemplate);
shifttemplatesRouter.delete("/:id", deleteShiftTemplate);
shifttemplatesRouter.get("/id/:id", getShiftTemplatesByID);
shifttemplatesRouter.get("/:role", getShiftTemplatesByRole);
export default shifttemplatesRouter;
