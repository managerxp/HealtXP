import { lazy, Suspense } from "react";
import {
  BrowserRouter as Router,
  Routes,
  Route,
  Navigate,
} from "react-router-dom";
import { ChakraProvider, Tr } from "@chakra-ui/react";
import { AuthProvider } from "./context/AuthContext";
import theme from "./theme/theme";

import Login from "./pages/Login";
const Dashboard = lazy(() => import("./pages/Dashboard"));
import Layout from "./components/ui/Layout/Layout";
import AdminLayout from "./components/ui/Layout/AdminLayout";
import ProtectedRoute from "./components/ui/Auth/ProtectedRoute";
//import AddEmployee from "./pages/AddEmployees/AddEmployee";
import AddEmployee from "./modules/HRModule/AddEmployees/AddEmployee";
const Patients = lazy(() => import("./pages/Patients"));
//const Employees = lazy(() => import("./pages/Employees"));
const Employees = lazy(() => import("./modules/HRModule/AddEmployees/Employees"));
import SpinnerComponent from "./components/ui/Spinner/Spinner";
import AddDesignation from "./pages/AddDesignation";
import AddDepartment from "./pages/AddDepartment";
import AddRole from "./pages/AddRole";
import AddShiftTemplate from "./modules/HRModule/Shifts/AddShiftTemplate.jsx";
import AddDoctorAvailability from "./pages/AddDoctorAvailability";
import AssignShift from "./modules/HRModule/Shifts/AssignShift.jsx";
import AddSpecialization from "./pages/AddSpecialzation";
import AddSymptom from "./pages/AddSymptom";

import DiagnosisPage from "./modules/care/DiagnosisPage";
import TreatmentPlanPage from "./Employee/TreatmentPlan";
import MedicationAdministrationPage from "./modules/care/MedicationAdministrationPage";
import ProceduresSurgeryPage from "./Employee/ProceduresSurgeryPage";
import MonitoringDashboard from "./modules/InPatient/MonitoringDashboard";
import DailyRoundsFullPage from "./modules/care/DailyRoundsFullPage";
import TherapySessionPage from "./modules/care/TherapySessionPage";
import ConsultationDashboard from "./modules/care/ConsultationDashboard";
import PatientEducationPage from "./modules/care/PatientEducationPage";

import PatientCheckInPage from "./Employee/InPatientCheckInPage";
import AdmissionOrderPage from "./modules/Admissions/AdmissionOrderPage";
import PatientIntakePage from "./modules/Admissions/PatientIntakePage";
import RoomAssignmentPage from "./modules/Admissions/RoomAssignmentPage";
import ReferralModule from "./pages/Referral";
import MedicationReconciliationModule from "./modules/dischargeplanning/MedicationReconciliation";

import DischargeOrderPage from "./modules/dischargeplanning/DischargeOrderPage";
import DischargeSummaryPage from "./modules/dischargeplanning/DischargeSummaryPage";

import TariffMaster from "./modules/Tariff&Billing/TariffMaster";

import HolidaysCalendar from "./components/ui/holidays";

import RoomBedAllocation from "./modules/RoomBedAllocation/RoomBedAllocation";
import PatientTransfer from "./modules/RoomBedAllocation/PatientTransfer";
import BedRelease from "./modules/RoomBedAllocation/BedRelease";
import OccupancyDashboard from "./Employee/OccupancyDashboard";
import HouseKeepingAllocation from "./modules/HouseKeepingAndMaintenance/HousekeepingAllocation";

import BuildingMaster from "./modules/buildingandfloorsetup/BuildingMaster";
import FloorMaster from "./modules/buildingandfloorsetup/FloorMaster";
import DepartmentMaster from "./modules/departmentsetup/DepartmentMaster";
import DepartmentFloorMapping from "./modules/departmentsetup/DepartmentFloorMapping";

import InsuranceMapping from "./modules/Tariff&Billing/InsuranceMapping";
import EquipmentMaster from "./modules/Equipment&Facility/EquipmentMaster";
import EquipmentMapping from "./modules/Equipment&Facility/EquipmentMapping";
import EquipmentStatusTracker from "./modules/Equipment&Facility/EquipmentStatusTracker";
import ViewShiftPage from "./modules/HRModule/Shifts/ViewShiftPage.jsx";
import MasterSlot from "./pages/SlotsMaster";
import AppointmentsPage from "./pages/Appointments";
import PatientCheckIn from "./Employee/MainCkeckIn";
import WardMaster from "./modules/wardSetup/WardMaster";

