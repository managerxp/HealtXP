import { useMode } from "./utils/appMode";
import { lazy, Suspense, useLayoutEffect } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
  useLocation,
} from "react-router-dom";
import { ChakraProvider, Tr } from "@chakra-ui/react";
import { AuthProvider } from "./context/AuthContext";
import theme from "./theme/theme";

// visitors to the website should not have to download the staff screens first
const Login = lazy(() => import("./pages/Login"));
const LandingPage = lazy(() => import("./pages/LandingPage"));
const FullDashboard = lazy(() => import("./pages/Dashboard"));
const Explain3D = lazy(() => import("./pages/Explain3D"));
const ClinicHome = lazy(() => import("./pages/ClinicHome"));
const Dashboard = () => (useMode()[0] === "clinic" ? <ClinicHome /> : <FullDashboard />);
const Layout = lazy(() => import("./components/ui/Layout/Layout"));
const AdminLayout = lazy(() => import("./components/ui/Layout/AdminLayout"));
import ProtectedRoute from "./components/ui/Auth/ProtectedRoute";
//import AddEmployee from "./pages/AddEmployees/AddEmployee";
const AddEmployee = lazy(() => import("./modules/HRModule/AddEmployees/AddEmployee"));
const Patients = lazy(() => import("./pages/Patients"));
//const Employees = lazy(() => import("./pages/Employees"));
const Employees = lazy(() => import("./modules/HRModule/AddEmployees/Employees"));
import SpinnerComponent from "./components/ui/Spinner/Spinner";
const AddDesignation = lazy(() => import("./pages/AddDesignation"));
const AddDepartment = lazy(() => import("./pages/AddDepartment"));
const AddRole = lazy(() => import("./pages/AddRole"));
const AddShiftTemplate = lazy(() => import("./modules/HRModule/Shifts/AddShiftTemplate.jsx"));
const AddDoctorAvailability = lazy(() => import("./pages/AddDoctorAvailability"));
const AssignShift = lazy(() => import("./modules/HRModule/Shifts/AssignShift.jsx"));
const AddSpecialization = lazy(() => import("./pages/AddSpecialzation"));
const AddSymptom = lazy(() => import("./pages/AddSymptom"));

const DiagnosisPage = lazy(() => import("./modules/care/DiagnosisPage"));
const TreatmentPlanPage = lazy(() => import("./Employee/TreatmentPlan"));
const MedicationAdministrationPage = lazy(() => import("./modules/care/MedicationAdministrationPage"));
const TherapySessionPage = lazy(() => import("./modules/care/TherapySessionPage"));
const ConsultationDashboard = lazy(() => import("./modules/care/ConsultationDashboard"));
const PatientEducationPage = lazy(() => import("./modules/care/PatientEducationPage"));

const PatientCheckInPage = lazy(() => import("./Employee/InPatientCheckInPage"));
const AdmissionOrderPage = lazy(() => import("./modules/Admissions/AdmissionOrderPage"));
const PatientIntakePage = lazy(() => import("./modules/Admissions/PatientIntakePage"));
const RoomAssignmentPage = lazy(() => import("./modules/Admissions/RoomAssignmentPage"));
const ReferralModule = lazy(() => import("./pages/Referral"));
const MedicationReconciliationModule = lazy(() => import("./modules/dischargeplanning/MedicationReconciliation"));

const DischargeOrderPage = lazy(() => import("./modules/dischargeplanning/DischargeOrderPage"));
const DischargeSummaryPage = lazy(() => import("./modules/dischargeplanning/DischargeSummaryPage"));

const TariffMaster = lazy(() => import("./modules/Tariff&Billing/TariffMaster"));

const HolidaysCalendar = lazy(() => import("./components/ui/holidays"));

const RoomBedAllocation = lazy(() => import("./modules/RoomBedAllocation/RoomBedAllocation"));
const PatientTransfer = lazy(() => import("./modules/RoomBedAllocation/PatientTransfer"));
const BedRelease = lazy(() => import("./modules/RoomBedAllocation/BedRelease"));
const OccupancyDashboard = lazy(() => import("./Employee/OccupancyDashboard"));
const HouseKeepingAllocation = lazy(() => import("./modules/HouseKeepingAndMaintenance/HousekeepingAllocation"));

const BuildingMaster = lazy(() => import("./modules/buildingandfloorsetup/BuildingMaster"));
const FloorMaster = lazy(() => import("./modules/buildingandfloorsetup/FloorMaster"));
const DepartmentMaster = lazy(() => import("./modules/departmentsetup/DepartmentMaster"));
const DepartmentFloorMapping = lazy(() => import("./modules/departmentsetup/DepartmentFloorMapping"));

const InsuranceMapping = lazy(() => import("./modules/Tariff&Billing/InsuranceMapping"));
const EquipmentMaster = lazy(() => import("./modules/Equipment&Facility/EquipmentMaster"));
const EquipmentMapping = lazy(() => import("./modules/Equipment&Facility/EquipmentMapping"));
const EquipmentStatusTracker = lazy(() => import("./modules/Equipment&Facility/EquipmentStatusTracker"));
const ViewShiftPage = lazy(() => import("./modules/HRModule/Shifts/ViewShiftPage.jsx"));
const MasterSlot = lazy(() => import("./pages/SlotsMaster"));
const AppointmentsPage = lazy(() => import("./pages/Appointments"));
const BookVisit = lazy(() => import("./pages/BookVisit"));
const PatientCheckIn = lazy(() => import("./Employee/MainCkeckIn"));
const WardMaster = lazy(() => import("./modules/wardSetup/WardMaster"));

const CategoryMaster = lazy(() => import("./modules/Equipment&Facility/CategoryMaster"));
const ManufacturerMaster = lazy(() => import("./modules/Equipment&Facility/ManufacturerMaster"));
const PurchaseEntry = lazy(() => import("./modules/Equipment&Facility/PurchaseEntry"));
const AddEquipmentMaster = lazy(() => import("./modules/Equipment&Facility/AddEquipmentMaster"));

const RoomsMaster = lazy(() => import("./modules/buildingandfloorsetup/RoomMaster"));
const BedsMaster = lazy(() => import("./modules/buildingandfloorsetup/BedsMaster"));
const Myshifts = lazy(() => import("./pages/myshifts"));
const UpcomingAppointments = lazy(() => import("./Employee/upcomingAppointments"));
const LeaveApplication = lazy(() => import("./modules/HRModule/LeaveManagement/LeaveApplication.jsx"));
const LeaveApproval = lazy(() => import("./modules/HRModule/LeaveManagement/leaveApproval.jsx"));
const ManageBeds = lazy(() => import("./modules/buildingandfloorsetup/ManageBeds"));
const OPDCheckIn = lazy(() => import("./modules/opdCheckin/OPDCheckin"));
const InpatientCasesheetsPage = lazy(() => import("./Employee/caseSheetInpatent"));
const BedAllocationPage = lazy(() => import("./Employee/BedAllocation"));
const BedTransferPage = lazy(() => import("./components/BedTransferPage"));
const BedReleasePage = lazy(() => import("./components/BedReleasePage"));
const BedAllocationNewPage = lazy(() => import("./components/BedAllocationNewPage"));

const AddEquipment = lazy(() => import("./modules/Equipment&Facility/AddEquipment"));
const EquipmentNameMaster = lazy(() => import("./modules/Equipment&Facility/EquipmentNameMaster"));

const MasterLabTests = lazy(() => import("./pages/MasterLabTests"));
const ExaminationPage = lazy(() => import("./Employee/ExaminationPage"));
const StartExaminationPage = lazy(() => import("./components/examination/startExamnination"));
const AddTestPage = lazy(() => import("./components/examination/AddTest"));
const EditInvestigationPage = lazy(() => import("./components/examination/EditInvestigationPage"));
const InvestigationListPage = lazy(() => import("./modules/Lab/InvestigationAddResultPage"));
const InvestigationReportsPage = lazy(() => import("./components/examination/InvestigationReportsPage"));
const DoctorDashboard = lazy(() => import("./components/dashboards/DoctorDashboard"));
const MedicineCategories = lazy(() => import("./pages/MedicineCategory"));
const MedicineManagement = lazy(() => import("./Employee/AddMedicine"));
import { PatientFormProvider } from "./context/PatientFormContext";
const AddPatient = lazy(() => import("./pages/AddPatients/AddPatient"));
const BasicInfo = lazy(() => import("./pages/AddPatients/BasicInfo"));
const ContactInfo = lazy(() => import("./pages/AddPatients/ContactInfo"));
const AddressInfo = lazy(() => import("./pages/AddPatients/AddressInfo"));
const IdentificationInfo = lazy(() => import("./pages/AddPatients/IdentificationInfo"));
const MedicalInfo = lazy(() => import("./pages/AddPatients/MedicalInfo"));
import { EmployeeFormProvider } from "./context/EmployeeFormContext";
const EmpBasicInfo = lazy(() => import("./modules/HRModule/AddEmployees/EmpBasicInfo").then((m) => ({ default: m.EmpBasicInfo })));
const EmpContactInfo = lazy(() => import("./modules/HRModule/AddEmployees/EmpContactInfo").then((m) => ({ default: m.EmpContactInfo })));
const EmpAddressInfo = lazy(() => import("./modules/HRModule/AddEmployees/EmpAddressInfo").then((m) => ({ default: m.EmpAddressInfo })));

