import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";

import {
  createLeaveType,
  getAllLeaveTypes,
  updateLeaveType,
  deleteLeaveType,
} from "../../../controllers/HR/Leave/leaveType.Controller.js";

const leaveTypeRouter = express.Router();

leaveTypeRouter.use(authenticateToken);

leaveTypeRouter.post("/create", createLeaveType);

leaveTypeRouter.get("/", getAllLeaveTypes);

leaveTypeRouter.put("/:id", updateLeaveType);

leaveTypeRouter.delete("/:id", deleteLeaveType);

export default leaveTypeRouter;