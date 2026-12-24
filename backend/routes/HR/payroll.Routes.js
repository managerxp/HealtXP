import express from "express";
import {
  getSalaryStructure,
  getAllSalaryStructures,
  upsertSalaryStructure,
  generatePayroll,
  getPayrollByMonth,
  getMyPayslips,
  markAsPaid,
  getLeaveBalance,
  upsertLeaveBalance,
  getAllLeaveBalances,
  getHRStats,
  getDepartmentHeadcount,
  getMonthlyLeaveReport,
  getPayrollSettings, savePayrollSettings, getStatutorySummary, downloadBankFile,
} from "../../controllers/HR/payrollController.js";
import { authenticateToken, requireAdmin } from "../../middleware/authMiddleware.js";

const router = express.Router();

// Salary structure — admin manages, employees can view their own via /my-payslips
router.get("/salary-structure",              authenticateToken, requireAdmin, getAllSalaryStructures);
router.get("/salary-structure/:employee_id", authenticateToken, requireAdmin, getSalaryStructure);
router.post("/salary-structure",             authenticateToken, requireAdmin, upsertSalaryStructure);

// Payroll — generate/pay is admin only; employees read their own slips
router.post("/generate",          authenticateToken, requireAdmin, generatePayroll);
router.get("/",                   authenticateToken, requireAdmin, getPayrollByMonth);
router.get("/my-payslips",        authenticateToken,              getMyPayslips);
router.get("/settings",             authenticateToken, requireAdmin, getPayrollSettings);
router.put("/settings",             authenticateToken, requireAdmin, savePayrollSettings);
router.get("/statutory",            authenticateToken, requireAdmin, getStatutorySummary);
router.get("/bank-file",            authenticateToken, requireAdmin, downloadBankFile);
router.patch("/:payroll_id/paid", authenticateToken, requireAdmin, markAsPaid);

// Leave balance — admin manages, employee reads own via /leaves/my-balance
router.get("/leave-balance",                 authenticateToken, requireAdmin, getAllLeaveBalances);
router.get("/leave-balance/:employee_id",    authenticateToken, requireAdmin, getLeaveBalance);
router.post("/leave-balance",                authenticateToken, requireAdmin, upsertLeaveBalance);

// Reports / Stats — admin only
router.get("/stats",               authenticateToken, requireAdmin, getHRStats);
router.get("/department-headcount",authenticateToken, requireAdmin, getDepartmentHeadcount);
router.get("/leave-report",        authenticateToken, requireAdmin, getMonthlyLeaveReport);

export default router;