const DrugMaster = lazy(() => import("./modules/itemsMaster/DrugMaster"));
const DietTypeMaster = lazy(() => import("./modules/DietaryAndKitchen/DietTypeMaster"));
const FoodItemMaster = lazy(() => import("./modules/DietaryAndKitchen/FoodItemMaster"));
const MealTemplateMaster = lazy(() => import("./modules/DietaryAndKitchen/MealTemplateMaster"));
const Prescriptions = lazy(() => import("./components/examination/Prescriptions"));
const PrescriptionDetails = lazy(() => import("./components/examination/PrescriptionDetails"));
const CreatePrescription = lazy(() => import("./components/examination/CreatePrescription"));
const DietPrescription = lazy(() => import("./modules/DietaryAndKitchen/DietPrescription"));
const DietPrescriptionsList = lazy(() => import("./modules/DietaryAndKitchen/DietPrescriptionsList"));

const StoreMasterPage = lazy(() => import("./modules/AssetsAndInventory/StoreManagement/StoreMaster.jsx"));
const StoreInchargePage = lazy(() => import("./modules/AssetsAndInventory/StoreManagement/StoreIncharge.jsx"));
const VendorMasterPage = lazy(() => import("./modules/AssetsAndInventory/MasterData/VendorMasterPage"));
const CategoryMasterPage = lazy(() => import("./modules/Inventory_Purchase_Stores/Master/CategoryMasterPage"));
const UOMMasterPage = lazy(() => import("./modules/AssetsAndInventory/MasterData/UOMMasterPage"));
const ItemSpecsParameterPage = lazy(() => import("./modules/AssetsAndInventory/MasterData/itemSpecsParameter"));
const ItemSpecsTemplatePage = lazy(() => import("./modules/AssetsAndInventory/MasterData/itemSpecsTemplate"));
const ItemSpecsTemplateFieldsPage = lazy(() => import("./modules/AssetsAndInventory/MasterData/itemSpecsTemplateFeilds"));
const ItemVariantPage = lazy(() => import("./modules/AssetsAndInventory/MasterData/itemVarient"));
const GoodsReceiptNotePage = lazy(() => import("./modules/AssetsAndInventory/StoreManagement/GRN.jsx"));
const StockManagementPage = lazy(() => import("./modules/AssetsAndInventory/StoreManagement/StockManagement.jsx"));
const AssetManagementPage = lazy(() => import("./modules/AssetsAndInventory/StoreManagement/AssetManagement.jsx"));
const AssetMovementManagementPage = lazy(() => import("./modules/AssetsAndInventory/StoreManagement/AssetMovement.jsx"));
const NonAssetTransferPage = lazy(() => import("./modules/AssetsAndInventory/StoreManagement/NonAssetTransfer.jsx"));
const InventoryAssetsDashboard = lazy(() => import("./modules/AssetsAndInventory/InventoryAssetsDashboard.jsx"));
const PurchaseRequisitionCreate = lazy(() => import("./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionCreate"));
const PurchaseRequisitionList = lazy(() => import("./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionList"));
const PurchaseRequisitionEdit = lazy(() => import("./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionEdit"));
const PurchaseRequisitionApproval = lazy(() => import("./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionApproval"));
const POCreate = lazy(() => import("./modules/Inventory_Purchase_Stores/PurchaseOrder/POCreate"));
const PurchaseOrderList = lazy(() => import("./modules/Inventory_Purchase_Stores/PurchaseOrder/PurchaseOrderList"));
const POApproval = lazy(() => import("./modules/Inventory_Purchase_Stores/PurchaseOrder/POApproval"));
const GRNCreatePage = lazy(() => import("./modules/Inventory_Purchase_Stores/GRN/GRNCreatePage"));

const KitchenDashboard = lazy(() => import("./modules/DietaryAndKitchen/KitchenDashboard"));
const OPDpatientCasesheetsPage = lazy(() => import("./modules/OPD/Opdvitals"));
const ItemsSubcategoryMaster = lazy(() => import("./modules/AssetsAndInventory/MasterData/ItemsSubcategoryMaster"));
const CategoryManagement = lazy(() => import("./modules/AssetsAndInventory/MasterData/itemsCategory.jsx"));
const ItemsMaster = lazy(() => import("./modules/AssetsAndInventory/MasterData/itemsMaster.jsx"));
const CreateFollowUpPage = lazy(() => import("./components/examination/FollowUpPage"));
const DocumentMaster = lazy(() => import("./modules/itemsMaster/DocumentsMaster"));
const RateMaster = lazy(() => import("./modules/itemsMaster/RateMaster"));
const OPDVisitsDashboard = lazy(() => import("./modules/OPD/OPDvisist"));
const DonorRegistration = lazy(() => import("./modules/BloodBankManagement/DonorRegistration"));
const DonorScreening = lazy(() => import("./modules/BloodBankManagement/DonorScreening"));
const DonorsAndScreening = lazy(() => import("./modules/BloodBankManagement/DonorsAndScreening"));
const PatientListPage = lazy(() => import("./modules/InPatient/ActiveInPatients"));
const AddProgressNotesPage = lazy(() => import("./modules/InPatient/DailyNotes"));
const GRNListPage = lazy(() => import("./modules/Inventory_Purchase_Stores/GRN/GRNListPage"));

const StockLedgerReport = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/StockLedgerReport"));
const ItemStockReport = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/ItemStockReport"));

const CreateIndent = lazy(() => import("./modules/Inventory_Purchase_Stores/Indent/CreateIndent"));
const BloodCollectionForm = lazy(() => import("./modules/BloodBankManagement/BloodCollectionForm"));
const NursePatientListPage = lazy(() => import("./modules/InPatient/Inpatent"));
const NursingCareNotes = lazy(() => import("./modules/InPatient/NursingCareNotes"));
const ComponentSeparationForm = lazy(() => import("./modules/BloodBankManagement/ComponentSeparationForm"));
const ActiveAdmissionsList = lazy(() => import("./modules/InPatient/DischargePatients"));
const DischargeSummaryForm = lazy(() => import("./modules/InPatient/DischargeSummaryForm"));
const DischargeClearanceList = lazy(() => import("./modules/InPatient/DischargeClearanceList"));
const IPDDischargeClearanceForm = lazy(() => import("./modules/InPatient/IPDDischargeClearanceForm"));
const IPDDashboard = lazy(() => import("./IPD/IPDDashboard"));
const IPDAdmissionRegistration = lazy(() => import("./IPD/IPDAdmissionRegistration"));
const IPDAdmittedPatients = lazy(() => import("./IPD/IPDAdmittedPatients"));
const IPDPatientProfile = lazy(() => import("./IPD/IPDPatientProfile"));
const IPDNursingRounds = lazy(() => import("./IPD/IPDNursingRounds"));
const IPDDoctorRounds = lazy(() => import("./IPD/IPDDoctorRounds"));
const IPDDischargeSummary = lazy(() => import("./IPD/IPDDischargeSummary"));
const IPDDischargeClearance = lazy(() => import("./IPD/IPDDischargeClearance"));
const IPDBedChart = lazy(() => import("./IPD/IPDBedChart"));
const BloodRequestForm = lazy(() => import("./modules/BloodBankManagement/BloodRequestForm"));
const BloodRequestsManagement = lazy(() => import("./modules/BloodBankManagement/ViewBloodRequests"));
const ActiveMonitorPage = lazy(() => import("./modules/InPatient/MonitorPatients"));
const PatientMonitoringPage = lazy(() => import("./modules/InPatient/MonitoringDashboard"));

const IndentList = lazy(() => import("./modules/Inventory_Purchase_Stores/Indent/IndentList"));
const IndentApproval = lazy(() => import("./modules/Inventory_Purchase_Stores/Indent/IndentApproval"));
const StockIssue = lazy(() => import("./modules/Inventory_Purchase_Stores/Indent/StockIssue"));
const StockVerificationCreate = lazy(() => import("./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationCreate"));

const StockVerificationList = lazy(() => import("./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationList"));
const StockVerificationVarianceReport = lazy(() => import("./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationVarianceReport"));
const StockVerificationComparisonReport = lazy(() => import("./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationComparisonReport"));
const ReorderLevelReport = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/ReorderLevelReport"));
const DepartmentWiseIssueReport = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/DepartmentWiseIssueReport"));
const StockValuationReport = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/StockValuationReport"));
const ExpiryReport = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/ExpiryReport"));
const NonMovingItemsReport = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/NonMovingItemsReport"));
const AnalyticsDashboard = lazy(() => import("./modules/Inventory_Purchase_Stores/Stock/AnalyticsDashboard"));
const PrescriptionFulfillment = lazy(() => import("./Pharmacy/PrescriptrionFulfillment"));
const BloodDashboard = lazy(() => import("./modules/BloodBankManagement/BloodDashboard"));
const PrescriptionFulfillmentPage = lazy(() => import("./Pharmacy/PrescriptionFulfillmentPage"));

