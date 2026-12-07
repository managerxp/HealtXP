import exppress from "express";
import { getServiceConsumed,
    getServiceConsumedGrouped,
    markServiceConsumedAsBilled
 } from "../../controllers/BillingModule/ServiceCosumed.Controller.js";

const ServiceConsumedRouter = exppress.Router();



ServiceConsumedRouter.get("/", getServiceConsumed);
ServiceConsumedRouter.get("/grouped", getServiceConsumedGrouped);
ServiceConsumedRouter.put("/:service_consumed_id/billed", markServiceConsumedAsBilled);

export default ServiceConsumedRouter;