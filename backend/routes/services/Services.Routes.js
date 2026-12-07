import express from "express";
import {
  createCategory,
  deleteCategory,
  getCategories,
  updateCategory,
} from "../../controllers/services/ServicesCategory.controller.js";
import {
  createService,
  getAllServices,
  updateService,
  getBedsForPricing,
  saveBedHourlyPricing,
} from "../../controllers/services/ServiceMaster.Controller.js";
import {
  createServiceCharge,
  getServiceChargeRevisionHistory,
  getServiceCharges,
  updateServiceCharge,
} from "../../controllers/services/ServiceChargeMaster.Controller.js";
import {
  createServicePackage,
  deleteServiceFromPackage,
  getAllServicePackages,
  getPackageWithServicesById,
  mapServicesToPackage,
  updateServicePackage,
} from "../../controllers/services/ServicePackages.Controller.js";

const servicesRouter = express.Router();

//services category
servicesRouter.get("/category", getCategories);
servicesRouter.post("/category", createCategory);
servicesRouter.put("/category/:category_id", updateCategory);
servicesRouter.delete("/category/:category_id", deleteCategory);

//service master
servicesRouter.get("/beds-summary", getBedsForPricing);
servicesRouter.post("/bed-pricing", saveBedHourlyPricing);
servicesRouter.post("/service", createService);
servicesRouter.get("/", getAllServices);
servicesRouter.put("/:service_id", updateService);

//service charge master
servicesRouter.post("/charge", createServiceCharge);
servicesRouter.get("/charge", getServiceCharges);
servicesRouter.put("/charge/:charge_id", updateServiceCharge);
servicesRouter.get(
  "/charge-revision/:charge_id",
  getServiceChargeRevisionHistory
);

//service packages
servicesRouter.post("/package", createServicePackage);
servicesRouter.get("/package", getAllServicePackages);
servicesRouter.put("/package/:package_id", updateServicePackage);
servicesRouter.post("/package/service-map", mapServicesToPackage);
servicesRouter.get(
  "/package/package-services/:package_id",
  getPackageWithServicesById
);
servicesRouter.delete("/package/delete-service", deleteServiceFromPackage);

export default servicesRouter;