import CategoryMaster from "./modules/Equipment&Facility/CategoryMaster";
import ManufacturerMaster from "./modules/Equipment&Facility/ManufacturerMaster";
import PurchaseEntry from "./modules/Equipment&Facility/PurchaseEntry";
import AddEquipmentMaster from "./modules/Equipment&Facility/AddEquipmentMaster";

import RoomsMaster from "./modules/buildingandfloorsetup/RoomMaster";
import BedsMaster from "./modules/buildingandfloorsetup/BedsMaster";
import Myshifts from "./pages/myshifts";
import UpcomingAppointments from "./Employee/upcomingAppointments";
import LeaveApplication from "./modules/HRModule/LeaveManagement/LeaveApplication.jsx";
import LeaveApproval from "./modules/HRModule/LeaveManagement/leaveApproval.jsx";
import ManageBeds from "./modules/buildingandfloorsetup/ManageBeds";
import OPDCheckIn from "./modules/opdCheckin/OPDCheckin";
import InpatientCasesheetsPage from "./Employee/caseSheetInpatent";
import BedAllocationPage from "./Employee/BedAllocation";
import BedTransferPage from "./components/BedTransferPage";
import BedReleasePage from "./components/BedReleasePage";
import BedAllocationNewPage from "./components/BedAllocationNewPage";

import AddEquipment from "./modules/Equipment&Facility/AddEquipment";
import EquipmentNameMaster from "./modules/Equipment&Facility/EquipmentNameMaster";

import MasterLabTests from "./pages/MasterLabTests";
import ExaminationPage from "./Employee/ExaminationPage";
import StartExaminationPage from "./components/examination/startExamnination";
import AddTestPage from "./components/examination/AddTest";
import EditInvestigationPage from "./components/examination/EditInvestigationPage";
import InvestigationListPage from "./modules/Lab/InvestigationAddResultPage";
import InvestigationReportsPage from "./components/examination/InvestigationReportsPage";
import DoctorDashboard from "./components/dashboards/DoctorDashboard";
import MedicineCategories from "./pages/MedicineCategory";
import MedicineManagement from "./Employee/AddMedicine";
import { PatientFormProvider } from "./context/PatientFormContext";
import AddPatient from "./pages/AddPatients/AddPatient";
import BasicInfo from "./pages/AddPatients/BasicInfo";
import ContactInfo from "./pages/AddPatients/ContactInfo";
import AddressInfo from "./pages/AddPatients/AddressInfo";
import IdentificationInfo from "./pages/AddPatients/IdentificationInfo";
import MedicalInfo from "./pages/AddPatients/MedicalInfo";
import { EmployeeFormProvider } from "./context/EmployeeFormContext";
import { EmpBasicInfo } from "./modules/HRModule/AddEmployees/EmpBasicInfo";
import { EmpContactInfo } from "./modules/HRModule/AddEmployees/EmpContactInfo";
import { EmpAddressInfo } from "./modules/HRModule/AddEmployees/EmpAddressInfo";

import DrugMaster from "./modules/itemsMaster/DrugMaster";
import DietTypeMaster from "./modules/DietaryAndKitchen/DietTypeMaster";
import FoodItemMaster from "./modules/DietaryAndKitchen/FoodItemMaster";
import MealTemplateMaster from "./modules/DietaryAndKitchen/MealTemplateMaster";
import Prescriptions from "./components/examination/Prescriptions";
import PrescriptionDetails from "./components/examination/PrescriptionDetails";
import CreatePrescription from "./components/examination/CreatePrescription";
import DietPrescription from "./modules/DietaryAndKitchen/DietPrescription";
import DietPrescriptionsList from "./modules/DietaryAndKitchen/DietPrescriptionsList";