const AssetCategoryMaster = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetMaster/AssetCategoryMaster"));
const DrugIssuePage = lazy(() => import("./Pharmacy/DrugIssue"));
const DrugIssueForm = lazy(() => import("./Pharmacy/DrugIssueForm"));

// Enterprise Pharmacy Module Components
const PharmacyDashboard = lazy(() => import("./Pharmacy/PharmacyDashboard"));
const PrescriptionManagement = lazy(() => import("./Pharmacy/PrescriptionManagement"));
const MedicineDispensing = lazy(() => import("./Pharmacy/MedicineDispensing"));
const PharmacyRequestManagement = lazy(() => import("./Pharmacy/PharmacyRequestManagement"));
const PatientMedicineReturns = lazy(() => import("./Pharmacy/PatientMedicineReturns"));
const PharmacyStockVisibility = lazy(() => import("./Pharmacy/PharmacyStockVisibility"));
const PharmacyReports = lazy(() => import("./Pharmacy/PharmacyReports"));

const AssetMasterPage = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetMaster/AssetMasterPage"));
const SampleCollection = lazy(() => import("./modules/Lab/SampleCollection"));
const SampleCollectionFormPage = lazy(() => import("./modules/Lab/SampleCollectionForm"));

const AssetsListPage = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetMaster/AssetsListPage"));
const PendingSamples = lazy(() => import("./modules/Lab/SampleVerify"));
const LabTestResultEntry = lazy(() => import("./modules/Lab/LabTestResultEntry"));
const LabResultEntryPage = lazy(() => import("./modules/Lab/LabResultEntryPage"));

const PMFrequencySetup = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/PMFrequencySetup"));
const InvestigationResultsPage = lazy(() => import("./modules/Lab/InvestigationResultEntry"));
const ServiceCategories = lazy(() => import("./modules/servicesModule/ServiceCategory/ServiceCategories"));
const ServiceManagement = lazy(() => import("./modules/servicesModule/ServiceCategory/ServiceManagement"));
const ServiceChargeManagement = lazy(() => import("./modules/servicesModule/ServiceCategory/ServiceChargeManagement"));
const LabReportGeneration = lazy(() => import("./modules/Lab/LabReportGeneration"));
const EmergencyRegistration = lazy(() => import("./Emergency/EmergencyRegistration"));
const EmergencyPatientPage = lazy(() => import("./Emergency/EmergencyVitalsEntry"));

const PMScheduleSetup = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/PMScheduleSetup"));

const PMEngineerAssignment = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/PMEngineerAssignment"));

const AssignedPMTasks = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenanceExecution/AssignedPMTasks"));

const PMExecution = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenanceExecution/PMExecution"));
const EmergencyPatientVitalsForm = lazy(() => import("./Emergency/EmergencyPatientVitalsForm"));
const ClinicalDecisionsDashboard = lazy(() => import("./Emergency/ClinicalDecisionsDashboard"));

const BreakdownComplaintRegister = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownComplaintRegister"));

const BreakdownAssign = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownAssign"));
const ServicePackageManagement = lazy(() => import("./modules/servicesModule/ServicePackage/ServicePackageManagement"));
const IpdConversionList = lazy(() => import("./Emergency/ipdcoversionList"));
const EmergencyTriageForm = lazy(() => import("./Emergency/EmergencyTriageForm"));
const EmergencyAdmissionView = lazy(() => import("./Emergency/EmergencyAdmissionView"));

const BreakdownAssignedComplaints = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownAssignedComplaints"));

const BreakdownRepairClosure = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownRepairClosure"));

const CalibrationEntry = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/Calibration/CalibrationEntry"));

const CalibrationCertificateUpload = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/Calibration/CalibrationCertificateUpload"));

const CalibrationDueReport = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/Calibration/CalibrationDueReport"));

const AMCContractEntry = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/AMCContractEntry"));
const ActiveAMCContracts = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/ActiveAMCContracts"));
const EditAMCContract = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/EditAMCContract"));
const AMCExpiryReminder = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/AMCExpiryReminder"));
const AMCRenewal = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/AMCRenewal"));
const AssetMovementPage = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/AssetMovementPage"));

const TaxManagement = lazy(() => import("./modules/taxModule/TaxManagement"));
const AssetVerificationPage = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/AssetVerificationPage"));
const AssetMovementHistoryPage = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/AssetMovementHistoryPage"));
const DiscountManagement = lazy(() => import("./modules/discount/DiscountManagement"));
const AssetDisposalRequest = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/AssetDisposalRequest"));
const DisposalRequests = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/DisposalRequests"));
const DisposalApproval = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/DisposalApproval"));
const DisposalHistory = lazy(() => import("./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/DisposalHistory"));
const PatientEncounterList = lazy(() => import("./modules/EMR/PatientEncounterList"));
const PatientEncounterDetails = lazy(() => import("./modules/EMR/PatientEncounterDetails"));
const CountryCurrencyTable = lazy(() => import("./modules/common/CountryCurrency"));
const HospitalInfo = lazy(() => import("./modules/common/Hospitalinfo"));
const ServiceItemMapping = lazy(() => import("./modules/RevisedServiceModule/ServiceItemMapping"));
const TherapyMaster = lazy(() => import("./modules/eventBased/TherapyMaster"));
const ConsultationMaster = lazy(() => import("./modules/eventBased/consultation/ConsultationMaster"));
const ConsultationChargeMaster = lazy(() => import("./modules/eventBased/consultation/ConsultationChargeMaster"));
const RevisedServiceItemMapping = lazy(() => import("./modules/Revised/ServiceItemMaping"));
const ConsultancyMaster = lazy(() => import("./modules/common/ConsultancyMaster"));
const ServiceConsumed = lazy(() => import("./modules/BillingModule/ServiceConsumed"));

