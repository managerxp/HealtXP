import patientRecordRouter from "./routes/patientRecord.js";
import { holdTransaction } from "./config/tenant.js";
import express from "express";
import { noDuplicateSave } from "./middleware/noDuplicateSave.js";
import cors from "cors";
import dotenv from "dotenv";
import path from "path";
import session from "express-session";
import { sendBillReceipts } from "./services/billReceiptNotify.js";
import { sendMissedAppointmentNotes } from "./services/missedAppointmentNotify.js";
import { sendDischargeNotes } from "./services/dischargeNotify.js";
import { sendRefillReminders } from "./services/refillNotify.js";
import { sendMedicineReminders } from "./services/medicineReminderNotify.js";
import autopilotRouter from "./routes/autopilot.js";
import automationRouter, { RUNNERS } from "./routes/automation.js";
import whatsappInboundRouter from "./routes/whatsappInbound.js";
import clinicsRouter from "./routes/clinics.js";
import masterTemplatesRouter from "./routes/masterTemplates.js";
import usageRouter from "./routes/usage.js";
import whatsappInboxRouter from "./routes/whatsappInbox.js";
import { forgetOldChats } from "./services/whatsappInbox.js";
import portalLinkRouter from "./routes/portalLink.js";
import aiRouter from "./routes/ai.js";
import cron from "node-cron";
import passport from "./services/googleAuth.js";
import { requireLogin } from "./middleware/authMiddleware.js";
import { safeJson } from "./utils/safeJson.js";
import { databaseErrors } from "./middleware/dbErrors.js";
import { safeSortParams, limitLogins, rememberForFiles, forgetFiles, requireFileLogin, requireManualLogin } from "./middleware/security.js";
import { authorize } from "./middleware/authz.js";
import { auditAccess } from "./middleware/auditAccess.js";
import privacyRoutes from "./routes/privacy.js";
import printRoutes from "./routes/print.js";
import { checkAndSendExpiringSubscriptionEmails } from "./controllers/common/plan.Controller.js";
import { databaseReady } from "./config/database.js";

dotenv.config();

import authRoutes from "./routes/auth.js";
import portalRoutes from "./routes/portal.js";
import publicQueueRouter from "./routes/publicQueue.js";
import radiologyRouter from "./routes/radiology.js";
import otRouter from "./routes/ot.js";
import surgeryRouter from "./routes/surgery.js";
import consultationRouter from "./routes/consultation.js";
import patientRoutes from "./routes/patients.js";
import employeesRouter from "./routes/employees.js";
import rolesRouter from "./routes/roles.Routes.js";
import departmentsRouter from "./routes/departments.Routes.js";
import designationsRouter from "./routes/designations.Routes.js";

import doctorAvailabilityRouter from "./routes/doctorAvailability.Routes.js";

import { holidaysRouter } from "./routes/holidays.Routes.js";

import shifttemplatesRouter from "./routes/shifttemplates.Routes.js";

import shiftsRouter from "./routes/shifts.Route.js";

import specializationRoutes from "./routes/specialization.Routes.js";
import symptomRoutes from "./routes/symptom.Routes.js";

import buidlingMasterRouter from "./routes/buildingMaster.Routes.js";

import appointmentRoutes from "./routes/appointment.Routes.js";

import masterSlotRouter from "./routes/masterslot.Routes.js";
import floorMasterRouter from "./routes/floorMaster.Routes.js";
import wardsRouter from "./routes/wards.Routes.js";

import categoryRoutes from "./routes/category.Routes.js";

import roomsRouter from "./routes/roomsMaster.Routes.js";
import bedsRouter from "./routes/bedsMaster.Routes.js";

import referralRouter from "./routes/referral.Routes.js";
import checkInRouter from "./routes/checkin.Routes.js";

import manufacturerRoutes from "./routes/manufacturer.Routes.js";
import purchaseEntryRouter from "./routes/purchaseentry.Routes.js";
import equipmentRoutes from "./routes/equipment.Routes.js";
import leavesRouter from "./routes/leaves.Routes.js";
import insuranceRouter from "./routes/insurance.Routes.js";
import caseSheetRouter from "./routes/caseSheet.Routes.js";
import bedAllocationsRouter from "./routes/bedAllocations.Routes.js";
import workLocationRouter from "./routes/workLocations.Routes.js";
import labTestMasterRouter from "./routes/labTestMaster.Routes.js";

