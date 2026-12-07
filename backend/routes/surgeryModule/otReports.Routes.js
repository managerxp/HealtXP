import express from "express";
import {
  getDashboardSummaryHandler,
  getUtilizationReportHandler,
  getSurgeryReportsHandler,
  getOperationalReportsHandler,
  getBillingReferencesReportHandler,
  getRbacMatrixHandler,
  getMyOtPermissionsHandler,
  updateRbacMatrixHandler,
} from "../../controllers/SurgeryModule/otReports.Controller.js";
import {
  authenticateToken,
  optionalAuthenticateToken,
} from "../../middleware/authMiddleware.js";
import {
  enforceHospitalIsolation,
  requireOtPermission,
} from "../../middleware/otRbac.middleware.js";

const otReportsRouter = express.Router();

otReportsRouter.use(optionalAuthenticateToken, enforceHospitalIsolation);

otReportsRouter.get("/dashboard", getDashboardSummaryHandler);
otReportsRouter.get("/utilization", authenticateToken, requireOtPermission("VIEW_REPORTS"), getUtilizationReportHandler);
otReportsRouter.get("/surgeries", authenticateToken, requireOtPermission("VIEW_REPORTS"), getSurgeryReportsHandler);
otReportsRouter.get("/operational", authenticateToken, requireOtPermission("VIEW_REPORTS"), getOperationalReportsHandler);
otReportsRouter.get("/billing-references", authenticateToken, requireOtPermission("VIEW_REPORTS"), getBillingReferencesReportHandler);
otReportsRouter.get("/rbac/matrix", authenticateToken, getRbacMatrixHandler);
otReportsRouter.get("/rbac/my-permissions", authenticateToken, getMyOtPermissionsHandler);
otReportsRouter.put("/rbac/matrix", authenticateToken, updateRbacMatrixHandler);

export default otReportsRouter;