import StoreMasterPage from "./modules/AssetsAndInventory/StoreManagement/StoreMaster.jsx";
import StoreInchargePage from "./modules/AssetsAndInventory/StoreManagement/StoreIncharge.jsx";
import VendorMasterPage from "./modules/AssetsAndInventory/MasterData/VendorMasterPage";
import CategoryMasterPage from "./modules/Inventory_Purchase_Stores/Master/CategoryMasterPage";
import UOMMasterPage from "./modules/AssetsAndInventory/MasterData/UOMMasterPage";
import ItemSpecsParameterPage from "./modules/AssetsAndInventory/MasterData/itemSpecsParameter";
import ItemSpecsTemplatePage from "./modules/AssetsAndInventory/MasterData/itemSpecsTemplate";
import ItemSpecsTemplateFieldsPage from "./modules/AssetsAndInventory/MasterData/itemSpecsTemplateFeilds";
import ItemVariantPage from "./modules/AssetsAndInventory/MasterData/itemVarient";
import GoodsReceiptNotePage from "./modules/AssetsAndInventory/StoreManagement/GRN.jsx";
import StockManagementPage from "./modules/AssetsAndInventory/StoreManagement/StockManagement.jsx";
import AssetManagementPage from "./modules/AssetsAndInventory/StoreManagement/AssetManagement.jsx";
import AssetMovementManagementPage from "./modules/AssetsAndInventory/StoreManagement/AssetMovement.jsx";
import NonAssetTransferPage from "./modules/AssetsAndInventory/StoreManagement/NonAssetTransfer.jsx";
import InventoryAssetsDashboard from "./modules/AssetsAndInventory/InventoryAssetsDashboard.jsx";
import PurchaseRequisitionCreate from "./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionCreate";
import PurchaseRequisitionList from "./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionList";
import PurchaseRequisitionEdit from "./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionEdit";
import PurchaseRequisitionApproval from "./modules/Inventory_Purchase_Stores/PurchaseRequisition/PurchaseRequisitionApproval";
import POCreate from "./modules/Inventory_Purchase_Stores/PurchaseOrder/POCreate";
import PurchaseOrderList from "./modules/Inventory_Purchase_Stores/PurchaseOrder/PurchaseOrderList";
import POApproval from "./modules/Inventory_Purchase_Stores/PurchaseOrder/POApproval";
import GRNCreatePage from "./modules/Inventory_Purchase_Stores/GRN/GRNCreatePage";

import KitchenDashboard from "./modules/DietaryAndKitchen/KitchenDashboard";
import OPDpatientCasesheetsPage from "./modules/OPD/Opdvitals";
import ItemsSubcategoryMaster from "./modules/AssetsAndInventory/MasterData/ItemsSubcategoryMaster";
import CategoryManagement from "./modules/AssetsAndInventory/MasterData/itemsCategory.jsx";
import ItemsMaster from "./modules/AssetsAndInventory/MasterData/itemsMaster.jsx";
import CreateFollowUpPage from "./components/examination/FollowUpPage";
import DocumentMaster from "./modules/itemsMaster/DocumentsMaster";
import RateMaster from "./modules/itemsMaster/RateMaster";
import OPDVisitsDashboard from "./modules/OPD/OPDvisist";
import DonorRegistration from "./modules/BloodBankManagement/DonorRegistration";
import DonorScreening from "./modules/BloodBankManagement/DonorScreening";
import DonorsAndScreening from "./modules/BloodBankManagement/DonorsAndScreening";
import PatientListPage from "./modules/InPatient/ActiveInPatients";
import AddProgressNotesPage from "./modules/InPatient/DailyNotes";
import GRNListPage from "./modules/Inventory_Purchase_Stores/GRN/GRNListPage";

import StockLedgerReport from "./modules/Inventory_Purchase_Stores/Stock/StockLedgerReport";
import ItemStockReport from "./modules/Inventory_Purchase_Stores/Stock/ItemStockReport";

import CreateIndent from "./modules/Inventory_Purchase_Stores/Indent/CreateIndent";
import BloodCollectionForm from "./modules/BloodBankManagement/BloodCollectionForm";
import NursePatientListPage from "./modules/InPatient/Inpatent";
import NursingCareNotes from "./modules/InPatient/NursingCareNotes";
import ComponentSeparationForm from "./modules/BloodBankManagement/ComponentSeparationForm";
import ActiveAdmissionsList from "./modules/InPatient/DischargePatients";
import DischargeSummaryForm from "./modules/InPatient/DischargeSummaryForm";
import DischargeClearanceList from "./modules/InPatient/DischargeClearanceList";
import IPDDischargeClearanceForm from "./modules/InPatient/IPDDischargeClearanceForm";
import IPDDashboard from "./IPD/IPDDashboard";
import IPDAdmissionRegistration from "./IPD/IPDAdmissionRegistration";
import IPDAdmittedPatients from "./IPD/IPDAdmittedPatients";
import IPDPatientProfile from "./IPD/IPDPatientProfile";
import IPDBedManagement from "./IPD/IPDBedManagement";
import IPDNursingRounds from "./IPD/IPDNursingRounds";
import IPDDoctorRounds from "./IPD/IPDDoctorRounds";
import IPDDischargeSummary from "./IPD/IPDDischargeSummary";
import IPDDischargeClearance from "./IPD/IPDDischargeClearance";
import IPDBedChart from "./IPD/IPDBedChart";
import BloodRequestForm from "./modules/BloodBankManagement/BloodRequestForm";
import BloodRequestsManagement from "./modules/BloodBankManagement/ViewBloodRequests";
import ActiveMonitorPage from "./modules/InPatient/MonitorPatients";
import PatientMonitoringPage from "./modules/InPatient/MonitoringDashboard";