import equipmentNameRouter from "./routes/equipmentnamemaster.Routes.js";
import investigationRouter from "./routes/investigation.Routes.js";
import labReportRouter from "./routes/labReport.Routes.js";
import TreatmentPlanRouter from "./routes/treatmentPlan.Routes.js";
import medicineCategoryRouter from "./routes/medicineCategory.Routes.js";
import addMedicineRouter from "./routes/addMedicine.Routes.js";
import patientIntakeRouter from "./routes/patientIntake.Routes.js";
import EmergencyTriageRouter from "./routes/emergencyTriage.Routes.js";
import dietTypeMasterRouter from "./routes/DietaryAndKitchen/DietTypeMaster.Routes.js";
import foodItemsMasterRouter from "./routes/DietaryAndKitchen/FoodItemMaster.Routes.js";
import mealTemplateMasterRouter from "./routes/DietaryAndKitchen/MealTemplateMaster.Routes.js";
import prescriptionRouter from "./routes/prescription.Routes.js";
import dietPrescriptionRouter from "./routes/DietaryAndKitchen/DietPrescription.Routes.js";
import admissionsRouter from "./routes/admissions.Routes.js";
import kitchenRouter from "./routes/DietaryAndKitchen/Kitchen.Routes.js";
import itemsSubcategoryMasterRouter from "./routes/InventoryAndAsset/MasterData/itemsSubcategoryMaster.Routes.js";
import itemsCategoryRouter from "./routes/InventoryAndAsset/MasterData/itemsCategory.Routes.js";
import itemsMasterRouter from "./routes/InventoryAndAsset/MasterData/itemsMaster.Routes.js";
import drugsItemsRouter from "./routes/itemsMaster/drugItems.Routes.js";
import documentsmasterrouter from "./routes/itemsMaster/documentsmaster.Routes.js";
import opdVisistRouter from "./routes/opdVisit.Routes.js";
import ratesRouter from "./routes/itemsMaster/rates.Routes.js";
import donorRouter from "./routes/BloodManagement/Donor.Routes.js";
import patientProgressRouter from "./routes/InPatient/patientProgress.Routes.js";

import bloodCollectionRouter from "./routes/BloodManagement/BloodCollection.Routes.js";
import nursingCareNotesRouter from "./routes/InPatient/nursingCareNotes.Routes.js";
import dischargeSummaryRoutes from "./routes/InPatient/dischargeSummary.Routes.js";
import ipdCleranceRouter from "./routes/InPatient/ipdDischargeClearance.Routes.js";
import enterpriseIPDRouter from "./routes/InPatient/enterpriseIPD.Routes.js";
import prescriptionFulfillmentRoutes from "./routes/pharmacy/prescriptionFulfillment.Routes.js";
import enterprisePharmacyRoutes from "./routes/pharmacy/enterprisePharmacy.Routes.js";
import assetCategoryRouter from "./routes/BiomedicalEquipment_AssetManagement/AssetMaster/assetcategorymaster.Routes.js";
import drugIssueRouter from "./routes/pharmacy/drugIssue.Routes.js";
import assetRouter from "./routes/BiomedicalEquipment_AssetManagement/AssetMaster/assetmaster.Routes.js";

import labTestSampleCollectRouter from "./routes/Lab/labtestSampleCollect.Routes.js";
import labTestResultEntryRouter from "./routes/Lab/labTestResultEntry.Routes.js";

import pmFrequencyRouter from "./routes/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/pmfrequencysetup.Routes.js";
import pmscheduleRouter from "./routes/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/pmschedulesetup.Routes.js";
import pmeengineerassignmentRouter from "./routes/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/pmeengineerassignment.Routes.js";
import pmexecutionRouter from "./routes/BiomedicalEquipment_AssetManagement/PreventiveMaintenanceExecution/pmexecution.Routes.js";
import servicesRouter from "./routes/services/Services.Routes.js";
import EmergencyPatientRegistraionRouter from "./routes/Emergency/EmergencyPatientRegistraion.Routes.js";
import EmergencyVitalsRouter from "./routes/Emergency/EmergencyVitalsRecord.Routes.js";

import breakdownRouter from "./routes/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/breakdowncomplaintregister.Routes.js";
import EmergencyDecisionRouter from "./routes/Emergency/EmergencyDecision.Routes.js";

import CalibrationRouter from "./routes/BiomedicalEquipment_AssetManagement/Calibration/calibration.Routes.js";

import AMCContractRouter from "./routes/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/amccontract.Routes.js";
import taxRouter from "./routes/tax/tax.Routes.js";
import assetMovementAndTrackingRouter from "./routes/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/assetmovementandtracking.Routes.js";
import discountRouter from "./routes/discounts/discounts.Routes.js";
import assetDisposalRouter from "./routes/BiomedicalEquipment_AssetManagement/AssetDisposal/assetdisposal.Routes.js";
import PatientEncounterRouter from "./routes/PatientEncounter.Routes.js";
import CountryCurrencyRouter from "./routes/common/CountyCurrency.Routes.js";
import addressSearchRouter from "./routes/addressSearch.js";
import practiceAddressRouter from "./routes/practiceAddress.js";
import abdmRouter, { shareRouter as abdmShareRouter } from "./routes/abdm.js";
import { dataCallbacks as abdmDataCallbacks } from "./routes/abdmData.js";
import fhirApi, { keysRouter as fhirKeysRouter } from "./routes/fhirApi.js";
import hl7Router from "./routes/hl7.js";
import { startListener as startHl7Listener, startSync as startHl7Sync } from "./services/hl7.js";
import { hipCallbacks as abdmHipCallbacks, hipStaff as abdmHipStaff } from "./routes/abdmHip.js";
import { hiuCallbacks as abdmHiuCallbacks, hiuStaff as abdmHiuStaff } from "./routes/abdmHiu.js";
import HospitalInfoRouter from "./routes/common/Hospitalinfo.Routes.js";
import PlanRouter from "./routes/common/plan.Routes.js";
import therapyRouter from "./routes/eventbased/Therapy.Routes.js";
import RevisedserviceMapRouter from "./routes/Revised/Revised.Routes.js";
import ConsultMasterRouter from "./routes/common/ConsultaionMaster.Routes.js";
import ServiceConsumedRouter from "./routes/BillingModule/ServiceConsumed.Routes.js";

