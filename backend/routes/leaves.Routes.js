import express from "express";
import {
  getLeavesByEmployeeId,
  getAllLeaves,
  applyForLeave,
  updateLeaveStatus,
  cancelLeave,
  getLeaveStats,
  getLeavesByStatus,
  getUpcomingLeaves,
  getMyLeaveBalance,
  creditLeavesToAll,
  creditLeavesToEmployee,
} from "../controllers/leaves.Controller.js";
import { authenticateToken, requireAdmin } from "../middleware/authMiddleware.js";

const leavesRouter = express.Router();

// Employee self-service
leavesRouter.get("/my-balance",                   authenticateToken,              getMyLeaveBalance);
leavesRouter.get("/employee/:employeeId",          authenticateToken,              getLeavesByEmployeeId);
leavesRouter.get("/employee/:employeeId/stats",    authenticateToken,              getLeaveStats);
leavesRouter.post("/",                             authenticateToken,              applyForLeave);
leavesRouter.patch("/:leaveId/cancel",             authenticateToken,              cancelLeave);

// Admin-only routes
leavesRouter.get("/",                              authenticateToken, requireAdmin, getAllLeaves);
leavesRouter.get("/status/:status",                authenticateToken, requireAdmin, getLeavesByStatus);
leavesRouter.get("/upcoming",                      authenticateToken, requireAdmin, getUpcomingLeaves);
leavesRouter.patch("/:leaveId/status",             authenticateToken, requireAdmin, updateLeaveStatus);
leavesRouter.post("/credit-all",                   authenticateToken, requireAdmin, creditLeavesToAll);
leavesRouter.post("/credit-employee",              authenticateToken, requireAdmin, creditLeavesToEmployee);

export default leavesRouter;