import IndentList from "./modules/Inventory_Purchase_Stores/Indent/IndentList";
import IndentApproval from "./modules/Inventory_Purchase_Stores/Indent/IndentApproval";
import StockIssue from "./modules/Inventory_Purchase_Stores/Indent/StockIssue";
import StockVerificationCreate from "./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationCreate";

import StockVerificationList from "./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationList";
import StockVerificationVarianceReport from "./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationVarianceReport";
import StockVerificationComparisonReport from "./modules/Inventory_Purchase_Stores/StockVerification/StockVerificationComparisonReport";
import ReorderLevelReport from "./modules/Inventory_Purchase_Stores/Stock/ReorderLevelReport";
import DepartmentWiseIssueReport from "./modules/Inventory_Purchase_Stores/Stock/DepartmentWiseIssueReport";
import StockValuationReport from "./modules/Inventory_Purchase_Stores/Stock/StockValuationReport";
import ExpiryReport from "./modules/Inventory_Purchase_Stores/Stock/ExpiryReport";
import NonMovingItemsReport from "./modules/Inventory_Purchase_Stores/Stock/NonMovingItemsReport";
import AnalyticsDashboard from "./modules/Inventory_Purchase_Stores/Stock/AnalyticsDashboard";
import PrescriptionFulfillment from "./Pharmacy/PrescriptrionFulfillment";
import BloodDashboard from "./modules/BloodBankManagement/BloodDashboard";
import PrescriptionFulfillmentPage from "./Pharmacy/PrescriptionFulfillmentPage";

import AssetCategoryMaster from "./modules/BiomedicalEquipment_AssetManagement/AssetMaster/AssetCategoryMaster";
import DrugIssuePage from "./Pharmacy/DrugIssue";
import DrugIssueForm from "./Pharmacy/DrugIssueForm";
import MedicineDashboard from "./Pharmacy/DrugDashbaord";

// Enterprise Pharmacy Module Components
import PharmacyDashboard from "./Pharmacy/PharmacyDashboard";
import PrescriptionManagement from "./Pharmacy/PrescriptionManagement";
import MedicineDispensing from "./Pharmacy/MedicineDispensing";
import PharmacyRequestManagement from "./Pharmacy/PharmacyRequestManagement";
import PatientMedicineReturns from "./Pharmacy/PatientMedicineReturns";
import PharmacyStockVisibility from "./Pharmacy/PharmacyStockVisibility";
import PharmacyReports from "./Pharmacy/PharmacyReports";

import AssetMasterPage from "./modules/BiomedicalEquipment_AssetManagement/AssetMaster/AssetMasterPage";
import SampleCollection from "./modules/Lab/SampleCollection";
import SampleCollectionFormPage from "./modules/Lab/SampleCollectionForm";

import AssetsListPage from "./modules/BiomedicalEquipment_AssetManagement/AssetMaster/AssetsListPage";
import PendingSamples from "./modules/Lab/SampleVerify";
import LabTestResultEntry from "./modules/Lab/LabTestResultEntry";
import LabResultEntryPage from "./modules/Lab/LabResultEntryPage";

import PMFrequencySetup from "./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/PMFrequencySetup";
import InvestigationResultsPage from "./modules/Lab/RadiologyResultEntry";
import ServiceCategories from "./modules/servicesModule/ServiceCategory/ServiceCategories";
import ServiceManagement from "./modules/servicesModule/ServiceCategory/ServiceManagement";
import ServiceChargeManagement from "./modules/servicesModule/ServiceCategory/ServiceChargeManagement";
import LabReportGeneration from "./modules/Lab/LabReportGeneration";
import RadioReportGenerationPage from "./modules/Lab/RadiologyReport";
import EmergencyRegistration from "./Emergency/EmergencyRegistration";
import EmergencyPatientPage from "./Emergency/EmergencyVitalsEntry";

import PMScheduleSetup from "./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/PMScheduleSetup";

import PMEngineerAssignment from "./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenance/PMEngineerAssignment";

import AssignedPMTasks from "./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenanceExecution/AssignedPMTasks";

import PMExecution from "./modules/BiomedicalEquipment_AssetManagement/PreventiveMaintenanceExecution/PMExecution";
import EmergencyPatientVitalsForm from "./Emergency/EmergencyPatientVitalsForm";
import ClinicalDecisionsDashboard from "./Emergency/ClinicalDecisionsDashboard";