import SchemeMasterRouter from "./routes/Scheme_Management/schememaster.Routes.js";
import patientSchemeMappingRouter from "./routes/Scheme_Management/patientschememapping.Routes.js";
import schemeTariffRouter from "./routes/Scheme_Management/schemeTariff.Routes.js";
import schemePercentageRouter from "./routes/Scheme_Management/schemePercentage.Routes.js";
import schemeGroupRouter from "./routes/Scheme_Management/schemeGroup.Routes.js";
import advancePaymentRouter from "./routes/BillingModule/AdvancePayment.Routes.js";
import billingRouter from "./routes/BillingModule/Billing.Routes.js";
import paymentsRouter from "./routes/BillingModule/payments.Routes.js";
import icdMasterRouter from "./routes/common/icdMaster.Routes.js";
import TabMasterRouter from "./routes/common/tabMaster.Routes.js";
import tabAccessRouter from "./routes/common/tabAccess.Routes.js";
import doctorShiftRouter from "./routes/doctorShift/DoctorShift.routes.js";
import labTestCategoryRouter from "./routes/Lab/labTestCategoryMaster.Routes.js";
import lonicCodesRouter from "./routes/Lab/LonicCodesMaster.Routes.js";
import bloodBillingRouter from "./routes/BloodManagement/BloodBankBilling.Routes.js";
import InsuranceMasterRouter from "./routes/Insurance_Management/InsuranceMasters/InsuranceMaster.Routes.js";
import InsurancePlanRouter from "./routes/Insurance_Management/InsuranceMasters/InsurancePlanMaster.Routes.js";
import InsurancePolicyRuleRouter from "./routes/Insurance_Management/InsuranceMasters/InsurancePlanPolicyRules.Routes.js";
import InsuranceProcedureLimitRouter from "./routes/Insurance_Management/InsuranceMasters/InsuranceProcedureLimit.Routes.js";
import PatientInsuranceMappingRouter from "./routes/Insurance_Management/PatientInsuranceMapping/PatientInsuranceMapping.Routes.js";
import PatientInsuranceDocumentRouter from "./routes/Insurance_Management/PatientInsuranceMapping/PatientInsuranceDocument.Routes.js";
import qualificationsRouter from "./routes/qualifications.Route.js";
import preauthRouter from "./routes/Insurance_Management/PreAuthorization/PreAuth.Routes.js";
import preauthStatusRouter from "./routes/Insurance_Management/PreAuthorization/PreAuthStatus.routes.js";
import preauthDocumentRouter from "./routes/Insurance_Management/PreAuthorization/PreAuthDocument.Routes.js";
import qrRouter from "./routes/qrScan/qrScan.Routes.js";
import PreAuthQueryRouter from "./routes/Insurance_Management/PreAuthorization/PreAuthQuery.Routes.js";
import preAuthApprovalRouter from "./routes/Insurance_Management/PreAuthorization/PreAuthApproval.Routes.js";
import PreAuthEnhancementRouter from "./routes/Insurance_Management/PreAuthorization/PreAuthEnhancement.Routes.js";
import drugCheckRouter from "./routes/drugCheck.js";
import { staff as onlinePayStaff, publicPay as onlinePayPublic } from "./routes/onlinePay.js";
import { planPayWebhook } from "./routes/planPay.js";
import { publicWaiting, staffWaiting } from "./routes/waitingRoom.js";
import twoStepRouter from "./routes/twoStep.js";
import backupsRouter from "./routes/backups.js";
import { startNightlyBackups } from "./services/backup.js";
import safetyLogsRouter from "./routes/safetyLogs.js";
import clinicSummaryRouter from "./routes/clinicSummary.js";
import dentalRouter from "./routes/dental.js";
import appraisalsRouter from "./routes/appraisals.js";
import staffMealsRouter from "./routes/staffMeals.js";
import ambulanceRouter from "./routes/ambulance.js";
import canteenRouter from "./routes/canteen.js";
import ivfRouter from "./routes/ivf.js";
import opticalRouter from "./routes/optical.js";
import ayurvedaRouter from "./routes/ayurveda.js";
import teleconsultRouter from "./routes/teleconsult.js";
import portalTeleRouter from "./routes/portalTele.js";
import { publicClinic, portalBooking, staffDoctorBoard } from "./routes/booking.js";
import publicPlans from "./routes/publicPlans.js";
import contactRouter from "./routes/contact.js";
import radiologyFlagsRouter from "./routes/radiologyFlags.js";
import purchaseAnalyticsRouter from "./routes/purchaseAnalytics.js";
import depreciationRouter from "./routes/depreciation.js";
import { prRouter, poRouter } from "./routes/purchaseWorkflow.js";
import customFormsRouter from "./routes/customForms.js";
import referralTrackerRouter from "./routes/referralTracker.js";
import nursingRouter from "./routes/nursing.js";
import labFlagsRouter from "./routes/labFlags.js";
import paedsRouter from "./routes/paeds.js";
import obRouter from "./routes/ob.js";
import eyeRouter from "./routes/eye.js";
import psychiatryRouter from "./routes/psychiatry.js";
import diabetesRouter from "./routes/diabetes.js";
import tdsRouter from "./routes/tds.js";
import goLiveRouter from "./routes/goLive.js";
import claimRouter from "./routes/Insurance_Management/ClaimManagement/Claim.Routes.js";
import accountsRouter from "./routes/BillingModule/accounts.Routes.js";
import dashboardRouter from "./routes/dashboard.Routes.js";
import InsuranceReportsRouter from "./routes/Insurance_Management/Reports/InsuranceReports.Routes.js";
import marRouter from "./routes/InPatient/mar.Routes.js";
import taskRouter from "./routes/tasks/taskTickets.Routes.js";
import CSSDMastersRouter from "./routes/CSSD/Masters.Routes.js";
import CSSDRoutes from "./routes/CSSD/CSSD.Routes.js";
import EmrDocumentUploadRouter from "./routes/Emr/EmrDocumentUpload.Routes.js";
import procedureRouter from "./routes/procedures/Procedure.Routes.js";
import { feedbackRouter } from "./routes/feedback/feedbackRoutes.js";
import "./services/feedback/feedbackWorker.js";

