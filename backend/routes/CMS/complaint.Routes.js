import express from "express";
import { authenticateToken } from "../../middleware/authMiddleware.js";
import upload from "../../middleware/upload.js";
import {
  createComplaint,
  getComplaints,
  getComplaintById,
  assignComplaint,
  updateComplaintStatus,
  addComment,
  verifyOtp,
  resendOtp,
  getEmployeesForAssignment,
  getDepartments,
  getAnalytics,
} from "../../controllers/CMS/complaintController.js";

const router = express.Router();

// All complaint routes require authentication
router.use(authenticateToken);

router.get("/analytics",        getAnalytics);

router.get("/meta/employees",  getEmployeesForAssignment);
router.get("/meta/departments", getDepartments);

router.post("/create", upload.array("images", 5), createComplaint);
router.get("/",                getComplaints);
router.get("/:id",             getComplaintById);

router.put("/assign",          assignComplaint);
router.put("/update-status",   updateComplaintStatus);
router.post("/comment",        addComment);


router.post("/verify-otp",     verifyOtp);
router.post("/resend-otp",     resendOtp);

export default router;