import BreakdownComplaintRegister from "./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownComplaintRegister";

import BreakdownAssign from "./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownAssign";
import ServicePackageManagement from "./modules/servicesModule/ServicePackage/ServicePackageManagement";
import IpdConversionList from "./Emergency/ipdcoversionList";
import EmergencyTriageForm from "./Emergency/EmergencyTriageForm";
import EmergencyAdmissionView from "./Emergency/EmergencyAdmissionView";

import BreakdownAssignedComplaints from "./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownAssignedComplaints";

import BreakdownRepairClosure from "./modules/BiomedicalEquipment_AssetManagement/BreakdownMaintenance/BreakdownRepairClosure";

import CalibrationEntry from "./modules/BiomedicalEquipment_AssetManagement/Calibration/CalibrationEntry";

import CalibrationCertificateUpload from "./modules/BiomedicalEquipment_AssetManagement/Calibration/CalibrationCertificateUpload";

import CalibrationDueReport from "./modules/BiomedicalEquipment_AssetManagement/Calibration/CalibrationDueReport";

import AMCContractEntry from "./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/AMCContractEntry";
import ActiveAMCContracts from "./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/ActiveAMCContracts";
import EditAMCContract from "./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/EditAMCContract";
import AMCExpiryReminder from "./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/AMCExpiryReminder";
import AMCRenewal from "./modules/BiomedicalEquipment_AssetManagement/AMC_CMC_Management/AMCRenewal";
import AssetMovementPage from "./modules/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/AssetMovementPage";

import TaxManagement from "./modules/taxModule/TaxManagement";
import AssetVerificationPage from "./modules/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/AssetVerificationPage";
import AssetMovementHistoryPage from "./modules/BiomedicalEquipment_AssetManagement/AssetMovementandTracking/AssetMovementHistoryPage";
import DiscountManagement from "./modules/discount/DiscountManagement";
import AssetDisposalRequest from "./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/AssetDisposalRequest";
import DisposalRequests from "./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/DisposalRequests";
import DisposalApproval from "./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/DisposalApproval";
import DisposalHistory from "./modules/BiomedicalEquipment_AssetManagement/AssetDisposal/DisposalHistory";
import PatientEncounterList from "./modules/EMR/PatientEncounterList";
import PatientEncounterDetails from "./modules/EMR/PatientEncounterDetails";
import CountryCurrencyTable from "./modules/common/CountryCurrency";
import HospitalInfo from "./modules/common/Hospitalinfo";
import ServiceItemMapping from "./modules/RevisedServiceModule/ServiceItemMapping";
import TherapyMaster from "./modules/eventBased/TherapyMaster";
import ProcedureMaster from "./modules/eventBased/ProcedureMaster";
import ConsultationMaster from "./modules/eventBased/consultation/ConsultationMaster";
import ConsultationChargeMaster from "./modules/eventBased/consultation/ConsultationChargeMaster";
import RevisedServiceItemMapping from "./modules/Revised/ServiceItemMaping";
import ConsultancyMaster from "./modules/common/ConsultancyMaster";
import ServiceConsumed from "./modules/BillingModule/ServiceConsumed";