// CMS – Complaint Management System
import complaintRouter from "./routes/CMS/complaint.Routes.js";

// HR Module additions
import attendanceRouter from "./routes/HR/attendance.Routes.js";
import payrollRouter from "./routes/HR/payroll.Routes.js";
import leaveTypeRouter from "./routes/HR/Leave/leaveType.Routes.js";
import leaveCreditRouter from "./routes/HR/Leave/leavecredit.Routes.js";
import leaveApplicationRouter from "./routes/HR/Leave/leaveapply.Routes.js";
import opdVitalsRouter from "./routes/OPD/opdVitals.Routes.js";
import CheckINRouter from "./routes/Onboarding/checkIn.Routes.js";
import CaseSheetRouter from "./routes/Onboarding/CaseSheet.Routes.js";
import preferredDepartmentsRouter from "./routes/prefrredDepartment.Routes.js";
import IssueItemPriceRouter from "./routes/Revised/issuableItemPriceMaster.Routes.js";
import labLabelsRouter from "./routes/Lab/labLableGeneration.Routes.js";
import OPDVisitsRouter from "./routes/OPD/OPDVisits.Routes.js";
import labInterpretationRouter from "./routes/Lab/LabInterpretation.Routes.js";
import BillingRouter from "./routes/NewBilling/Billing.Routes.js";
import InvoicePaymentRouter from "./routes/NewBilling/Payment.Routes.js";
import QuotationsRouter from "./routes/NewBilling/Quotations.Routes.js";
import FollowUpsRouter from "./routes/OPD/FollowUps.Routes.js";
import DashboardAccessRouter from "./routes/common/DashboardAccess.Routes.js";
import printTemplateRouter from "./routes/customization/printTemplate.Routes.js";
import StoreMasterRouter from "./routes/InventoryAndAsset/StoreManagement/StoreMaster.Routes.js";
import StoreInchargeRouter from "./routes/InventoryAndAsset/StoreManagement/StoreIncharge.Routes.js";
import UOMmasterRouter from "./routes/InventoryAndAsset/MasterData/UOMmaster.Routes.js";
import vendorMasterRouter from "./routes/InventoryAndAsset/MasterData/VendorMaster.Routes.js";
import itemSpecsParameterRouter from "./routes/InventoryAndAsset/MasterData/itemSpeficationsParameter.Routes.js";
import itemSpecsTemplateRouter from "./routes/InventoryAndAsset/MasterData/itemSpecsTemplate.Routes.js";
import itemSpecsTemplateFeildsRouter from "./routes/InventoryAndAsset/MasterData/itemSpecsTemplateFeilds.Routes.js";
import itemVarientRouter from "./routes/InventoryAndAsset/MasterData/itemVarient.Routes.js";
import grnRouter from "./routes/InventoryAndAsset/StoreManagement/grn.Routes.js";
import stockRouter from "./routes/InventoryAndAsset/StoreManagement/stock.Routes.js";
import inventoryAssetRouter from "./routes/InventoryAndAsset/StoreManagement/asset.Routes.js";
import assetMovementRouter from "./routes/InventoryAndAsset/StoreManagement/assetMovement.Routes.js";
import nonAssetTransferRouter from "./routes/InventoryAndAsset/StoreManagement/nonAssetTransfer.Routes.js";
import inventoryAssetsDashboardRouter from "./routes/InventoryAndAsset/inventoryAssetsDashboard.Routes.js";
import accountingRouter from "./routes/accounting/accounting.Routes.js";

const app = express();
const PORT = process.env.PORT || 5000;
app.disable("x-powered-by");
app.set("json replacer", safeJson);
if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) console.warn("⚠️ SESSION_SECRET is not set in .env. Set a long random value before real use.");

