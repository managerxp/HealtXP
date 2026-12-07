import express from "express";
import {
  createDrugIssue,
  getAllDrugIssues,
  getDrugIssueById,
  updateDrugIssue,
  deleteDrugIssue,
  getDrugIssuesByPatientId,
  getDrugIssuesByFulfillmentId,
  getDrugIssuesSummary
} from "../../controllers/pharmacy/drugIssue.Controller.js";

const drugIssueRouter = express.Router();

// Drug Issues Routes
drugIssueRouter.post("/", createDrugIssue);
drugIssueRouter.get("/", getAllDrugIssues);
drugIssueRouter.get("/summary", getDrugIssuesSummary);
drugIssueRouter.get("/:id", getDrugIssueById);
drugIssueRouter.put("/:id", updateDrugIssue);
drugIssueRouter.delete("/:id", deleteDrugIssue);
drugIssueRouter.get("/patient/:patient_id", getDrugIssuesByPatientId);
drugIssueRouter.get("/fulfillment/:fulfillment_id", getDrugIssuesByFulfillmentId);

export default drugIssueRouter; 