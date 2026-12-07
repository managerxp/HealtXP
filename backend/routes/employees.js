import express from "express";
import { authenticateToken } from "../middleware/authMiddleware.js";
import {
  createEmployee,
  deleteEmployee,
  getAllEmployees,
  getEmployeeById,
  updateEmployee,
  getDoctors,
  getDoctorsByDesignation,
  getDoctorsBySpecialization,
  getAllEmployeesWithNameandrole,
  getEmployeeByRole,
  getEmployeesByDesignation,
  getEmployeesByDepartment,
  getDoctorsWithHighExperience,
 getEmployeeAnalytics
} from "../controllers/employeeController.js";
import upload from "../middleware/upload.js";

const employeesRouter = express.Router();

// employeesRouter.use(authenticateToken);

// create new employee
employeesRouter.post(
  "/",
  upload.fields([
    { name: "photo", maxCount: 1 },
    { name: "signature", maxCount: 1 },
  ]),
  createEmployee,
);

//get all employees
employeesRouter.get("/", getAllEmployees);
employeesRouter.get("/analytics", getEmployeeAnalytics);
employeesRouter.get("/getrolename", getAllEmployeesWithNameandrole);

// getEmployeesByDesignation for Housekeeping purpose
employeesRouter.get("/designation", getEmployeesByDesignation);

//get employee by id
employeesRouter.get("/:id", getEmployeeById);

//delete employee
employeesRouter.delete("/:id", deleteEmployee);

// PUT /api/employees/:id - Update employee
employeesRouter.put(
  "/:id",
  upload.fields([
    { name: "photo", maxCount: 1 },
    { name: "signature", maxCount: 1 },
  ]),
  updateEmployee,
);

//get employee by role
employeesRouter.get("/role/:role", getEmployeeByRole);

//get employee by department
employeesRouter.get("/department/list", getEmployeesByDepartment);

// Doctor-specific routes
employeesRouter.get("/doctors/all", getDoctors);
employeesRouter.get(
  "/doctors/designation/:designation",
  getDoctorsByDesignation,
);
employeesRouter.get(
  "/doctors/specialization/:specialization",
  getDoctorsBySpecialization,
);
employeesRouter.get("/doctors/experience", getDoctorsWithHighExperience);

export default employeesRouter;