// the websites allowed to call this server: FRONTEND_URLS plus the public address; local ports only when nothing is set
const allowedOrigins = [
  ...(process.env.FRONTEND_URLS?.split(",") ?? ["http://localhost:5173", "http://localhost:5180"]),
  process.env.PORTAL_URL,
].map((url) => url?.trim().replace(/\/+$/, "")).filter(Boolean);
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error("Not allowed by CORS"));
      }
    },
    credentials: true,
  }),
);

app.use(abdmShareRouter);
app.use(abdmHipCallbacks);
app.use(abdmHiuCallbacks); // ABDM M3 callbacks and the records push, no login
app.use("/fhir", fhirApi); // read-only FHIR API, its own access keys, no login
app.use(abdmDataCallbacks); // ABDM M2 callbacks, no login // ABDM posts the scanned profile here, no login
app.use("/api/whatsapp/webhook", whatsappInboundRouter); // before the JSON parser: the signature needs the raw body
app.use("/api/plan-pay", planPayWebhook); // Razorpay telling us a clinic paid for its plan
app.use("/api/pay", onlinePayPublic); // pay-by-link page and the Razorpay webhook, no login (the link token is the key)
app.use(express.json());

// behind nginx: take the visitor's address and https from its headers (login limits use the address)
if (process.env.NODE_ENV === "production") app.set("trust proxy", 1);

// Session middleware (required for Passport)
app.use(
  session({
    secret: process.env.SESSION_SECRET || "your_fallback_session_secret",
    resave: false,
    saveUninitialized: false,
    cookie: {
      secure: process.env.NODE_ENV === "production", // needs HTTPS
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
    },
  }),
);

// Initialize Passport
app.use(passport.initialize());
app.use(passport.session());
app.use(express.json());
app.use(noDuplicateSave());
app.use(holdTransaction); // a save made of several queries stays on one database connection

// Serve static files (for uploaded images)
app.use("/uploads/manual", requireManualLogin, express.static(path.join(process.cwd(), "user-manual")));
app.use("/uploads", requireFileLogin, express.static(path.join(process.cwd(), "uploads")));

// Every /api route needs a login unless listed in authMiddleware.js
app.use("/api", databaseErrors);
app.use("/api", limitLogins);
app.post("/api/auth/logout", forgetFiles);
app.use("/api", requireLogin, rememberForFiles, safeSortParams, authorize, auditAccess);

// Routes
app.use("/api/auth", authRoutes);
app.use("/api/portal", portalRoutes);
app.use("/api/portal", portalTeleRouter);
app.use("/api/portal", portalBooking);
app.use("/api/public-clinic", publicClinic);
app.use("/api/doctor-board", staffDoctorBoard)
app.use("/api/patient-record", patientRecordRouter);
app.use("/api/public-plans", publicPlans);
app.use("/api/contact", contactRouter);
app.use("/api/video-visits", teleconsultRouter);
app.use("/api/optical", opticalRouter);
app.use("/api/ivf", ivfRouter);
app.use("/api/staff-meals", staffMealsRouter);
app.use("/api/ambulance", ambulanceRouter);
app.use("/api/canteen", canteenRouter);
app.use("/api/appraisals", appraisalsRouter);
app.use("/api/dental", dentalRouter);
app.use("/api/clinic-summary", clinicSummaryRouter);
app.use("/api/fhir-keys", fhirKeysRouter);
app.use("/api/hl7", hl7Router);
app.use("/api/ayurveda", ayurvedaRouter);
app.use("/api/public-queue", publicQueueRouter);
app.use("/api/privacy", privacyRoutes);
app.use("/api/print", printRoutes);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/patients", patientRoutes);
app.use("/api/employees", employeesRouter);
app.use("/api/roles", rolesRouter);
app.use("/api/departments", departmentsRouter);
app.use("/api/designations", designationsRouter);
app.use("/api/holidays", holidaysRouter);

app.get("/api/health", (req, res) => {
  res.status(200).json({ message: "EMR Backend Server is running!" });
});

app.use("/api/specializations", specializationRoutes);
app.use("/api/symptoms", symptomRoutes);

app.use("/api/slots", masterSlotRouter);
app.use("/api/appointments", appointmentRoutes);

//referral
app.use("/api/referrals", referralRouter);

//checkin routes
app.use("/api/check-in", checkInRouter);

//shifts
app.use("/api/shifts", shiftsRouter);
app.use("/api/doctor-availability", doctorAvailabilityRouter);

app.use("/api/shifttemplates", shifttemplatesRouter);

//building master routes
app.use("/api/building-master", buidlingMasterRouter);

//floor master routes
app.use("/api/floor-master", floorMasterRouter);

//wards master
app.use("/api/wards-master", wardsRouter);
//category master

app.use("/api/category-master", categoryRoutes);

//manufacturer master
app.use("/api/manufacturer-master", manufacturerRoutes);

//purchase entry
app.use("/api/purchase-entry", purchaseEntryRouter);

//equipment name master
app.use("/api/equipmentname-master", equipmentNameRouter);

//equipment master
app.use("/api/equipment-master", equipmentRoutes);

//rooms master
app.use("/api/rooms-master", roomsRouter);

//beds master
app.use("/api/beds-master", bedsRouter);

// Leaves management
app.use("/api/leaves", leavesRouter);

