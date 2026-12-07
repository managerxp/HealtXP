import express from "express";
import {
  completeTaskAndUploadImage,
  createTask,
  deleteTask,
  getAllTasks,
  getDashboardKpi,
  getRoleTaskCompletionStats,
  getTasksByQrCode,
  getTasksForDashboard,
  getTodayTaskActivityTable,
  startTask,
  updateTask,
} from "../../controllers/qrScan/qrScan.Controller.js";
import upload from "../../middleware/upload.js";

const qrRouter = express.Router();

// tasks routes
qrRouter.post("/tasks", createTask);
qrRouter.get("/tasks", getAllTasks);
qrRouter.post("/tasks/by-qr", getTasksByQrCode);
qrRouter.post("/tasks/start", startTask);
qrRouter.post(
  "/task/complete",
  upload.single("image"),
  completeTaskAndUploadImage,
);
qrRouter.get("/tasks/info", getTasksForDashboard);
qrRouter.put("/tasks/:id", updateTask);
qrRouter.delete("/tasks/:id", deleteTask);

//tasks dashboard routes
qrRouter.get("/dashboard-kpi", getDashboardKpi);
qrRouter.get("/role-task-completion", getRoleTaskCompletionStats);
qrRouter.get("/today-tasks", getTodayTaskActivityTable);

export default qrRouter;
