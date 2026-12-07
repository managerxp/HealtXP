// routes/procedureRouter.js
import express from "express";
import multer from "multer";
import path from "path";
import {
  getPatientsWithoutCasesheet,
  // Masters
  getProcedureMaster,
  createProcedureMaster,
  updateProcedureMaster,
  getProcedureEquipments,
  // Orders (Step 1)
  createOrder,
  getOrders,
  getOrderById,
  updateOrder,
  // Sessions (Step 2 & 4)
  scheduleSessions,
  getSessions,
  updateSession,
  startSession,
  completeSession,
  // Results (Step 5)
  addSessionResult,
  getSessionResult,
  getProcedureOrderReport
} from "../../controllers/Procedure/Procedure.Controller.js";

const procedureRouter = express.Router();

// Configure multer for report PDF upload
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, path.join(process.cwd(), 'uploads', 'procedure-reports'));
    },
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, `procedure-report-${req.params.id}-${uniqueSuffix}.pdf`);
    }
  }),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});
// ── Patients ─────────────────────────────────────────────────────────────────
procedureRouter.get("/patients-without-casesheet", getPatientsWithoutCasesheet);
// ── Masters ──────────────────────────────────────────────────────────────────
procedureRouter.get("/masters/procedures", getProcedureMaster);
procedureRouter.post("/masters/procedures", createProcedureMaster);
procedureRouter.put("/masters/procedures/:id", updateProcedureMaster);

procedureRouter.get("/equipments", getProcedureEquipments);

// ── Orders ───────────────────────────────────────────────────────────────────
procedureRouter.post("/orders", createOrder);
procedureRouter.get("/orders", getOrders);
procedureRouter.get("/orders/:id", getOrderById);
procedureRouter.put("/orders/:id", updateOrder);

// ── Sessions ─────────────────────────────────────────────────────────────────
procedureRouter.post("/sessions/schedule", scheduleSessions);
procedureRouter.get("/sessions", getSessions);
procedureRouter.put("/sessions/:id", updateSession);
procedureRouter.patch("/sessions/:id/start", startSession);
procedureRouter.patch("/sessions/:id/complete", upload.single('report_file'), completeSession);

// ── Results ──────────────────────────────────────────────────────────────────
procedureRouter.post("/results", addSessionResult);
procedureRouter.get("/results/:session_id", getSessionResult);

//get procedure sessions and session results for an order based on order id
procedureRouter.get("/results/order/:orderId", getProcedureOrderReport);



export default procedureRouter;