//insurance routes
app.use("/api/insurance", insuranceRouter);

//casesheet routes
app.use("/api/casesheets", caseSheetRouter);

// Bed allocation routes
app.use("/api/bed-allocations", bedAllocationsRouter);

// Investigation routes
app.use("/api/investigations", investigationRouter);
app.use("/api/radiology", radiologyRouter);
app.use("/api/radiology-flags", radiologyFlagsRouter);
app.use("/api/ot", otRouter);
app.use("/api/surgery", surgeryRouter);
app.use("/api/consultation", consultationRouter);

//work_locations
app.use("/api/work-locations", workLocationRouter);
//lab Test Master routes
app.use("/api/lab-test-master", labTestMasterRouter);

// Lab Report routes
app.use("/api/lab-reports", labReportRouter);

//treatment plan routes
app.use("/api/treatment-plans", TreatmentPlanRouter);

// Medicine Category routes
app.use("/api/medicine-categories", medicineCategoryRouter);

//add Medicine routes
app.use("/api/medicines", addMedicineRouter);

//patient intake routes
app.use("/api/patient-intake", patientIntakeRouter);

//emergency triage routes
app.use("/api/emergency-triage", EmergencyTriageRouter);

//Dietary And Kitchen Management Module
//1. Diet Type Master
app.use("/api/diet-type-master", dietTypeMasterRouter);

//2. Food Items Master
app.use("/api/food-items-master", foodItemsMasterRouter);

//3. Meal Template Master
app.use("/api/meal-template-master", mealTemplateMasterRouter);

//4. Diet Prescription
app.use("/api/diet-prescription", dietPrescriptionRouter);

//5. Kitchen
app.use("/api/kitchen", kitchenRouter);

// Prescription routes
app.use("/api/prescriptions", prescriptionRouter);

//Admissions
app.use("/api/admissions", admissionsRouter);

//items-master
//1. items_subcategory_master
app.use("/api/items-subCategory-master", itemsSubcategoryMasterRouter);

//2. items category routes
app.use("/api/items-category", itemsCategoryRouter);

//3. items master routes
app.use("/api/items-master", itemsMasterRouter);

//4. drug items routes
app.use("/api/drugs-items", drugsItemsRouter);

app.use("/api/documents-master", documentsmasterrouter);

//opd vist routes
// Express matches paths case-insensitively, so "/api/OPD-visits" (the nurse/doctor queue router
// mounted further down) used to be answered by this router instead. Only serve the exact lowercase path here.
app.use("/api/opd-visits", (req, res, next) =>
  req.baseUrl === "/api/opd-visits" ? opdVisistRouter(req, res, next) : next()
);
//rates routes
app.use("/api/rates-master", ratesRouter);

//Blood Management Module
//1.Donor Registration
app.use("/api/donor", donorRouter);

//2. Blood Collection
app.use("/api/blood", bloodCollectionRouter);

//3. blood billing
app.use("/api/blood-billing", bloodBillingRouter);

//patient progress routes
app.use("/api/patient-progress", patientProgressRouter);

//doctor daily notes routes
app.use("/api/daily-notes", patientProgressRouter);

//nurse care daily notes routes
app.use("/api/nursing-care-notes", nursingCareNotesRouter);

//discharge summary routes
app.use("/api/discharge-summaries", dischargeSummaryRoutes);

// IPD Discharge Clearance Routes
app.use("/api/ipd-discharge-clearances", ipdCleranceRouter);

// Complete Enterprise IPD Module Routes
app.use("/api/ipd", enterpriseIPDRouter);

//Enterprise Pharmacy Management Routes
app.use("/api/pharmacy", enterprisePharmacyRoutes);

//Prescription Fulfillment Routes
app.use("/api/prescription-fulfillments", prescriptionFulfillmentRoutes);
//asset category routes
app.use("/api/asset-master", assetCategoryRouter);

//drug Issue Routes
app.use("/api/drug-issues", drugIssueRouter);

//asset master routes
app.use("/api/asset-master", assetRouter);
//Lab Test Sample Collection Routes
app.use("/api/lab-test-sample-collections", labTestSampleCollectRouter);

//lab test result entry routes
app.use("/api/lab-test-results", labTestResultEntryRouter);

//pm frequency routes
app.use("/api/pm-frequency", pmFrequencyRouter);

//pm schedule routes
app.use("/api/pm-schedule", pmscheduleRouter);

//pme engineer assignment
app.use("/api/pm-engineer-assignment", pmeengineerassignmentRouter);

//pm task routes
app.use("/api/pm-execution", pmexecutionRouter);
//services
app.use("/api/services", servicesRouter);
//emergency patient registration routes
app.use("/api/emergency-patient", EmergencyPatientRegistraionRouter);

//emergency vitals record routes
app.use("/api/emergency-vitals", EmergencyVitalsRouter);

//breakdown routes
app.use("/api/breakdown", breakdownRouter);
// Emergency Clinical Decision Routes
app.use("/api/emergency-clinical-decisions", EmergencyDecisionRouter);

//calibration routes
app.use("/api/calibration", CalibrationRouter);

//tax routes
app.use("/api/tax", taxRouter);

//discounts routes
app.use("/api/discount", discountRouter);

