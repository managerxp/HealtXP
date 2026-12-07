import express from "express";
import {
  markAttendance,
  bulkMarkAttendance,
  checkIn,
  checkOut,
  getAttendanceByDate,
  getAttendanceByEmployee,
  getMyAttendance,
  getMonthlyAttendanceSummary,
  getTodayAttendance,
} from "../../controllers/HR/attendanceController.js";
import { authenticateToken } from "../../middleware/authMiddleware.js";

const router = express.Router();

// Admin routes
router.get("/today",    authenticateToken, getTodayAttendance);
router.get("/date/:date", authenticateToken, getAttendanceByDate);
router.get("/employee/:employee_id", authenticateToken, getAttendanceByEmployee);
router.get("/summary",  authenticateToken, getMonthlyAttendanceSummary);
router.post("/mark",    authenticateToken, markAttendance);
router.post("/bulk",    authenticateToken, bulkMarkAttendance);

// Employee self-service (also accepts biometric push with source=biometric)
router.get("/my",       authenticateToken, getMyAttendance);
router.post("/checkin", authenticateToken, checkIn);
router.post("/checkout",authenticateToken, checkOut);

export default router;