const SchemeMaster = lazy(() => import("./modules/Scheme_Management/SchemeMaster"));
const PatientSchemeMapping = lazy(() => import("./modules/Scheme_Management/PatientSchemeMapping"));
const SchemeServiceMapping = lazy(() => import("./modules/Scheme_Management/SchemeServiceMapping"));
const AdvancePayment = lazy(() => import("./modules/BillingModule/AdvancePayment"));
const PaymentsDashboard = lazy(() => import("./modules/BillingModule/Payments"));
const BillingDashboard = lazy(() => import("./modules/BillingModule/Billing"));
const ICDMaster = lazy(() => import("./modules/common/ICDMaster"));
const OPDConsultationPage = lazy(() => import("./modules/OPD/OPDCosultaion"));
const OPDPrescriptionsPage = lazy(() => import("./modules/OPD/OPDPrescriptions"));
const IPDConsultation = lazy(() => import("./modules/InPatient/IPDConsultation"));
const TabMaster = lazy(() => import("./modules/common/TabMaster"));
const ShiftAssignmentPage = lazy(() => import("./modules/HRModule/DoctorShifts/ShiftAssignmentPage.jsx"));
const TabAccessList = lazy(() => import("./modules/common/TabAccess/TabAccessList"));
const CreateTabAccess = lazy(() => import("./modules/common/TabAccess/CreateTabAccess"));
const TabAccessDetail = lazy(() => import("./modules/common/TabAccess/TabAccessDetail"));
const OPDStartExaminationPage = lazy(() => import("./modules/OPD/OPDConsult"));
const DoctorShiftsPage = lazy(() => import("./modules/HRModule/DoctorShifts/DoctorShiftsPage.jsx"));
const OPDIPDConversionPage = lazy(() => import("./modules/InPatient/OPTIPDConversion"));
const BloodComponentPriceMaster = lazy(() => import("./modules/BloodBankManagement/BloodComponentPriceMaster"));
const LabCategoryMaster = lazy(() => import("./modules/Lab/LabCategoryMaster"));
const LonicCodesMaster = lazy(() => import("./modules/Lab/LonicCodesMaster"));
const BloodBillingPage = lazy(() => import("./modules/BloodBankManagement/BloodBillingPage"));
const LabTestManager = lazy(() => import("./modules/Lab/labMAster"));
const QRScanner = lazy(() => import("./modules/qrModule/QRScanner"));
const InsuranceCompanyMaster = lazy(() => import("./modules/Insurance_Management/InsuranceMasters/InsuranceCompanyMaster"));
const InsurancePlanMaster = lazy(() => import("./modules/Insurance_Management/InsuranceMasters/InsurancePlanMaster "));
const InsurancePlanPolicyRules = lazy(() => import("./modules/Insurance_Management/InsuranceMasters/InsurancePlanPolicyRules"));
const InsuranceProcedureLimits = lazy(() => import("./modules/Insurance_Management/InsuranceMasters/InsuranceProcedureLimits"));
const PatientInsuranceMapping = lazy(() => import("./modules/Insurance_Management/PatientInsuranceMapping/PatientInsuranceMapping"));
const AddQualification = lazy(() => import("./pages/AddQualification"));
const CreatePreAuthorization = lazy(() => import("./modules/Insurance_Management/Pre-Authorization/CreatePreAuthorization"));
const LocationsPage = lazy(() => import("./pages/LocationsPage"));
const TasksMaster = lazy(() => import("./pages/TasksMaster"));
const EditPreAuthorization = lazy(() => import("./modules/Insurance_Management/Pre-Authorization/EditPreAuthorization"));
const PreAuthorizationDashboard = lazy(() => import("./modules/Insurance_Management/Pre-Authorization/PreAuthorizationDashboard"));
const PreAuthQueryManagement = lazy(() => import("./modules/Insurance_Management/Pre-Authorization/PreAuthQueryManagement"));
const PreAuthApproval = lazy(() => import("./modules/Insurance_Management/Pre-Authorization/PreAuthApproval"));
const PreAuthEnhancement = lazy(() => import("./modules/Insurance_Management/Pre-Authorization/PreAuthEnhancement"));
const ClaimList = lazy(() => import("./modules/Insurance_Management/ClaimManagement/ClaimList"));
const BilingDashboard = lazy(() => import("./modules/BillingModule/BilingDashbaord"));
const TasksDashboard = lazy(() => import("./pages/TasksDashboard"));
const InsuranceReceivableReport = lazy(() => import("./modules/Insurance_Management/Reports/InsuranceReceivableReport"));
const PendingClaimsReport = lazy(() => import("./modules/Insurance_Management/Reports/PendingClaimsReport"));
const DeductionAnalysisReport = lazy(() => import("./modules/Insurance_Management/Reports/DeductionAnalysisReport"));
const MarList = lazy(() => import("./Pharmacy/MarFilfillment"));
const MARFulfillmentPage = lazy(() => import("./Pharmacy/MARFulfillmentPage"));
const TasksPage = lazy(() => import("./modules/tasks/tasks"));
const MARAdministration = lazy(() => import("./modules/InPatient/Mar"));
const Phase1Collection = lazy(() => import("./modules/cssd/Phase1Collection"));
const Phase2Inspection = lazy(() => import("./modules/cssd/Phase2Inspection"));
const Phase3Sterilization = lazy(() => import("./modules/cssd/Phase3Sterilization"));
const Phase4Validation = lazy(() => import("./modules/cssd/Phase4Validation"));
const Phase5Inventory = lazy(() => import("./modules/cssd/Phase5Inventory"));
const Phase6Issue = lazy(() => import("./modules/cssd/Phase6Issue"));
const Phase7Recall = lazy(() => import("./modules/cssd/Phase7Recall"));
const CSSDDashboard = lazy(() => import("./modules/cssd/Dashboard"));
const MasterData = lazy(() => import("./modules/cssd/MasterData"));
const EMRDocuments = lazy(() => import("./modules/EMR/EmrDocument"));
const DocumentSearch = lazy(() => import("./modules/EMR/DocumentSerach"));
const ProcedureMasters = lazy(() => import("./modules/procedures/ProcedureMasters"));
const ScheduleProcedure = lazy(() => import("./modules/procedures/ScheduleProcedure"));
const Execute = lazy(() => import("./modules/procedures/Execute"));
const OrderProcedure = lazy(() => import("./pages/OrderProcedure"));
const BloodBillingDetails = lazy(() => import("./modules/BloodBankManagement/BloodBillingDetails.jsx"));
const EmpBankDetailsInfo = lazy(() => import("./modules/HRModule/AddEmployees/EmpBankDetailsInfo.jsx").then((m) => ({ default: m.EmpBankDetailsInfo })));
const FeedbackDashboard = lazy(() => import("./modules/feedback/FeedbackDashboard.jsx"));
const FeedbackPage = lazy(() => import("./modules/feedback/FeedbackPage.jsx"));
const ComplianceTracker = lazy(() => import("./modules/wasteManagement/ComplianceTracker.jsx"));

// CMS – Complaint Management System
const CreateComplaint = lazy(() => import("./modules/complaints/CreateComplaint.jsx"));
const MyComplaints = lazy(() => import("./modules/complaints/MyComplaints.jsx"));
const AssignedComplaints = lazy(() => import("./modules/complaints/AssignedComplaints.jsx"));
const ComplaintDetail = lazy(() => import("./modules/complaints/ComplaintDetail.jsx"));

// Print Layout Customization
const LabReportCustomization = lazy(() => import("./modules/Customization/LabReportCustomization.jsx"));
const PrescriptionCustomization = lazy(() => import("./modules/Customization/PrescriptionCustomization.jsx"));
const BillReceiptCustomization = lazy(() => import("./modules/Customization/BillReceiptCustomization.jsx"));
const DischargeSummaryCustomization = lazy(() => import("./modules/Customization/DischargeSummaryCustomization.jsx"));
const AdminComplaints = lazy(() => import("./modules/complaints/AdminComplaints.jsx"));
const ComplaintsDashboard = lazy(() => import("./modules/complaints/ComplaintsDashboard.jsx"));

// HR Module additions
const LeaveCreditPage = lazy(() => import("./modules/HRModule/LeaveManagement/LeaveCreditPage.jsx"));
const AttendancePage = lazy(() => import("./modules/HRModule/Attendance/AttendancePage.jsx"));
const MyAttendancePage = lazy(() => import("./modules/HRModule/Attendance/MyAttendancePage.jsx"));
const PayrollPage = lazy(() => import("./modules/HRModule/Payroll/PayrollPage.jsx"));
const SalaryStructurePage = lazy(() => import("./modules/HRModule/Payroll/SalaryStructurePage.jsx"));
const MyPayslipPage = lazy(() => import("./modules/HRModule/Payroll/MyPayslipPage.jsx"));
const HRReportsPage = lazy(() => import("./modules/HRModule/Reports/HRReportsPage.jsx"));
const LeaveReportPage = lazy(() => import("./modules/HRModule/Reports/LeaveReportPage.jsx"));
const AdminPage = lazy(() => import("./pages/AdminDashboard.jsx"));
const AdminPlans = lazy(() => import("./pages/AdminPlans.jsx"));
const MasterTemplates = lazy(() => import("./pages/MasterTemplates.jsx"));
const AdminUsage = lazy(() => import("./pages/AdminUsage.jsx"));
const SelectPlan = lazy(() => import("./pages/SelectPlan.jsx"));
const MyPlan = lazy(() => import("./pages/MyPlan.jsx"));
const LeaveTypeManagement = lazy(() => import("./modules/HRModule/Leave/LeaveTypeManagement.jsx"));
const LeaveCreditManagement = lazy(() => import("./modules/HRModule/Leave/LeaveCreditManagement.jsx"));
const LeaveApplicationManagement = lazy(() => import("./modules/HRModule/Leave/LeaveApplicationManagement.jsx"));
const VitalsManagementWithPatients = lazy(() => import("./modules/OPD/vitals.jsx"));
const VitalsDetailPage = lazy(() => import("./modules/OPD/OpdMonitoring.jsx"));
const IssuableItemsPriceManagement = lazy(() => import("./modules/Revised/IssuableItemsPriceManagement.jsx"));
const LabLabelManagement = lazy(() => import("./modules/Lab/labLabelGeneration.jsx"));
const LabInterpretationPage = lazy(() => import("./modules/Lab/labInterpretation.jsx"));
const LabInterpretationVerificationPage = lazy(() => import("./modules/Lab/VerifyInterpretation.jsx"));
const LabVerifiedInterpretationsPage = lazy(() => import("./modules/Lab/LabReport.jsx"));
const QuotationsPage = lazy(() => import("./modules/BillingModule/Quotations.jsx"));
const ActiveVisitsPage = lazy(() => import("./modules/OPD/ActiveVisits.jsx"));
const DashboardAccessManager = lazy(() => import("./modules/common/DashboardAccessManager.jsx"));
const AccountingDashboard = lazy(() => import("./modules/FinanceAccounting/AccountingDashboard.jsx"));
const ChartOfAccountsAndLedgers = lazy(() => import("./modules/FinanceAccounting/ChartOfAccountsAndLedgers.jsx"));
const VoucherAndDayBook = lazy(() => import("./modules/FinanceAccounting/VoucherAndDayBook.jsx"));
const BooksAndLedgers = lazy(() => import("./modules/FinanceAccounting/BooksAndLedgers.jsx"));
const PayablesAndReceivables = lazy(() => import("./modules/FinanceAccounting/PayablesAndReceivables.jsx"));
const FinancialReports = lazy(() => import("./modules/FinanceAccounting/FinancialReports.jsx"));

