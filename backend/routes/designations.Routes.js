import express from "express"

import { getDesignations, addDesignation, updateDesignation, deleteDesignation,
    getDesignationsByHospital
 } from "../controllers/designations.Controller.js";


const designationsRouter = express.Router();

designationsRouter.get("/", getDesignations);

designationsRouter.post("/", addDesignation);
designationsRouter.put("/:id", updateDesignation);
designationsRouter.delete("/:id", deleteDesignation);
designationsRouter.get("/hospital/:hospitalId", getDesignationsByHospital);

export default designationsRouter;