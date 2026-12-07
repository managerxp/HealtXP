import express from 'express';
import {
  createPreferredDepartment,
  updatePreferredDepartment,
  getPreferredDepartmentsByCasesheet,
  getAllPreferredDepartments,
  getVisitsByPreferredEmployee,
  getCasesheetsByPreferredEmployeeWithDate,
  getEmployeeCasesheetSummary
} from '../controllers/prefferiedDepartment.Controller.js';

const preferredDepartmentsRouter = express.Router();


preferredDepartmentsRouter.get('/', getAllPreferredDepartments); 
preferredDepartmentsRouter.get('/casesheet/:casesheet_id', getPreferredDepartmentsByCasesheet);  
preferredDepartmentsRouter.post('/', createPreferredDepartment);
preferredDepartmentsRouter.put('/:id', updatePreferredDepartment);
preferredDepartmentsRouter.get('/preferred-employee/:employee_id', getVisitsByPreferredEmployee);
preferredDepartmentsRouter.get('/preferred-employee/:employee_id/with-date', getCasesheetsByPreferredEmployeeWithDate);
preferredDepartmentsRouter.get('/preferred-employee/:employee_id/summary', getEmployeeCasesheetSummary);



export default preferredDepartmentsRouter;