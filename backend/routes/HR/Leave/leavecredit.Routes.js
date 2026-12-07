import express from "express";
import { authenticateToken } from "../../../middleware/authMiddleware.js";

import {
    createLeaveCredit,
    getLeaveBalances,
    getEmployeeLeaveBalances,
    getCreditHistory,
    getEmployeeCreditHistory,
} from "../../../controllers/HR/Leave/leavecredit.Controller.js";

const leaveCreditRouter = express.Router();

leaveCreditRouter.use(authenticateToken);

leaveCreditRouter.post("/create", createLeaveCredit);

leaveCreditRouter.get("/", getLeaveBalances);

leaveCreditRouter.get("/employee/:employeeId", getEmployeeLeaveBalances);

leaveCreditRouter.get("/history", getCreditHistory);

leaveCreditRouter.get("/history/:employeeId", getEmployeeCreditHistory);

export default leaveCreditRouter;