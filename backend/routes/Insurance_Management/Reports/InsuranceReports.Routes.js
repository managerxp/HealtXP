import express from "express";
import {
  getInsuranceReceivableReport,
  getPendingClaimsReport,
  getDeductionAnalysisReport
} from "../../../controllers/Insurance_Management/Reports/InsuranceReports.Controller.js";

const InsuranceReportsRouter = express.Router();

InsuranceReportsRouter.get("/receivable", getInsuranceReceivableReport);
InsuranceReportsRouter.get("/pending-claims", getPendingClaimsReport);
InsuranceReportsRouter.get("/deduction-analysis", getDeductionAnalysisReport);

export default InsuranceReportsRouter;