import SchemeMaster from "./modules/Scheme_Management/SchemeMaster";
import PatientSchemeMapping from "./modules/Scheme_Management/PatientSchemeMapping";
import SchemeServiceMapping from "./modules/Scheme_Management/SchemeServiceMapping";
import AdvancePayment from "./modules/BillingModule/AdvancePayment";
import PaymentsDashboard from "./modules/BillingModule/Payments";
import BillingDashboard from "./modules/BillingModule/Billing";
import CardiologyForm from "./pages/specialtyDepartments/CardiologyForm";
import OncologyForm from "./pages/specialtyDepartments/OncologyForm";
import PediatricForm from "./pages/specialtyDepartments/PediatricForm";
import OrthopedicsForm from "./pages/specialtyDepartments/OrthopedicsForm";
import NeurologyForm from "./pages/specialtyDepartments/NeurologyForm";
import ICDMaster from "./modules/common/ICDMaster";
import OPDConsultationPage from "./modules/OPD/OPDCosultaion";
import OPDPrescriptionsPage from "./modules/OPD/OPDPrescriptions";
import IPDConsultation from "./modules/InPatient/IPDConsultation";
import TabMaster from "./modules/common/TabMaster";
import ShiftAssignmentPage from "./modules/HRModule/DoctorShifts/ShiftAssignmentPage.jsx";
import TabAccess from "./modules/common/TabAccess";
import TabAccessList from "./modules/common/TabAccess/TabAccessList";
import CreateTabAccess from "./modules/common/TabAccess/CreateTabAccess";
import TabAccessDetail from "./modules/common/TabAccess/TabAccessDetail";
import OPDStartExaminationPage from "./modules/OPD/OPDConsult";
import DoctorShiftsPage from "./modules/HRModule/DoctorShifts/DoctorShiftsPage.jsx";
import OPDIPDConversionPage from "./modules/InPatient/OPTIPDConversion";
import BloodComponentPriceMaster from "./modules/BloodBankManagement/BloodComponentPriceMaster";
import LabCategoryMaster from "./modules/Lab/LabCategoryMaster";
import LonicCodesMaster from "./modules/Lab/LonicCodesMaster";
import BloodBillingPage from "./modules/BloodBankManagement/BloodBillingPage";
import LabTestManager from "./modules/Lab/labMAster";
import QRScanner from "./modules/qrModule/QRScanner";
import InsuranceCompanyMaster from "./modules/Insurance_Management/InsuranceMasters/InsuranceCompanyMaster";
import InsurancePlanMaster from "./modules/Insurance_Management/InsuranceMasters/InsurancePlanMaster ";
import InsurancePlanPolicyRules from "./modules/Insurance_Management/InsuranceMasters/InsurancePlanPolicyRules";
import InsuranceProcedureLimits from "./modules/Insurance_Management/InsuranceMasters/InsuranceProcedureLimits";
import PatientInsuranceMapping from "./modules/Insurance_Management/PatientInsuranceMapping/PatientInsuranceMapping";
import AddQualification from "./pages/AddQualification";
import CreatePreAuthorization from "./modules/Insurance_Management/Pre-Authorization/CreatePreAuthorization";
import LocationsPage from "./pages/LocationsPage";
import TasksMaster from "./pages/TasksMaster";
import EditPreAuthorization from "./modules/Insurance_Management/Pre-Authorization/EditPreAuthorization";
import PreAuthorizationDashboard from "./modules/Insurance_Management/Pre-Authorization/PreAuthorizationDashboard";
import PreAuthQueryManagement from "./modules/Insurance_Management/Pre-Authorization/PreAuthQueryManagement";
import PreAuthApproval from "./modules/Insurance_Management/Pre-Authorization/PreAuthApproval";
import PreAuthEnhancement from "./modules/Insurance_Management/Pre-Authorization/PreAuthEnhancement";
import ClaimList from "./modules/Insurance_Management/ClaimManagement/ClaimList";
import BilingDashboard from "./modules/BillingModule/BilingDashbaord";
import TasksDashboard from "./pages/TasksDashboard";
import InsuranceReceivableReport from "./modules/Insurance_Management/Reports/InsuranceReceivableReport";
import PendingClaimsReport from "./modules/Insurance_Management/Reports/PendingClaimsReport";
import DeductionAnalysisReport from "./modules/Insurance_Management/Reports/DeductionAnalysisReport";
import MarList from "./Pharmacy/MarFilfillment";
import MARFulfillmentPage from "./Pharmacy/MARFulfillmentPage";
import TasksPage from "./modules/tasks/tasks";
import MARAdministration from "./modules/InPatient/Mar";
import Phase1Collection from "./modules/cssd/Phase1Collection";
import Phase2Inspection from "./modules/cssd/Phase2Inspection";
import Phase3Sterilization from "./modules/cssd/Phase3Sterilization";
import Phase4Validation from "./modules/cssd/Phase4Validation";
import Phase5Inventory from "./modules/cssd/Phase5Inventory";
import Phase6Issue from "./modules/cssd/Phase6Issue";
import Phase7Recall from "./modules/cssd/Phase7Recall";
import CSSDDashboard from "./modules/cssd/Dashboard";
import MasterData from "./modules/cssd/MasterData";
import OCRApp from "./modules/EMR/FileUpload";
import EMRDocuments from "./modules/EMR/EmrDocument";
import DocumentSearch from "./modules/EMR/DocumentSerach";
import RadiologyManagement from "./modules/Radiology/radiologyMaster";
import AddradiologyOrders from "./modules/Radiology/radiologyOrders";
import RadiologyOrdersPage from "./modules/Radiology/OrderedRadiology";
import VerifyRadiologyFiles from "./modules/Radiology/VerifyRadiologyFiles";
import RadiologyInterpretation from "./modules/Radiology/RadiologyInterpretation";
import VerifyInterpretation from "./modules/Radiology/VerifyInterpretation";
import DicomViewer from "./modules/Radiology/DicommView.jsx";
import RadiologyDashboard from "./modules/Radiology/RadioDashboard.jsx";
import ProcedureMasters from "./modules/procedures/ProcedureMasters";
import ScheduleProcedure from "./modules/procedures/ScheduleProcedure";
import Execute from "./modules/procedures/Execute";
import OrderProcedure from "./pages/OrderProcedure";
import BloodBillingDetails from "./modules/BloodBankManagement/BloodBillingDetails.jsx";
import { EmpBankDetailsInfo } from "./modules/HRModule/AddEmployees/EmpBankDetailsInfo.jsx";
import SurgeryCategoryManagement from "./modules/SurgeryModule/surgeryCateroryMaster.jsx";
import SurgeryMaster from "./modules/SurgeryModule/surgeryMaster.jsx";
import AddSurgeryOrders from "./modules/SurgeryModule/surgeryOrder.jsx";
import ScheduledSurgeryOrders from "./modules/SurgeryModule/FitnessCleranace.jsx";
import SurgeryClearance from "./modules/SurgeryModule/surgeryClearance.jsx";
import SurgeryScheduleForm from "./modules/SurgeryModule/surgeryPlans.jsx";
import PreSurgeryVitals from "./modules/SurgeryModule/preSurgeryVitals.jsx";
import SurgeryExecution from "./modules/SurgeryModule/SurgeryExecution.jsx";
import SurgeryDashboard from "./modules/SurgeryModule/surgeryDashboard.jsx";
import OperationDataDashboard from "./modules/SurgeryModule/OperationDataDashboard.jsx";
import OtEquipmentManager from "./modules/SurgeryModule/OtEquipmentManager.jsx";
import OtSchedulingCalendar from "./modules/SurgeryModule/OtSchedulingCalendar.jsx";
import OtPreopManagement from "./modules/SurgeryModule/OtPreopManagement.jsx";
import OtIntraopManagement from "./modules/SurgeryModule/OtIntraopManagement.jsx";
import OtPostopRecovery from "./modules/SurgeryModule/OtPostopRecovery.jsx";
import OtBillingReconciliation from "./modules/SurgeryModule/OtBillingReconciliation.jsx";
import OtDashboardReports from "./modules/SurgeryModule/OtDashboardReports.jsx";
import FeedbackDashboard from "./modules/feedback/FeedbackDashboard.jsx";
import FeedbackPage from "./modules/feedback/FeedbackPage.jsx";
import ComplianceTracker from "./modules/wasteManagement/ComplianceTracker.jsx";
import DentalConsultationForm from "./modules/dentalManagement/DentalConsultation.jsx";

