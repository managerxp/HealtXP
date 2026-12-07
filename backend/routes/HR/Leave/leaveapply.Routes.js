import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";

import {
    createLeaveApplication,
    getMyApplications,
    updateLeaveApplication,
    cancelLeaveApplication,
} from "../../../controllers/HR/Leave/leaveapply.Controller.js";

const leaveApplicationRouter = express.Router();

leaveApplicationRouter.use(authenticateToken);

leaveApplicationRouter.post("/create", createLeaveApplication);

leaveApplicationRouter.get("/my", getMyApplications);

leaveApplicationRouter.put("/:id", updateLeaveApplication);

leaveApplicationRouter.patch("/:id/cancel", cancelLeaveApplication);

export default leaveApplicationRouter;