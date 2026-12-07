import express from "express";
import {
  getIPDDashboardStats,
  createPatientAdmission,
  getAdmittedPatients,
  getIPDPatientProfile,
  transferPatientBed,
  markBedCleanedAndAvailable,
  recordNursingAssessment,
  recordIPDVitals,
  recordMARAdministration,
  recordDoctorRound,
  getIPDDoctorRounds,
  createIPDDoctorRound,
  updateIPDDoctorRound,
  deleteIPDDoctorRound,
  searchMedicinesForIPD,
  updateDepartmentClearance,
  saveDischargeSummary,
  executeFinalDischarge,
  getIPDNursingRounds,
  createIPDNursingRound,
  updateIPDNursingRound,
  deleteIPDNursingRound,
  getIPDDischargeSummaries,
  getIPDDischargeSummaryByAdmission,
  getIPDAllClearances,
  getAdmissionClearances,
  getIPDBedChart,
  updateBedStatusQuick,
  generateBedStayBill,
} from "../../controllers/InPatient/enterpriseIPD.Controller.js";

const enterpriseIPDRouter = express.Router();

// 1. Dashboard & KPIs
enterpriseIPDRouter.get("/stats", getIPDDashboardStats);

// 2. Admission Check-in & List
enterpriseIPDRouter.post("/admission", createPatientAdmission);
enterpriseIPDRouter.get("/patients", getAdmittedPatients);
enterpriseIPDRouter.get("/patient/:admission_id", getIPDPatientProfile);

// 3. Bed Management & Transfers & Bed Chart
enterpriseIPDRouter.get("/bed-chart", getIPDBedChart);
enterpriseIPDRouter.put("/bed/:bed_id/status", updateBedStatusQuick);
enterpriseIPDRouter.post("/transfer-bed", transferPatientBed);
enterpriseIPDRouter.put("/bed/:bed_id/mark-cleaned", markBedCleanedAndAvailable);

// 4. Daily Nursing Rounds & Vitals
enterpriseIPDRouter.get("/nursing-rounds", getIPDNursingRounds);
enterpriseIPDRouter.post("/nursing-rounds", createIPDNursingRound);
enterpriseIPDRouter.put("/nursing-rounds/:id", updateIPDNursingRound);
enterpriseIPDRouter.delete("/nursing-rounds/:id", deleteIPDNursingRound);
enterpriseIPDRouter.post("/nursing-assessment", recordNursingAssessment);
enterpriseIPDRouter.post("/vitals", recordIPDVitals);
enterpriseIPDRouter.post("/mar", recordMARAdministration);

// 5. Doctor Rounds, Clinical Notes & Pharmacy Ward Requests
enterpriseIPDRouter.get("/doctor-rounds", getIPDDoctorRounds);
enterpriseIPDRouter.post("/doctor-rounds", createIPDDoctorRound);
enterpriseIPDRouter.put("/doctor-rounds/:id", updateIPDDoctorRound);
enterpriseIPDRouter.delete("/doctor-rounds/:id", deleteIPDDoctorRound);
enterpriseIPDRouter.post("/doctor-round", recordDoctorRound);
enterpriseIPDRouter.get("/medicines/search", searchMedicinesForIPD);

// 6. Discharge Summaries
enterpriseIPDRouter.get("/discharge-summaries", getIPDDischargeSummaries);
enterpriseIPDRouter.get("/discharge-summary/:admission_id", getIPDDischargeSummaryByAdmission);
enterpriseIPDRouter.post("/discharge-summary", saveDischargeSummary);

// 7. Multi-Department Clearances & Final Discharge
enterpriseIPDRouter.get("/clearances", getIPDAllClearances);
enterpriseIPDRouter.get("/clearances/:admission_id", getAdmissionClearances);
enterpriseIPDRouter.post("/generate-bed-bill/:admission_id", generateBedStayBill);
enterpriseIPDRouter.put("/clearance/:admission_id/:department", updateDepartmentClearance);
enterpriseIPDRouter.post("/final-discharge", executeFinalDischarge);

export default enterpriseIPDRouter;