const PayOnline = lazy(() => import("./pages/PayOnline.jsx"));
const PatientLogin = lazy(() => import("./pages/PatientLogin.jsx"));
const PatientPortal = lazy(() => import("./pages/PatientPortal.jsx"));
const PublicClinic = lazy(() => import("./pages/PublicClinic.jsx"));
const PrivacyNotice = lazy(() => import("./pages/PrivacyNotice.jsx"));
const PrivacyAdmin = lazy(() => import("./pages/PrivacyAdmin.jsx"));
const Autopilot = lazy(() => import("./pages/Autopilot.jsx"));
const BranchOverview = lazy(() => import("./pages/BranchOverview.jsx"));
const PracticeAddress = lazy(() => import("./pages/PracticeAddress.jsx"));
const PatientPortalLink = lazy(() => import("./pages/PatientPortalLink.jsx"));
const WaitingRoomDisplay = lazy(() => import("./pages/WaitingRoomDisplay.jsx"));
const WaitingRoomControl = lazy(() => import("./modules/OPD/WaitingRoomControl.jsx"));
const PurchaseAnalytics = lazy(() => import("./pages/PurchaseAnalytics.jsx"));
const AssetDepreciation = lazy(() => import("./pages/AssetDepreciation.jsx"));
const PurchaseSettings = lazy(() => import("./pages/PurchaseSettings.jsx"));
const CustomForms = lazy(() => import("./pages/CustomForms.jsx"));
const DentalCare = lazy(() => import("./pages/DentalCare.jsx"));
const Appraisals = lazy(() => import("./pages/Appraisals.jsx"));
const FhirKeys = lazy(() => import("./pages/FhirKeys.jsx"));
const Hl7Settings = lazy(() => import("./pages/Hl7Settings.jsx"));
const StaffMeals = lazy(() => import("./pages/StaffMeals.jsx"));
const Ambulance = lazy(() => import("./pages/Ambulance.jsx"));
const Canteen = lazy(() => import("./pages/Canteen.jsx"));
const IvfCare = lazy(() => import("./pages/IvfCare.jsx"));
const Optical = lazy(() => import("./pages/Optical.jsx"));
const Ayurveda = lazy(() => import("./pages/Ayurveda.jsx"));
const VideoVisits = lazy(() => import("./pages/VideoVisits.jsx"));
const ReferralTracker = lazy(() => import("./pages/ReferralTracker.jsx"));
const NursingStation = lazy(() => import("./pages/NursingStation.jsx"));
const LabAlerts = lazy(() => import("./pages/LabAlerts.jsx"));
const ChildHealth = lazy(() => import("./pages/ChildHealth.jsx"));
const PregnancyCare = lazy(() => import("./pages/PregnancyCare.jsx"));
const EyeCare = lazy(() => import("./pages/EyeCare.jsx"));
const PsychiatryCare = lazy(() => import("./pages/PsychiatryCare.jsx"));
const DiabetesCare = lazy(() => import("./pages/DiabetesCare.jsx"));
const TdsForm16 = lazy(() => import("./pages/TdsForm16.jsx"));
const GoLive = lazy(() => import("./pages/GoLive.jsx"));
const SafetyRegisters = lazy(() => import("./pages/SafetyRegisters.jsx"));
const Backups = lazy(() => import("./pages/Backups.jsx"));
const Security = lazy(() => import("./pages/Security.jsx"));
const QueueStatus = lazy(() => import("./pages/QueueStatus.jsx"));
const CounterQr = lazy(() => import("./pages/CounterQr.jsx"));
const RadiologyAlerts = lazy(() => import("./pages/RadiologyAlerts.jsx"));
const Radiology = lazy(() => import("./pages/Radiology.jsx"));
const OperationTheatre = lazy(() => import("./pages/OperationTheatre.jsx"));
const SurgeryOrders = lazy(() => import("./pages/SurgeryOrders.jsx"));
const OtRecovery = lazy(() => import("./pages/OtRecovery.jsx"));
const OtResources = lazy(() => import("./pages/OtResources.jsx"));
const OtBilling = lazy(() => import("./pages/OtBilling.jsx"));
const OtDashboard = lazy(() => import("./pages/OtDashboard.jsx"));

// light on the website, the saved choice on the staff screens; the rule itself is in index.html
function PageTheme() {
  const { pathname } = useLocation();
  useLayoutEffect(() => { window.hxTheme(); window.dispatchEvent(new Event("hx-theme")); }, [pathname]);
  return null;
}