//amc routes
app.use("/api/amc-contract", AMCContractRouter);

//asset movement and tracking routes
app.use("/api/asset-movement-and-tracking", assetMovementAndTrackingRouter);

//asset disposal routes
app.use("/api/asset-disposal", assetDisposalRouter);

//patient encounter routes
app.use("/api/patient-encounters", PatientEncounterRouter);

//coutry currency routes
app.use("/api/country-currencies", CountryCurrencyRouter);
app.use("/api/address-search", addressSearchRouter);
app.use("/api/practice-address", practiceAddressRouter);
app.use("/api/abdm/hip", abdmHipStaff);
app.use("/api/abdm/hiu", abdmHiuStaff);
app.use("/api/abdm", abdmRouter);

//hospital info routes
app.use("/api/hospital-info", HospitalInfoRouter);

//subscription plan routes
app.use("/api/plans", PlanRouter);


//event based
//1. therapy routes
app.use("/api/therapies", therapyRouter);

//2. consultation Master
app.use("/api/consultations", ConsultMasterRouter);


//Revised
app.use("/api/revised-service-map", RevisedserviceMapRouter);

//Service Consumed Routes
app.use('/api/service-consumed', ServiceConsumedRouter);

// Scheme Master Routes
app.use("/api/scheme-master", SchemeMasterRouter);

// Patient Scheme Mapping Routes
app.use("/api/patient-scheme-mapping", patientSchemeMappingRouter);
//Scheme Tariff Routes
app.use("/api/scheme-tariff", schemeTariffRouter);

//scheme percentage discount routes
app.use("/api/scheme-percentage-discount", schemePercentageRouter);

//scheme group price routes
app.use("/api/scheme-group-price", schemeGroupRouter);

//advance payment routes
app.use("/api/advance-payments", advancePaymentRouter);

//billing module routes
app.use("/api/billing", billingRouter);

//payments routes
app.use("/api/payments", paymentsRouter);

//icd-master routes
app.use("/api/icd-master", icdMasterRouter);

//tab-master routes
app.use("/api/tab-master", TabMasterRouter);

//tab access routes
app.use("/api/tab-access", tabAccessRouter);

//doctor shifts
app.use("/api/doctor-shifts", doctorShiftRouter);


//lab test category master routes
app.use("/api/lab-test-category", labTestCategoryRouter);

//lonic code master routes
app.use("/api/lonic-codes", lonicCodesRouter);

// insurance company routes
app.use("/api/insurance-master", InsuranceMasterRouter);

// insurance plan routes
app.use("/api/insurance-plan-master", InsurancePlanRouter);

// insurance policy rules
app.use("/api/insurance-policy-rules", InsurancePolicyRuleRouter);

// insurance procedure limits
app.use("/api/insurance-procedure-limit", InsuranceProcedureLimitRouter);

// patient insurance mapping
app.use("/api/patient-insurance-mapping", PatientInsuranceMappingRouter);

// patient insurance document routes
app.use("/api/patient-insurance-documents", PatientInsuranceDocumentRouter);

//qualifications routes
app.use("/api/qualifications", qualificationsRouter);

//preauth routes
app.use("/api/preauth", preauthRouter);

//preauth status log routes
app.use("/api/preauth-status", preauthStatusRouter);

//preauth document routes
app.use("/api/preauth-documents", preauthDocumentRouter);

//qr scan routes
app.use("/api/qr-scan", qrRouter);
//preauth query routes
app.use("/api/preauth-query", PreAuthQueryRouter);

//preauth approval routes
app.use("/api/preauth-approval", preAuthApprovalRouter);

// preauth enhancement routes
app.use("/api/preauth-enhancement", PreAuthEnhancementRouter);

app.use("/api/claims", claimRouter);
app.use("/api/go-live", goLiveRouter);
app.use("/api/tds", tdsRouter);
app.use("/api/diabetes", diabetesRouter);
app.use("/api/psychiatry", psychiatryRouter);
app.use("/api/eye", eyeRouter);
app.use("/api/ob", obRouter);
app.use("/api/paeds", paedsRouter);
app.use("/api/lab-flags", labFlagsRouter);
app.use("/api/nursing", nursingRouter);
app.use("/api/referral-tracker", referralTrackerRouter);
app.use("/api/custom-forms", customFormsRouter);
app.use("/api/purchase-requisitions", prRouter);
app.use("/api/depreciation", depreciationRouter);
app.use("/api/purchase-analytics", purchaseAnalyticsRouter);
app.use("/api/Inventory_Purchase_Stores_purchase-orders", poRouter);
app.use("/api/safety-logs", safetyLogsRouter);
app.use("/api/backups", backupsRouter);
app.use("/api/two-step", twoStepRouter);
app.use("/api/public-waiting", publicWaiting);
app.use("/api/waiting-room", staffWaiting);
app.use("/api/online-pay", onlinePayStaff);
app.use("/api/drug-check", drugCheckRouter);

//acconunts routes
app.use("/api/accounts", accountsRouter);

app.use("/api/insurance-reports", InsuranceReportsRouter);
//Mar routes
app.use("/api/mar", marRouter);

//tasks routes
app.use("/api/tasks", taskRouter)

