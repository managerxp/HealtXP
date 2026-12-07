import express from "express"

import { getDepartments, addDepartment, updateDepartment, deleteDepartment } from "../controllers/departments.Controller.js";

const departmentsRouter = express.Router();

departmentsRouter.get("/", getDepartments);

departmentsRouter.post("/", addDepartment);
departmentsRouter.put("/:id", updateDepartment);
departmentsRouter.delete("/:id", deleteDepartment);

export default departmentsRouter;