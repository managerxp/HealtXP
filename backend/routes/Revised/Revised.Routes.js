import express from "express";
import {
  createServiceItemMapping,
  getAllServiceItemMappings,
  getServiceItemMappingById,
  updateServiceItemMapping,
  deleteServiceItemMapping,
  getServiceTypes
} from "../../controllers/Revised/ServiceMap.Controller.js";

const RevisedserviceMapRouter = express.Router();
RevisedserviceMapRouter.post("/", createServiceItemMapping);
RevisedserviceMapRouter.get("/service-types", getServiceTypes);
RevisedserviceMapRouter.get("/", getAllServiceItemMappings);
RevisedserviceMapRouter.get("/:id", getServiceItemMappingById);
RevisedserviceMapRouter.put("/:id", updateServiceItemMapping);
RevisedserviceMapRouter.delete("/:id", deleteServiceItemMapping);
export default RevisedserviceMapRouter;