//CSSD-Masters routes
app.use("/api/cssd-masters", CSSDMastersRouter);
// CSSD Routes
app.use("/api/cssd", CSSDRoutes);

//Procedure routes
app.use("/api/procedures", procedureRouter);

//emr documents
app.use("/api/emr-documents", EmrDocumentUploadRouter);

// CMS – Complaint Management System
app.use("/api/complaints", complaintRouter);

// HR Module additions
app.use("/api/attendance", attendanceRouter);
app.use("/api/payroll", payrollRouter);
//feedback rotes
app.use('/api/feedback', feedbackRouter);

// leave module routes
app.use("/api/leave-type", leaveTypeRouter);
app.use("/api/credit-leave", leaveCreditRouter);
app.use("/api/leave-apply", leaveApplicationRouter);
//opd vitals routes
app.use('/api/opd-vitals', opdVitalsRouter);

//new checkin routes
app.use('/api/checkins', CheckINRouter);

//new Caseheet routes
app.use('/api/new-casesheets', CaseSheetRouter);

//preferred department routes
app.use("/api/preferred-departments", preferredDepartmentsRouter);

//issuable items price routes
app.use('/api/issuable-items-prices', IssueItemPriceRouter);

//lab label routes
app.use('/api/lab-labels', labLabelsRouter);

//opd visits routes
app.use('/api/OPD-visits', OPDVisitsRouter);

//lab -interpretation routes
app.use('/api/lab-interpretation', labInterpretationRouter)

app.use('/api/new-billing', BillingRouter);

app.use('/api/invoice-payments', InvoicePaymentRouter);

app.use('/api/quotations', QuotationsRouter);

app.use('/api/follow-ups', FollowUpsRouter);

app.use('/api/dashboard-access', DashboardAccessRouter);
app.use('/api/customization/print-templates', printTemplateRouter);

//Inventory And Assets
app.use('/api/store-master', StoreMasterRouter);
app.use('/api/store-incharge', StoreInchargeRouter)
app.use('/api/uom-master', UOMmasterRouter)
app.use('/api/vendor-master', vendorMasterRouter)
app.use('/api/item-specs-parameter', itemSpecsParameterRouter)
app.use('/api/item-specs-template',itemSpecsTemplateRouter)
app.use('/api/item-specs-tempfeilds',itemSpecsTemplateFeildsRouter)
app.use('/api/item-specs-template-fields', itemSpecsTemplateFeildsRouter)
app.use('/api/item-varient',itemVarientRouter)
app.use('/api/grn', grnRouter);
app.use('/api/stock', stockRouter);
app.use('/api/assets', inventoryAssetRouter);
app.use('/api/inventory-assets', inventoryAssetRouter);
app.use('/api/asset-movement', assetMovementRouter);
app.use('/api/asset-movements', assetMovementRouter);
app.use('/api/non-asset-transfers', nonAssetTransferRouter);
app.use('/api/inventory-assets/dashboard', inventoryAssetsDashboardRouter);
app.use('/api/assets-inventory-dashboard', inventoryAssetsDashboardRouter);

// Finance & Accounting Module
app.use('/api/finance', accountingRouter);
app.use('/api/ai', aiRouter);
app.use('/api/autopilot', autopilotRouter);
app.use('/api/automation', automationRouter);
app.use('/api/clinics', clinicsRouter);
app.use('/api/master-templates', masterTemplatesRouter);
app.use('/api/usage', usageRouter);
app.use('/api/whatsapp-inbox', whatsappInboxRouter);
app.use('/api/portal-link', portalLinkRouter);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: "Something went wrong!" });
});

// Start server
databaseReady
  .then(() => {
    app.listen(PORT, () => {
      console.log(`✅ Server is running on port ${PORT}`);
      console.log("✅ Allowed Origins:", allowedOrigins);

      if (process.env.HL7_PORT) startHl7Listener(Number(process.env.HL7_PORT));
      startHl7Sync();
      startNightlyBackups();

      cron.schedule("0 */6 * * *", () => {
        checkAndSendExpiringSubscriptionEmails();
      });
      // with AUTOMATION_KEY set, n8n runs the reminder jobs (POST /api/automation/run/<job>); the app's own timer stays off for them
      if (!process.env.AUTOMATION_KEY) for (const run of Object.values(RUNNERS)) cron.schedule("*/15 * * * *", () => run());
      cron.schedule("*/15 * * * *", sendBillReceipts);
      cron.schedule("*/15 * * * *", sendMissedAppointmentNotes);
      cron.schedule("*/15 * * * *", sendDischargeNotes);
      if (!process.env.AUTOMATION_KEY) cron.schedule("*/15 * * * *", () => RUNNERS.prescription_ready());
      cron.schedule("*/15 * * * *", sendRefillReminders);
      cron.schedule("*/15 * * * *", sendMedicineReminders);
      cron.schedule("30 3 * * *", () => forgetOldChats().catch((e) => console.error("Old chats not removed:", e.message)));
      setTimeout(() => {
        checkAndSendExpiringSubscriptionEmails();
      }, 15000);
    });
  })
  .catch((err) => {
    console.error("❌ Database initialization failed. Server not started:", err.message);
    process.exit(1);
  });