// CMS – Complaint Management System
import CreateComplaint     from "./modules/complaints/CreateComplaint.jsx";
import MyComplaints        from "./modules/complaints/MyComplaints.jsx";
import AssignedComplaints  from "./modules/complaints/AssignedComplaints.jsx";
import ComplaintDetail     from "./modules/complaints/ComplaintDetail.jsx";

// Print Layout Customization
import DocumentTemplateStudio from "./modules/Customization/DocumentTemplateStudio.jsx";
import LabReportCustomization from "./modules/Customization/LabReportCustomization.jsx";
import PrescriptionCustomization from "./modules/Customization/PrescriptionCustomization.jsx";
import BillReceiptCustomization from "./modules/Customization/BillReceiptCustomization.jsx";
import DischargeSummaryCustomization from "./modules/Customization/DischargeSummaryCustomization.jsx";
import AdminComplaints     from "./modules/complaints/AdminComplaints.jsx";
import ComplaintsDashboard from "./modules/complaints/ComplaintsDashboard.jsx";

// HR Module additions
import LeaveCreditPage    from "./modules/HRModule/LeaveManagement/LeaveCreditPage.jsx";
import AttendancePage     from "./modules/HRModule/Attendance/AttendancePage.jsx";
import MyAttendancePage   from "./modules/HRModule/Attendance/MyAttendancePage.jsx";
import PayrollPage        from "./modules/HRModule/Payroll/PayrollPage.jsx";
import SalaryStructurePage from "./modules/HRModule/Payroll/SalaryStructurePage.jsx";
import MyPayslipPage      from "./modules/HRModule/Payroll/MyPayslipPage.jsx";
import HRReportsPage      from "./modules/HRModule/Reports/HRReportsPage.jsx";
import LeaveReportPage    from "./modules/HRModule/Reports/LeaveReportPage.jsx";
import AdminPage from "./pages/AdminDashboard.jsx";
import LeaveTypeManagement from "./modules/HRModule/Leave/LeaveTypeManagement.jsx";
import LeaveCreditManagement from "./modules/HRModule/Leave/LeaveCreditManagement.jsx";
import LeaveApplicationManagement from "./modules/HRModule/Leave/LeaveApplicationManagement.jsx";
import VitalsManagementWithPatients from "./modules/OPD/vitals.jsx";
import VitalsDetailPage from "./modules/OPD/OpdMonitoring.jsx";
import IssuableItemsPriceManagement from "./modules/Revised/IssuableItemsPriceManagement.jsx";
import LabLabelManagement from "./modules/Lab/labLabelGeneration.jsx";
import LabInterpretationPage from "./modules/Lab/labInterpretation.jsx";
import LabInterpretationVerificationPage from "./modules/Lab/VerifyInterpretation.jsx";
import LabVerifiedInterpretationsPage from "./modules/Lab/LabReport.jsx";
import QuotationsPage from "./modules/BillingModule/Quotations.jsx";
import ActiveVisitsPage from "./modules/OPD/ActiveVisits.jsx";
import DashboardAccessManager from "./modules/common/DashboardAccessManager.jsx";
import AccountingDashboard from "./modules/FinanceAccounting/AccountingDashboard.jsx";
import ChartOfAccountsAndLedgers from "./modules/FinanceAccounting/ChartOfAccountsAndLedgers.jsx";
import VoucherAndDayBook from "./modules/FinanceAccounting/VoucherAndDayBook.jsx";
import BooksAndLedgers from "./modules/FinanceAccounting/BooksAndLedgers.jsx";
import PayablesAndReceivables from "./modules/FinanceAccounting/PayablesAndReceivables.jsx";
import FinancialReports from "./modules/FinanceAccounting/FinancialReports.jsx";