function App() {
  return (
    <ChakraProvider theme={theme}>
      <AuthProvider>
        <Router>
          <PageTheme />
          <Suspense fallback={<SpinnerComponent text="Loading..." />}>
          <Routes>
            <Route path="/features" element={<LandingPage page="features" />} />
            <Route path="/pricing" element={<LandingPage page="pricing" />} />
            <Route path="/contact" element={<LandingPage page="contact" />} />
            <Route path="/why" element={<Navigate to="/#faq" replace />} />
            <Route path="/modules" element={<Navigate to="/features" replace />} />
            <Route path="/how-it-works" element={<Navigate to="/#how-it-works" replace />} />
            <Route path="/login" element={<Login />} />
            <Route path="/patient-login" element={<PatientLogin />} />
            <Route path="/pay/:token" element={<PayOnline />} />
            <Route path="/patient-portal" element={<PatientPortal />} />
            <Route path="/clinic/:id" element={<PublicClinic />} />
            <Route path="/privacy" element={<PrivacyNotice />} />
            <Route path="/purchase-analytics" element={<ProtectedRoute><Layout><PurchaseAnalytics /></Layout></ProtectedRoute>} />
            <Route path="/depreciation" element={<ProtectedRoute><Layout><AssetDepreciation /></Layout></ProtectedRoute>} />
            <Route path="/purchase/settings" element={<ProtectedRoute><Layout><PurchaseSettings /></Layout></ProtectedRoute>} />
            <Route path="/custom-forms" element={<ProtectedRoute><Layout><CustomForms /></Layout></ProtectedRoute>} />
            <Route path="/custom-forms/:mode/:id" element={<ProtectedRoute><Layout><CustomForms /></Layout></ProtectedRoute>} />
            <Route path="/custom-forms/:mode/:id/:patientId" element={<ProtectedRoute><Layout><CustomForms /></Layout></ProtectedRoute>} />
            <Route path="/dental" element={<ProtectedRoute><Layout><DentalCare /></Layout></ProtectedRoute>} />
            <Route path="/appraisals" element={<ProtectedRoute><Layout><Appraisals /></Layout></ProtectedRoute>} />
            <Route path="/fhir-keys" element={<ProtectedRoute><Layout><FhirKeys /></Layout></ProtectedRoute>} />
            <Route path="/hl7" element={<ProtectedRoute><Layout><Hl7Settings /></Layout></ProtectedRoute>} />
            <Route path="/staff-meals" element={<ProtectedRoute><Layout><StaffMeals /></Layout></ProtectedRoute>} />
            <Route path="/ambulance" element={<ProtectedRoute><Layout><Ambulance /></Layout></ProtectedRoute>} />
            <Route path="/canteen" element={<ProtectedRoute><Layout><Canteen /></Layout></ProtectedRoute>} />
            <Route path="/ivf" element={<ProtectedRoute><Layout><IvfCare /></Layout></ProtectedRoute>} />
            <Route path="/optical" element={<ProtectedRoute><Layout><Optical /></Layout></ProtectedRoute>} />
            <Route path="/ayurveda" element={<ProtectedRoute><Layout><Ayurveda /></Layout></ProtectedRoute>} />
            <Route path="/video-visits" element={<ProtectedRoute><Layout><VideoVisits /></Layout></ProtectedRoute>} />
            <Route path="/referral-tracker" element={<ProtectedRoute><Layout><ReferralTracker /></Layout></ProtectedRoute>} />
            <Route path="/referral-tracker/:id" element={<ProtectedRoute><Layout><ReferralTracker /></Layout></ProtectedRoute>} />
            <Route path="/nursing" element={<ProtectedRoute><Layout><NursingStation /></Layout></ProtectedRoute>} />
            <Route path="/nursing/:admissionId" element={<ProtectedRoute><Layout><NursingStation /></Layout></ProtectedRoute>} />
            <Route path="/lab-alerts" element={<ProtectedRoute><Layout><LabAlerts /></Layout></ProtectedRoute>} />
            <Route path="/child-health" element={<ProtectedRoute><Layout><ChildHealth /></Layout></ProtectedRoute>} />
            <Route path="/child-health/:patientId" element={<ProtectedRoute><Layout><ChildHealth /></Layout></ProtectedRoute>} />
            <Route path="/pregnancy" element={<ProtectedRoute><Layout><PregnancyCare /></Layout></ProtectedRoute>} />
            <Route path="/pregnancy/:patientId" element={<ProtectedRoute><Layout><PregnancyCare /></Layout></ProtectedRoute>} />
            <Route path="/explain" element={<ProtectedRoute><Layout><Explain3D /></Layout></ProtectedRoute>} />
            <Route path="/eye" element={<ProtectedRoute><Layout><EyeCare /></Layout></ProtectedRoute>} />
            <Route path="/eye/:patientId" element={<ProtectedRoute><Layout><EyeCare /></Layout></ProtectedRoute>} />
            <Route path="/psychiatry" element={<ProtectedRoute><Layout><PsychiatryCare /></Layout></ProtectedRoute>} />
            <Route path="/psychiatry/:patientId" element={<ProtectedRoute><Layout><PsychiatryCare /></Layout></ProtectedRoute>} />
            <Route path="/diabetes" element={<ProtectedRoute><Layout><DiabetesCare /></Layout></ProtectedRoute>} />
            <Route path="/diabetes/:patientId" element={<ProtectedRoute><Layout><DiabetesCare /></Layout></ProtectedRoute>} />
            <Route path="/tds" element={<ProtectedRoute><Layout><TdsForm16 /></Layout></ProtectedRoute>} />
            <Route path="/go-live" element={<ProtectedRoute><Layout><GoLive /></Layout></ProtectedRoute>} />
            <Route path="/safety-registers" element={<ProtectedRoute><Layout><SafetyRegisters /></Layout></ProtectedRoute>} />
            <Route path="/backups" element={<ProtectedRoute><Layout><Backups /></Layout></ProtectedRoute>} />
            <Route path="/security" element={<ProtectedRoute><Layout><Security /></Layout></ProtectedRoute>} />
            <Route path="/privacy-requests" element={<ProtectedRoute><Layout><PrivacyAdmin /></Layout></ProtectedRoute>} />
            <Route path="/autopilot" element={<ProtectedRoute><Layout><Autopilot /></Layout></ProtectedRoute>} />
            {/* the WhatsApp chat is off until a WhatsApp tech partner is in place; pages/WhatsAppInbox.jsx and its server routes are kept for then */}
            <Route path="/whatsapp-inbox" element={<Navigate to="/dashboard" replace />} />
            <Route path="/branch-overview" element={<ProtectedRoute><Layout><BranchOverview /></Layout></ProtectedRoute>} />
            <Route path="/queue" element={<QueueStatus />} />
            <Route path="/waiting-room" element={<WaitingRoomDisplay />} />
            <Route path="/queue/:visitId" element={<QueueStatus />} />
            <Route path="/ot" element={<ProtectedRoute><Layout><OperationTheatre /></Layout></ProtectedRoute>} />
            <Route path="/surgery-orders" element={<ProtectedRoute><Layout><SurgeryOrders /></Layout></ProtectedRoute>} />
            <Route path="/ot-recovery" element={<ProtectedRoute><Layout><OtRecovery /></Layout></ProtectedRoute>} />
            <Route path="/ot-resources" element={<ProtectedRoute><Layout><OtResources /></Layout></ProtectedRoute>} />
            <Route path="/ot-billing" element={<ProtectedRoute><Layout><OtBilling /></Layout></ProtectedRoute>} />
            <Route path="/ot-dashboard" element={<ProtectedRoute><Layout><OtDashboard /></Layout></ProtectedRoute>} />
            <Route path="/radiology-alerts" element={<ProtectedRoute><Layout><RadiologyAlerts /></Layout></ProtectedRoute>} />
            <Route path="/radiology" element={<ProtectedRoute><Layout><Radiology /></Layout></ProtectedRoute>} />
            <Route path="/counter-qr" element={<ProtectedRoute><Layout><CounterQr /></Layout></ProtectedRoute>} />
            <Route path="/practice-address" element={<ProtectedRoute><Layout><PracticeAddress /></Layout></ProtectedRoute>} />
            <Route path="/patient-portal-link" element={<ProtectedRoute><Layout><PatientPortalLink /></Layout></ProtectedRoute>} />
            <Route path="/" element={<LandingPage />} />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <Dashboard />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patients"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <Patients />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-patient"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientFormProvider>
                      <AddPatient />
                    </PatientFormProvider>
                  </Layout>
                </ProtectedRoute>
              }
            >
              <Route index element={<BasicInfo />} />
              <Route path="basic" element={<BasicInfo />} />
              <Route path="contact" element={<ContactInfo />} />
              <Route path="address" element={<AddressInfo />} />
              <Route path="identification" element={<IdentificationInfo />} />
              <Route path="medical" element={<MedicalInfo />} />
            </Route>

            <Route
              path="/referral"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ReferralModule />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-employee"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EmployeeFormProvider>
                      <AddEmployee />
                    </EmployeeFormProvider>
                  </Layout>
                </ProtectedRoute>
              }
            >
              <Route index element={<EmpBasicInfo />} />
              <Route path="basic" element={<EmpBasicInfo />} />
              <Route path="contact" element={<EmpContactInfo />} />
              <Route path="address" element={<EmpAddressInfo />} />
              <Route path="bank-details" element={<EmpBankDetailsInfo />} />
            </Route>

            <Route
              path="/employees"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <Employees />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-designation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddDesignation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-qualification"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddQualification />
                  </Layout>
                </ProtectedRoute>
              }

            />
            <Route
              path="/add-department"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddDepartment />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-role"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddRole />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/add-shift-template"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <AddShiftTemplate />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-specialization"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddSpecialization />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-symptom"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddSymptom />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-doctor-availability"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense fallback={<SpinnerComponent text="Loading..." />}>
                      <AddDoctorAvailability />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/assign-shift"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <AssignShift />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/diagnosis"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <DiagnosisPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/treatment-plan"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <TreatmentPlanPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/medication-administration"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <MedicationAdministrationPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/monitoring-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <ActiveMonitorPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/daily-rounds-notes"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <PatientListPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-checkin"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <PatientCheckInPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/therapy-session"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <TherapySessionPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/consultation-request"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <ConsultationDashboard />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/patient-education"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <PatientEducationPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/admission-order"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <AdmissionOrderPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-intake"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <PatientIntakePage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/discharge-order"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <DischargeOrderPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/assign-room"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <RoomAssignmentPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* <Route
              path="/discharge-summary"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <DischargeSummaryPage />
                    </Suspense>
                  </Layout>
                </ProtectedRoute>
              }
            /> */}

            <Route
              path="/medication-reconciliation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MedicationReconciliationModule />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/holidays"
              element={
                <ProtectedRoute>
                  <Layout>
                    <HolidaysCalendar />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/room-allocation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RoomBedAllocation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/building-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BuildingMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tariff-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TariffMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-transfer"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientTransfer />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/floor-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <FloorMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/insurance-mapping"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InsuranceMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/department-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DepartmentMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/equipment-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EquipmentMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/bed-release"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BedRelease />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/map-department"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DepartmentFloorMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/occupancy-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OccupancyDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/housekeeping-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <HouseKeepingAllocation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/equipment-mapping"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EquipmentMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/equipment-status"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EquipmentStatusTracker />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/view-shift"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ViewShiftPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/master-slots"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MasterSlot />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/book-visit"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BookVisit />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/appointments"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AppointmentsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/check-in"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientCheckIn />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/wards-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <WardMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/rooms-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RoomsMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/bed-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BedsMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/category-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CategoryMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/manufacturer-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ManufacturerMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PurchaseEntry />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/equipmentname-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EquipmentNameMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-equipment"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddEquipment />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/add-equipment-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddEquipmentMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/my-shifts"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Myshifts />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/upcoming-appointments"
              element={
                <ProtectedRoute>
                  <Layout>
                    <UpcomingAppointments />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/leave-application"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LeaveApplication />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/leave-approval"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LeaveApproval />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* HR Module additions */}
            <Route
              path="/leave-credit"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LeaveCreditPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/attendance"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AttendancePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-attendance"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MyAttendancePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/payroll"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PayrollPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/salary-structure"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SalaryStructurePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/my-payslips"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MyPayslipPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/hr-reports"
              element={
                <ProtectedRoute>
                  <Layout>
                    <HRReportsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/leave-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LeaveReportPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/manage-beds"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ManageBeds />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/opd-checkin"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDCheckIn />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-examination"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InpatientCasesheetsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/bed-allocation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BedAllocationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/bed-allocation/transfer"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BedTransferPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/bed-allocation/release"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BedReleasePage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/bed-allocation/new"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BedAllocationNewPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/master-lab-tests"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MasterLabTests />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/examination"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ExaminationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/start-examination/:casesheetId"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StartExaminationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/Add-tests/:visit_id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddTestPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="edit-investigation/:orderId"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EditInvestigationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="add-test-result"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InvestigationListPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="investigation-reports/:casesheetId"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InvestigationReportsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="medication-category"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MedicineCategories />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="add-medicine"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MedicineManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="doctor-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DoctorDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="drug-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DrugMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="diet-type-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DietTypeMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="meal-template-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MealTemplateMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="food-items-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <FoodItemMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/prescriptions"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Prescriptions />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/prescriptions/create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CreatePrescription />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/prescriptions/:id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PrescriptionDetails />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/prescriptions/edit/:id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CreatePrescription />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/diet-prescription"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DietPrescription />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/diet-prescription-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DietPrescriptionsList />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/master/store-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StoreMasterPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/store-incharge"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StoreInchargePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/store-incharge"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StoreInchargePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/vendor-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <VendorMasterPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/category-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CategoryMasterPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/uom-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <UOMMasterPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/item-specs-parameter"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemSpecsParameterPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/item-specs-parameter"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemSpecsParameterPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/item-specs-template"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemSpecsTemplatePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/item-specs-template"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemSpecsTemplatePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/item-specs-template-fields"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemSpecsTemplateFieldsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/item-specs-template-fields"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemSpecsTemplateFieldsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/item-varient"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemVariantPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/item-varient"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemVariantPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/item-variant"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemVariantPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/item-variant"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemVariantPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/inventory/grn"
              element={
                <ProtectedRoute>
                  <Layout>
                    <GoodsReceiptNotePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/grn"
              element={
                <ProtectedRoute>
                  <Layout>
                    <GoodsReceiptNotePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/goods-receipt-note"
              element={
                <ProtectedRoute>
                  <Layout>
                    <GoodsReceiptNotePage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/goods-receipt-note"
              element={
                <ProtectedRoute>
                  <Layout>
                    <GoodsReceiptNotePage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/inventory/stock"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/stock"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/stock"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/stock-management"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

             <Route
              path="/inventory/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InventoryAssetsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory-and-assets/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InventoryAssetsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/assets/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InventoryAssetsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/inventory/assets"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/master/assets"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/assets"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/assets/movement"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetMovementManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/assets/movement"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetMovementManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/assets/movements"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetMovementManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory-and-assets/store-management/asset-movement"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetMovementManagementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/non-asset-transfers"
              element={
                <ProtectedRoute>
                  <Layout>
                    <NonAssetTransferPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/transfers"
              element={
                <ProtectedRoute>
                  <Layout>
                    <NonAssetTransferPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/non-asset-transfers"
              element={
                <ProtectedRoute>
                  <Layout>
                    <NonAssetTransferPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/purchase/requisition-create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PurchaseRequisitionCreate />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/requisition-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PurchaseRequisitionList />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/requisition-edit/:id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PurchaseRequisitionEdit />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/requisition-approval"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PurchaseRequisitionApproval />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/po-create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <POCreate />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/kitchen-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <KitchenDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/po-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PurchaseOrderList />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/po-approval"
              element={
                <ProtectedRoute>
                  <Layout>
                    <POApproval />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/grn-create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <GRNCreatePage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/opd-casesheets"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDpatientCasesheetsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/items-subcategory"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemsSubcategoryMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/items-category"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CategoryManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/items-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemsMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/follow-ups/create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CreateFollowUpPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/documents-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DocumentMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/rates-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RateMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/opd-visits"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDVisitsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/donor-registration"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DonorRegistration />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/donor-screening"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DonorScreening />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/donors"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DonorsAndScreening />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/blood-collection-form"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BloodCollectionForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/blood-separation-form"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ComponentSeparationForm />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/blood-request-form"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BloodRequestForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/blood-requests"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BloodRequestsManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/blood-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BloodDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/blood-component-pricing"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BloodComponentPriceMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/blood-billing"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BloodBillingPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/billing-details"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BloodBillingDetails />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-progress-notes"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddProgressNotesPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/purchase/grn-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <GRNListPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/nursing-care-notes"
              element={
                <ProtectedRoute>
                  <Layout>
                    <NursePatientListPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/item-stock-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ItemStockReport />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/nurse-progress-notes"
              element={
                <ProtectedRoute>
                  <Layout>
                    <NursingCareNotes />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/stock-ledger-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockLedgerReport />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* ── COMPLETE ENTERPRISE IPD MODULE ROUTES ── */}
            <Route
              path="/ipd"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/admission"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDAdmissionRegistration />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/patients"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDAdmittedPatients />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/patient/:admission_id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDPatientProfile />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/beds"
              element={<Navigate to="/ipd/bed-chart" replace />}
            />
            <Route
              path="/ipd/doctor-rounds"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDDoctorRounds />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/doctor-notes"
              element={<Navigate to="/ipd/doctor-rounds" replace />}
            />
            <Route
              path="/ipd/nursing-rounds"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDNursingRounds />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/discharge-summary"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDDischargeSummary />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/clearance"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDDischargeClearance />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/ipd/bed-chart"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDBedChart />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/active-admissions"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ActiveAdmissionsList />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/indent/create-indent"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CreateIndent />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/discharge-summary"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DischargeSummaryForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/discharge-clearance"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DischargeClearanceList />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ipd-discharge-clearance"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDDischargeClearanceForm />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/indent/indent-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IndentList />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/indent/indent-approval"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IndentApproval />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/indent/stock-issue"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockIssue />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-monitoring"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientMonitoringPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/stock-verification/create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockVerificationCreate />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/stock-verification/list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockVerificationList />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/stock-verification/variance-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockVerificationVarianceReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/stock-verification/stock-verification-comparison-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockVerificationComparisonReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/reorder-level"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ReorderLevelReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/department-wise-issue"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DepartmentWiseIssueReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/stock-valuation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <StockValuationReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/expiry-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ExpiryReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/non-moving-items"
              element={
                <ProtectedRoute>
                  <Layout>
                    <NonMovingItemsReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/inventory/reports/analytics-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AnalyticsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/fulfillment"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PrescriptionFulfillment />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/prescription-fulfillment"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PrescriptionFulfillmentPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/master/asset-category"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetCategoryMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/master/asset-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetMasterPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/drug-issues"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DrugIssuePage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/drug-issues/issue"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DrugIssueForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pharmacy-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PharmacyDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pharmacy/prescriptions"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PrescriptionManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pharmacy/dispense"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MedicineDispensing />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pharmacy/requests"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PharmacyRequestManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pharmacy/returns"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientMedicineReturns />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pharmacy/stock"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PharmacyStockVisibility />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pharmacy/reports"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PharmacyReports />
                  </Layout>
                </ProtectedRoute>
              }
            />



            <Route
              path="/biomedical/master/assets-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetsListPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/sample-collection"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SampleCollection />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/sample-collection-form"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SampleCollectionFormPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/pm/frequency-setup"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PMFrequencySetup />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/verify-sample"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PendingSamples />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/add-test-result-entry"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabTestResultEntry />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/lab-result-entry"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabResultEntryPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/investigations/results"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InvestigationResultsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/pm/schedule-setup"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PMScheduleSetup />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/service-category"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ServiceCategories />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/service-item-mapping"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ServiceItemMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/therapy-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TherapyMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/consultation-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ConsultationMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/consultation-charge-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ConsultationChargeMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/pm/engineer-assignment"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PMEngineerAssignment />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/services"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ServiceManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/lab-report-generation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabReportGeneration />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/pm/assigned-tasks"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssignedPMTasks />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/pm/execute/:maintenance_log_id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PMExecution />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/emergency-registration"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EmergencyRegistration />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/emergency-vitals"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EmergencyPatientPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/service-charges"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ServiceChargeManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/service-packages"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ServicePackageManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Taxes */}
            <Route
              path="/tax-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TaxManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Discount */}
            <Route
              path="/discount-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DiscountManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* /biomedical/pm/execute/:maintenance_log_id */}

            <Route
              path="/biomedical/breakdown/register"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BreakdownComplaintRegister />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="emergency/patient/vitals"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EmergencyPatientVitalsForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/breakdown/assign"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BreakdownAssign />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/emergency-care"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ClinicalDecisionsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ipd-conversion"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IpdConversionList />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/emergency-triage/new"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EmergencyTriageForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/emergency-triage/view"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EmergencyTriageForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/emergency-triage/view-admission"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EmergencyAdmissionView />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/breakdown/assigned"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BreakdownAssignedComplaints />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/breakdown/close"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BreakdownRepairClosure />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/calibration/entry"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CalibrationEntry />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/calibration/certificates"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CalibrationCertificateUpload />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/calibration/due-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CalibrationDueReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/amc/contract-entry"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AMCContractEntry />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/amc/active-contracts"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ActiveAMCContracts />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/amc/edit-contract/:id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EditAMCContract />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/amc/renewal-reminder"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AMCExpiryReminder />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/amc/amc-renewal/:oldContractId"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AMCRenewal />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/biomedical/asset-movement-tracking/asset-movement"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetMovementPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/asset-movement-tracking/asset-verification"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetVerificationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/asset-movement-tracking/asset-movement-history"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetMovementHistoryPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/asset-disposal/disposal-request"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssetDisposalRequest />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/asset-disposal/disposal-requests"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DisposalRequests />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/asset-disposal/disposal-approval"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DisposalApproval />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/biomedical/asset-disposal/disposal-history"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DisposalHistory />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-encounter-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientEncounterList />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-encounters/:patientId"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientEncounterDetails />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/country-currency"
              element={
                <ProtectedRoute>
                  <AdminLayout>
                    <CountryCurrencyTable />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/hospital-info"
              element={
                <ProtectedRoute superAdminOnly>
                  <AdminLayout>
                    <HospitalInfo />
                  </AdminLayout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/revised-service-item-mapping"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RevisedServiceItemMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/consultancy-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ConsultancyMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/service-consumed"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ServiceConsumed />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/scheme-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SchemeMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-scheme-mapping"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientSchemeMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/service-scheme-mapping"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SchemeServiceMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/advance-payment"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AdvancePayment />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/payment"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PaymentsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/billing"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BillingDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* specality departments */}

            <Route path="/cardiology-master" element={<Navigate to="/custom-forms" replace />} />

            <Route path="/oncology-master" element={<Navigate to="/custom-forms" replace />} />

            <Route path="/pediatrics-master" element={<Navigate to="/custom-forms" replace />} />

            <Route path="/orthopedics-master" element={<Navigate to="/custom-forms" replace />} />

            <Route path="/neurology-master" element={<Navigate to="/custom-forms" replace />} />

            <Route
              path="/icd-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ICDMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/opd-consultation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDConsultationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/opd-prescriptions"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDPrescriptionsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/prescriptions"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDPrescriptionsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ipd-consultation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IPDConsultation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tab-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TabMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* doctor shifts */}
            <Route
              path="/doctor-shifts"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ShiftAssignmentPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/view-doctor-shifts"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DoctorShiftsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tab-access"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TabAccessList />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tab-access/create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CreateTabAccess />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tab-access/view/:id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TabAccessDetail />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tab-access/edit/:id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TabAccessDetail isEdit={true} />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/OPD-start-examination/:visit_id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDStartExaminationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/order/procedure"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OrderProcedure />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/opd-ipd-conversion"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OPDIPDConversionPage />
                  </Layout>
                </ProtectedRoute>
              }
            />




            <Route
              path="/lab-test-category"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabCategoryMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />



            <Route
              path="/lonic-codes"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LonicCodesMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/lab-data"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabTestManager />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/qr-scan"
              element={
                <ProtectedRoute>
                  <Layout>
                    <QRScanner />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/tasks-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TasksDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/insurance-company-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InsuranceCompanyMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/insurance-plan-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InsurancePlanMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/insurance-policy-rules"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InsurancePlanPolicyRules />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/insurance-procedure-limits"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InsuranceProcedureLimits />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/patient-insurance-mapping"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PatientInsuranceMapping />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/work-locations"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LocationsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/task-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TasksMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/preauth-create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CreatePreAuthorization />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/preauth-edit"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EditPreAuthorization />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/preauth-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PreAuthorizationDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/preauth-queries"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PreAuthQueryManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/preauth-approval"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PreAuthApproval />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/preauth-enhancement"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PreAuthEnhancement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/claims"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ClaimList />
                  </Layout>
                </ProtectedRoute>
              }
            />



            <Route
              path="/billing-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BilingDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/insurance-receivable-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <InsuranceReceivableReport />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pending-claims-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PendingClaimsReport />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/deduction-analysis-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DeductionAnalysisReport />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/mar-list"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MarList />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/mar-fulfillment-page"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MARFulfillmentPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/task-tickets"
              element={
                <ProtectedRoute>
                  <Layout>
                    <TasksPage />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/mar"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MARAdministration />
                  </Layout>
                </ProtectedRoute>
              }
            />


            {/* CSSD Rputes */}
            <Route
              path="/cssd-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CSSDDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cssd-masters"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MasterData />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cssd-collection"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Phase1Collection />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cssd-inspection"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Phase2Inspection />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cssd-sterilization"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Phase3Sterilization />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cssd-validation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Phase4Validation />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cssd-storage"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Phase5Inventory />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/cssd-issue"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Phase6Issue />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/cssd-audit"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Phase7Recall />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Procedures */}

            <Route
              path="/procedure-masters"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ProcedureMasters />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/procedure-schedule"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ScheduleProcedure />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/procedure-results"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Execute />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Procedure End */}

            <Route
              path="/emr-upload"
              element={
                <ProtectedRoute>
                  <Layout>
                    <EMRDocuments />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/emr-search"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DocumentSearch />
                  </Layout>
                </ProtectedRoute>
              }
            />


            {/* ── CMS – Complaint Management System ── */}
            <Route
              path="/complaints/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ComplaintsDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/complaints/create"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CreateComplaint />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/complaints/my"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MyComplaints />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/complaints/assigned"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AssignedComplaints />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/complaints/admin"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AdminComplaints />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/complaints/:id"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ComplaintDetail />
                  </Layout>
                </ProtectedRoute>
              }
            />
            {/* ─────────────────────────────────────── */}


            {/* feedback */}
            <Route
              path="/feedback-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <FeedbackDashboard/>
                  </Layout>
                </ProtectedRoute>
              }
            /> 

             <Route path="/feedback/:token" element={<FeedbackPage />} />

            {/* Waste Management */}
            <Route
              path="/waste-management"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ComplianceTracker/>
                  </Layout>
                </ProtectedRoute>
              }
            /> 

            {/* Dental Management */}
            <Route
              path="/dental-management"
              element={
                <ProtectedRoute>
                  <Navigate to="/dental" replace />
                </ProtectedRoute>
              }
            /> 

             <Route
              path="/opd-vitals"
              element={
                <ProtectedRoute>
                  <Layout>
                    <VitalsManagementWithPatients/>
                  </Layout>
                </ProtectedRoute>
              }
            /> 

             <Route
              path="/opd-monitoring-vitals"
              element={
                <ProtectedRoute>
                  <Layout>
                    <VitalsDetailPage/>
                  </Layout>
                </ProtectedRoute>
              }
            /> 

             <Route
              path="/admin-dashboard"
              element={
                <ProtectedRoute superAdminOnly>
                    <AdminPage/>
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin-usage"
              element={
                <ProtectedRoute superAdminOnly>
                    <AdminUsage />
                </ProtectedRoute>
              }
            />

            <Route
              path="/admin-plans"
              element={
                <ProtectedRoute superAdminOnly>
                    <AdminPlans />
                </ProtectedRoute>
              }
            />

            <Route
              path="/master-templates"
              element={
                <ProtectedRoute superAdminOnly>
                    <MasterTemplates />
                </ProtectedRoute>
              }
            />

            <Route
              path="/select-plan"
              element={
                <ProtectedRoute allowWithoutSubscription>
                  <SelectPlan />
                </ProtectedRoute>
              }
            />

            <Route
              path="/my-plan"
              element={
                <ProtectedRoute>
                  <Layout>
                    <MyPlan />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/leave-type"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LeaveTypeManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/credit-leave"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LeaveCreditManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/leave-apply"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LeaveApplicationManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

             <Route
              path="/issuable-items-price"
              element={
                <ProtectedRoute>
                  <Layout>
                    <IssuableItemsPriceManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/lab-labels"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabLabelManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/lab-interpretation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabInterpretationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

             <Route
              path="/lab-interpretation-verification"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabInterpretationVerificationPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/lab-reports"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabVerifiedInterpretationsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />


             <Route
              path="/quotations"
              element={
                <ProtectedRoute>
                  <Layout>
                    <QuotationsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/waiting-room-control"
              element={
                <ProtectedRoute>
                  <Layout>
                    <WaitingRoomControl />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/active-visits"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ActiveVisitsPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Finance & Accounting Routes */}
            <Route
              path="/finance/dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AccountingDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/finance/chart-of-accounts"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ChartOfAccountsAndLedgers />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/finance/vouchers"
              element={
                <ProtectedRoute>
                  <Layout>
                    <VoucherAndDayBook />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/finance/books"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BooksAndLedgers />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/finance/payables-receivables"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PayablesAndReceivables />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/finance/reports"
              element={
                <ProtectedRoute>
                  <Layout>
                    <FinancialReports />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/dashboard-access"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DashboardAccessManager />
                  </Layout>
                </ProtectedRoute>
              }
            />

            {/* Dedicated Print Customization Routes */}
            <Route
              path="/customization/print-templates"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabReportCustomization />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/customization/lab-report"
              element={
                <ProtectedRoute>
                  <Layout>
                    <LabReportCustomization />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/customization/prescription"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PrescriptionCustomization />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/customization/bill-receipt"
              element={
                <ProtectedRoute>
                  <Layout>
                    <BillReceiptCustomization />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route
              path="/customization/discharge-summary"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DischargeSummaryCustomization />
                  </Layout>
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />

          </Routes>
          </Suspense>
        </Router>
      </AuthProvider>
    </ChakraProvider>
  );
}

export default App;