function App() {
  return (
    <ChakraProvider theme={theme}>
      <AuthProvider>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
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
              path="/procedures-surgery"
              element={
                <ProtectedRoute>
                  <Layout>
                    <Suspense
                      fallback={<SpinnerComponent text={"Loading..."} />}
                    >
                      <ProceduresSurgeryPage />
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
              path="/radio-report-generation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RadioReportGenerationPage />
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
                <ProtectedRoute>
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

            <Route
              path="/cardiology-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <CardiologyForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/oncology-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OncologyForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pediatrics-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PediatricForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/orthopedics-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OrthopedicsForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/neurology-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <NeurologyForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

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

            <Route
              path="/radiology-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RadiologyManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/Add-radiology/:casesheetId"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddradiologyOrders />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/radiology-ordered"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RadiologyOrdersPage />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/radiology-files-verify"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RadiologyInterpretation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/radiology-interpretation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RadiologyInterpretation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/radiology-verify-interpretation"
              element={
                <ProtectedRoute>
                  <Layout>
                    <VerifyInterpretation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/dicomm-view"
              element={
                <ProtectedRoute>
                  <Layout>
                    <DicomViewer />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/radiology-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <RadiologyDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />


            <Route
              path="/surgery-category"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SurgeryCategoryManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/surgery-master"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SurgeryMaster />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/Add-surgery/:casesheetId"
              element={
                <ProtectedRoute>
                  <Layout>
                    <AddSurgeryOrders />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/scheduled-surgery-orders"
              element={
                <ProtectedRoute>
                  <Layout>
                    <ScheduledSurgeryOrders />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/surgery-clearance"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SurgeryClearance />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/surgery-plans"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SurgeryScheduleForm />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/pre-surgery-vitals"
              element={
                <ProtectedRoute>
                  <Layout>
                    <PreSurgeryVitals />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/surgery-execution"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SurgeryExecution />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/surgery-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <SurgeryDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/operation-data-dashboard"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OperationDataDashboard />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ot-equipment"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OtEquipmentManager />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ot-scheduling"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OtSchedulingCalendar />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ot-preop"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OtPreopManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ot-intraop"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OtIntraopManagement />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ot-postop"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OtPostopRecovery />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ot-billing"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OtBillingReconciliation />
                  </Layout>
                </ProtectedRoute>
              }
            />

            <Route
              path="/ot-dashboard-reports"
              element={
                <ProtectedRoute>
                  <Layout>
                    <OtDashboardReports />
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

            <Route
              path="/surgery-dashbaord"
              element={<Navigate to="/surgery-dashboard" replace />}
            />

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
                  <Layout>
                    <DentalConsultationForm/>
                  </Layout>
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
                <ProtectedRoute>
                    <AdminPage/>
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

          </Routes>
        </Router>
      </AuthProvider>
    </ChakraProvider>
  );
}

export default App;
