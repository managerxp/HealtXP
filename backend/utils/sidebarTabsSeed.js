import pool from "../config/database.js";

export const SIDEBAR_SECTIONS = [
  { section_name: "Dashboard", section_code: "DASHBOARD", display_order: 1 },
  { section_name: "Patients", section_code: "PATIENTS", display_order: 2 },
  { section_name: "Appointments", section_code: "APPOINTMENTS", display_order: 3 },
  { section_name: "HR Module", section_code: "HR", display_order: 4 },
  { section_name: "OPD Management", section_code: "OPD", display_order: 5 },
  { section_name: "IPD Management", section_code: "IPD", display_order: 6 },
  { section_name: "Inventory, Purchase & Stores", section_code: "INVENTORY", display_order: 7 },
  { section_name: "Biomedical Equipment & Asset Management", section_code: "BIOMEDICAL", display_order: 8 },
  { section_name: "Master Data", section_code: "MASTER", display_order: 9 },
  { section_name: "Hospital Room & Patient Flow", section_code: "ROOMS", display_order: 10 },
  { section_name: "Dietary & Kitchen Management", section_code: "KITCHEN", display_order: 11 },
  { section_name: "Blood Bank Management", section_code: "BLOODBANK", display_order: 12 },
  { section_name: "Pharmacy Management", section_code: "PHARMACY", display_order: 13 },
  { section_name: "Lab Management", section_code: "LAB", display_order: 14 },
  { section_name: "Emergency Care", section_code: "EMERGENCY", display_order: 16 },
  { section_name: "EMR", section_code: "EMR", display_order: 17 },
  { section_name: "Items Master", section_code: "ITEMS", display_order: 18 },
  { section_name: "Services", section_code: "SERVICES", display_order: 19 },
  { section_name: "Billing", section_code: "BILLING", display_order: 20 },
  { section_name: "Schemes Management", section_code: "SCHEMES", display_order: 21 },
  { section_name: "Speciality Departments", section_code: "SPECIALITY", display_order: 22 },
  { section_name: "Insurance Management", section_code: "INSURANCE", display_order: 23 },
  { section_name: "Tasks Management", section_code: "TASKS", display_order: 24 },
  { section_name: "CSSD", section_code: "CSSD", display_order: 25 },
  { section_name: "Procedures", section_code: "PROCEDURES", display_order: 26 },
  { section_name: "Waste Management", section_code: "WASTE", display_order: 27 },
  { section_name: "Complaint Management", section_code: "COMPLAINTS", display_order: 28 },
  { section_name: "Feedback", section_code: "FEEDBACK", display_order: 29 },
  { section_name: "Doctor Shifts", section_code: "DOCTOR_SHIFTS", display_order: 30 },
  { section_name: "Finance & Accounting", section_code: "FINANCE", display_order: 31 },
  { section_name: "Surgery & OT", section_code: "SURGERY", display_order: 32 },
];

// Complete sidebar tabs aligned with frontend/src/components/ui/Layout/Sidebar.jsx
export const SIDEBAR_TABS = [
  // Quick
  { name: "Dashboard", code: "1", route: "/dashboard", section_code: "DASHBOARD" },
  { name: "Patients", code: "2", route: "/patients", section_code: "PATIENTS" },
  { name: "Patient Registration", code: "3", route: "/add-patient/basic", section_code: "PATIENTS" },

  // OPD
  { name: "OPD", code: "8", route: "/opd-checkin", section_code: "OPD" },
  { name: "OPD - Check-in", code: "8.1", route: "/opd-checkin", section_code: "OPD" },
  { name: "OPD - Triage & Vitals", code: "8.2", route: "/opd-casesheets", section_code: "OPD" },
  { name: "OPD - Examine", code: "8.3", route: "/opd-consultation", section_code: "OPD" },
  { name: "OPD - Lab Reports", code: "8.4", route: "/lab-reports", section_code: "OPD" },
  { name: "OPD - Prescriptions", code: "8.5", route: "/opd-prescriptions", section_code: "OPD" },
  { name: "OPD - Monitoring", code: "8.6", route: "/monitoring-dashboard", section_code: "OPD" },
  { name: "OPD - Active Visits", code: "8.7", route: "/active-visits", section_code: "OPD" },
  { name: "OPD - Waiting Room TV", code: "8.8", route: "/waiting-room-control", section_code: "OPD" },
  { name: "OPD - Diabetes Care", code: "8.9", route: "/diabetes", section_code: "OPD" },
  { name: "OPD - Psychiatry Care", code: "8.10", route: "/psychiatry", section_code: "OPD" },
  { name: "OPD - Eye Care", code: "8.11", route: "/eye", section_code: "OPD" },
  { name: "OPD - Pregnancy Care", code: "8.12", route: "/pregnancy", section_code: "OPD" },
  { name: "OPD - Child Health", code: "8.13", route: "/child-health", section_code: "OPD" },
  { name: "OPD - Nursing Station", code: "8.14", route: "/nursing", section_code: "OPD" },
  { name: "OPD - Referral Tracker", code: "8.15", route: "/referral-tracker", section_code: "OPD" },
  { name: "OPD - Custom Forms", code: "8.16", route: "/custom-forms", section_code: "OPD" },
  { name: "OPD - Video Visits", code: "8.17", route: "/video-visits", section_code: "OPD" },
  { name: "OPD - Optical Shop", code: "8.18", route: "/optical", section_code: "OPD" },
  { name: "OPD - Ayurveda Pharmacy", code: "8.19", route: "/ayurveda", section_code: "OPD" },
  { name: "OPD - IVF and Fertility", code: "8.20", route: "/ivf", section_code: "OPD" },
  { name: "OPD - Staff Meals", code: "8.21", route: "/staff-meals", section_code: "OPD" },
  { name: "OPD - Ambulance", code: "8.26", route: "/ambulance", section_code: "OPD" },
  { name: "OPD - Canteen", code: "8.27", route: "/canteen", section_code: "OPD" },
  { name: "OPD - Appraisals", code: "8.22", route: "/appraisals", section_code: "OPD" },
  { name: "OPD - Dental", code: "8.23", route: "/dental", section_code: "OPD" },
  { name: "OPD - Connect other systems", code: "8.24", route: "/fhir-keys", section_code: "OPD" },
  { name: "OPD - HL7 messages", code: "8.25", route: "/hl7", section_code: "OPD" },

  // CSSD (sterile supply)
  { name: "CSSD", code: "25", route: "/cssd-dashboard", section_code: "CSSD" },
  { name: "CSSD - Dashboard", code: "25.1", route: "/cssd-dashboard", section_code: "CSSD" },
  { name: "CSSD - Collection", code: "25.2", route: "/cssd-collection", section_code: "CSSD" },
  { name: "CSSD - Inspection & Packing", code: "25.3", route: "/cssd-inspection", section_code: "CSSD" },
  { name: "CSSD - Sterilization", code: "25.4", route: "/cssd-sterilization", section_code: "CSSD" },
  { name: "CSSD - Validation", code: "25.5", route: "/cssd-validation", section_code: "CSSD" },
  { name: "CSSD - Sterile Stock", code: "25.6", route: "/cssd-storage", section_code: "CSSD" },
  { name: "CSSD - Issue to Wards", code: "25.7", route: "/cssd-issue", section_code: "CSSD" },
  { name: "CSSD - Recalls & Audit", code: "25.8", route: "/cssd-audit", section_code: "CSSD" },
  { name: "CSSD - Instruments & Sterilizers", code: "25.9", route: "/cssd-masters", section_code: "CSSD" },

  // Surgery & OT
  { name: "Surgery & OT", code: "41", route: "/ot-dashboard", section_code: "SURGERY" },
  { name: "Surgery - OT Dashboard", code: "41.1", route: "/ot-dashboard", section_code: "SURGERY" },
  { name: "Surgery - Orders", code: "41.2", route: "/surgery-orders", section_code: "SURGERY" },
  { name: "Surgery - Theatre Diary", code: "41.3", route: "/ot", section_code: "SURGERY" },
  { name: "Surgery - Recovery", code: "41.4", route: "/ot-recovery", section_code: "SURGERY" },
  { name: "Surgery - OT Rates & Equipment", code: "41.5", route: "/ot-resources", section_code: "SURGERY" },
  { name: "Surgery - OT Billing", code: "41.6", route: "/ot-billing", section_code: "SURGERY" },

  // IPD
  { name: "IPD", code: "9", route: "/ipd/dashboard", section_code: "IPD" },
  { name: "IPD - Operation Theatre", code: "9.9", route: "/ot", section_code: "IPD" },
  { name: "IPD - Dashboard", code: "9.1", route: "/ipd/dashboard", section_code: "IPD" },
  { name: "IPD - Admit Patient", code: "9.2", route: "/ipd/admission", section_code: "IPD" },
  { name: "IPD - Admitted Patients", code: "9.3", route: "/ipd/patients", section_code: "IPD" },
  { name: "IPD - Bed Chart", code: "9.4", route: "/ipd/bed-chart", section_code: "IPD" },
  { name: "IPD - Doctor Daily Rounds", code: "9.5", route: "/ipd/doctor-rounds", section_code: "IPD" },
  { name: "IPD - Daily Nursing Rounds", code: "9.6", route: "/ipd/nursing-rounds", section_code: "IPD" },
  { name: "IPD - Discharge Summary", code: "9.7", route: "/ipd/discharge-summary", section_code: "IPD" },
  { name: "IPD - Discharge Clearance", code: "9.8", route: "/ipd/clearance", section_code: "IPD" },

  // Lab
  { name: "Lab", code: "18", route: "/master-lab-tests", section_code: "LAB" },
  { name: "Lab - Lab Tests", code: "18.1", route: "/master-lab-tests", section_code: "LAB" },
  { name: "Lab - Sample Collection", code: "18.2", route: "/sample-collection", section_code: "LAB" },
  { name: "Lab - Verify Sample", code: "18.3", route: "/verify-sample", section_code: "LAB" },
  { name: "Lab - Result Entry", code: "18.4", route: "/add-test-result-entry", section_code: "LAB" },
  { name: "Lab - Interpretation", code: "18.5", route: "/lab-interpretation", section_code: "LAB" },
  { name: "Lab - Reports", code: "18.6", route: "/lab-reports", section_code: "LAB" },
  { name: "Lab - Verify Interpretation", code: "18.7", route: "/lab-interpretation-verification", section_code: "LAB" },
  { name: "Lab - Test Category", code: "18.8", route: "/lab-test-category", section_code: "LAB" },
  { name: "Lab - LOINC Codes", code: "18.9", route: "/lonic-codes", section_code: "LAB" },
  { name: "Lab - Labels", code: "18.10", route: "/lab-labels", section_code: "LAB" },
  { name: "Lab - Radiology", code: "18.11", route: "/radiology", section_code: "LAB" },
  { name: "Lab - Radiology Alerts", code: "18.13", route: "/radiology-alerts", section_code: "LAB" },
  { name: "Lab - Alerts", code: "18.12", route: "/lab-alerts", section_code: "LAB" },

  // Billing
  { name: "Billing", code: "23", route: "/billing-dashboard", section_code: "BILLING" },
  { name: "Billing - Payments", code: "23.2", route: "/payment", section_code: "BILLING" },
  { name: "Billing - Bill", code: "23.3", route: "/billing", section_code: "BILLING" },
  { name: "Billing - Quotations", code: "23.4", route: "/quotations", section_code: "BILLING" },
  { name: "Billing - Dashboard", code: "23.5", route: "/billing-dashboard", section_code: "BILLING" },

  // Services
  { name: "Services", code: "22", route: "/tax-master", section_code: "SERVICES" },
  { name: "Services - Tax", code: "22.1", route: "/tax-master", section_code: "SERVICES" },
  { name: "Services - Service-Item Map", code: "22.2", route: "/revised-service-item-mapping", section_code: "SERVICES" },
  { name: "Services - Discount", code: "22.3", route: "/discount-master", section_code: "SERVICES" },
  { name: "Services - Issuable Price", code: "22.4", route: "/issuable-items-price", section_code: "SERVICES" },

  // Finance & Accounting
  { name: "Finance & Accounting", code: "50", route: "/finance/dashboard", section_code: "FINANCE" },
  { name: "Finance - Accounting Gateway", code: "50.1", route: "/finance/dashboard", section_code: "FINANCE" },
  { name: "Finance - Masters & Opening Bal", code: "50.2", route: "/finance/chart-of-accounts", section_code: "FINANCE" },
  { name: "Finance - Vouchers & Day Book", code: "50.3", route: "/finance/vouchers", section_code: "FINANCE" },
  { name: "Finance - Ledgers, Cash & Bank", code: "50.4", route: "/finance/books", section_code: "FINANCE" },
  { name: "Finance - Payables & Receivables", code: "50.5", route: "/finance/payables-receivables", section_code: "FINANCE" },
  { name: "Finance - Financial Reports", code: "50.6", route: "/finance/reports", section_code: "FINANCE" },

  // Hospital Facility
  { name: "Hospital", code: "14", route: "/manage-beds", section_code: "ROOMS" },
  { name: "Hospital - Buildings", code: "14.1.1", route: "/building-master", section_code: "ROOMS" },
  { name: "Hospital - Floors", code: "14.1.2", route: "/floor-master", section_code: "ROOMS" },
  { name: "Hospital - Wards", code: "14.1.3", route: "/wards-master", section_code: "ROOMS" },
  { name: "Hospital - Rooms", code: "14.1.4", route: "/rooms-master", section_code: "ROOMS" },
  { name: "Hospital - Beds", code: "14.1.5", route: "/bed-master", section_code: "ROOMS" },
  { name: "Hospital - Manage Beds", code: "14.1.6", route: "/manage-beds", section_code: "ROOMS" },

  // Master Data
  { name: "Master Data", code: "12", route: "/dashboard-access", section_code: "MASTER" },
  { name: "Master - Designations", code: "12.1", route: "/add-designation", section_code: "MASTER" },
  { name: "Master - Departments", code: "12.2", route: "/add-department", section_code: "MASTER" },
  { name: "Master - Roles", code: "12.3", route: "/add-role", section_code: "MASTER" },
  { name: "Master - Specializations", code: "12.4", route: "/add-specialization", section_code: "MASTER" },
  { name: "Master - Symptoms", code: "12.5", route: "/add-symptom", section_code: "MASTER" },
  { name: "Master - Slots", code: "12.7", route: "/master-slots", section_code: "MASTER" },
  { name: "Master - Med Categories", code: "12.8", route: "/medication-category", section_code: "MASTER" },
  { name: "Master - Consultations", code: "12.11", route: "/consultancy-master", section_code: "MASTER" },
  { name: "Master - ICD", code: "12.12", route: "/icd-master", section_code: "MASTER" },
  { name: "Master - Tab Master", code: "12.13", route: "/tab-master", section_code: "MASTER" },
  { name: "Master - Tab Access", code: "12.14", route: "/tab-access", section_code: "MASTER" },
  { name: "Master - Insurance", code: "12.15", route: "/insurance-master", section_code: "MASTER" },
  { name: "Master - Blood Pricing", code: "12.16", route: "/blood-component-pricing", section_code: "MASTER" },
  { name: "Master - Qualifications", code: "12.17", route: "/add-qualification", section_code: "MASTER" },
  { name: "Master - Work Locations", code: "12.18", route: "/work-locations", section_code: "MASTER" },
  { name: "Master - Tasks", code: "12.19", route: "/task-master", section_code: "MASTER" },
  { name: "Master - Dashboard Access", code: "12.20", route: "/dashboard-access", section_code: "MASTER" },

  // Print Customization
  { name: "Print Customization", code: "38", route: "/customization/lab-report", section_code: "MASTER" },
  { name: "Print - Lab Report Layout", code: "38.1", route: "/customization/lab-report", section_code: "MASTER" },
  { name: "Print - Prescription Layout", code: "38.2", route: "/customization/prescription", section_code: "MASTER" },
  { name: "Print - Bill & Receipt Layout", code: "38.3", route: "/customization/bill-receipt", section_code: "MASTER" },

  // Inventory Master
  { name: "Inventory Master", code: "21", route: "/items-master", section_code: "ITEMS" },
  { name: "Inventory Master - Categories", code: "21.1", route: "/items-category", section_code: "ITEMS" },
  { name: "Inventory Master - Sub Categories", code: "21.2", route: "/items-subcategory", section_code: "ITEMS" },
  { name: "Inventory Master - Items", code: "21.3", route: "/items-master", section_code: "ITEMS" },
  { name: "Inventory Master - Item Variants", code: "21.3.1", route: "/master/item-varient", section_code: "ITEMS" },
  { name: "Inventory Master - UOM Master", code: "21.4", route: "/master/uom-master", section_code: "ITEMS" },
  { name: "Inventory Master - Item Specs Parameter", code: "21.5", route: "/master/item-specs-parameter", section_code: "ITEMS" },
  { name: "Inventory Master - Item Specs Template", code: "21.6", route: "/master/item-specs-template", section_code: "ITEMS" },
  { name: "Inventory Master - Template Fields", code: "21.7", route: "/master/item-specs-template-fields", section_code: "ITEMS" },
  { name: "Inventory Master - Rates", code: "21.8", route: "/rates-master", section_code: "ITEMS" },

  // Inventory
  { name: "Inventory", code: "10", route: "/inventory/dashboard", section_code: "INVENTORY" },
  { name: "Inventory - Dashboard", code: "10.1.0", route: "/inventory/dashboard", section_code: "INVENTORY" },
  { name: "Inventory - Stores", code: "10.1.1", route: "/master/store-master", section_code: "INVENTORY" },
  { name: "Inventory - Store In-Charge", code: "10.1.2", route: "/master/store-incharge", section_code: "INVENTORY" },
  { name: "Inventory - Vendors", code: "10.1.3", route: "/master/vendor-master", section_code: "INVENTORY" },
  { name: "Inventory - Goods Receipt (GRN)", code: "10.1.4", route: "/inventory/grn", section_code: "INVENTORY" },
  { name: "Inventory - Stock & Inventory", code: "10.1.5", route: "/inventory/stock", section_code: "INVENTORY" },
  { name: "Inventory - Assets", code: "10.1.6", route: "/inventory/assets", section_code: "INVENTORY" },
  { name: "Inventory - Asset Movement", code: "10.1.7", route: "/inventory/assets/movement", section_code: "INVENTORY" },
  { name: "Inventory - Purchase Requisitions", code: "10.1.9", route: "/purchase/requisition-list", section_code: "INVENTORY" },
  { name: "Inventory - Requisition Approval", code: "10.1.10", route: "/purchase/requisition-approval", section_code: "INVENTORY" },
  { name: "Inventory - Purchase Orders", code: "10.1.11", route: "/purchase/po-list", section_code: "INVENTORY" },
  { name: "Inventory - Order Approval", code: "10.1.12", route: "/purchase/po-approval", section_code: "INVENTORY" },
  { name: "Inventory - Purchase Settings", code: "10.1.13", route: "/purchase/settings", section_code: "INVENTORY" },
  { name: "Inventory - Asset Depreciation", code: "10.1.14", route: "/depreciation", section_code: "INVENTORY" },
  { name: "Inventory - Purchase Analytics", code: "10.1.15", route: "/purchase-analytics", section_code: "INVENTORY" },
  { name: "Inventory - Store Transfers", code: "10.1.8", route: "/inventory/non-asset-transfers", section_code: "INVENTORY" },

  // Pharmacy
  { name: "Pharmacy", code: "40", route: "/pharmacy-dashboard", section_code: "PHARMACY" },
  { name: "Pharmacy - Dashboard", code: "40.1", route: "/pharmacy-dashboard", section_code: "PHARMACY" },
  { name: "Pharmacy - Prescriptions", code: "40.2", route: "/pharmacy/prescriptions", section_code: "PHARMACY" },
  { name: "Pharmacy - Dispense", code: "40.3", route: "/pharmacy/dispense", section_code: "PHARMACY" },
  { name: "Pharmacy - Ward Indents", code: "40.4", route: "/pharmacy/requests", section_code: "PHARMACY" },
  { name: "Pharmacy - Returns", code: "40.5", route: "/pharmacy/returns", section_code: "PHARMACY" },
  { name: "Pharmacy - Stock & Expiry", code: "40.6", route: "/pharmacy/stock", section_code: "PHARMACY" },
  { name: "Pharmacy - Reports", code: "40.7", route: "/pharmacy/reports", section_code: "PHARMACY" },

  // HR
  { name: "HR", code: "4", route: "/employees", section_code: "HR" },
  { name: "HR - Employees", code: "4.1", route: "/employees", section_code: "HR" },
  { name: "HR - Employee Registration", code: "4.2", route: "/add-employee/basic", section_code: "HR" },
  { name: "HR - Shift Template", code: "4.3.1", route: "/add-shift-template", section_code: "HR" },
  { name: "HR - Assign Shift", code: "4.3.2", route: "/assign-shift", section_code: "HR" },
  { name: "HR - View Shifts", code: "4.3.3", route: "/view-shift", section_code: "HR" },
  { name: "HR - My Shifts", code: "4.3.4", route: "/my-shifts", section_code: "HR" },
  { name: "HR - Leave Approval", code: "4.5.1", route: "/leave-approval", section_code: "HR" },
  { name: "HR - Leave Credit", code: "4.5.2", route: "/leave-credit", section_code: "HR" },
  { name: "HR - Leave Apply", code: "4.5.3", route: "/leave-application", section_code: "HR" },
  { name: "HR - Leave Report", code: "4.5.4", route: "/leave-report", section_code: "HR" },
  { name: "HR - Holidays", code: "4.6", route: "/holidays", section_code: "HR" },
  { name: "HR - Attendance", code: "4.7.1", route: "/attendance", section_code: "HR" },
  { name: "HR - My Attendance", code: "4.7.2", route: "/my-attendance", section_code: "HR" },
  { name: "HR - Salary Structure", code: "4.8.1", route: "/salary-structure", section_code: "HR" },
  { name: "HR - Payroll", code: "4.8.2", route: "/payroll", section_code: "HR" },
  { name: "HR - Payslips", code: "4.8.3", route: "/my-payslips", section_code: "HR" },
  { name: "HR - Reports", code: "4.9", route: "/hr-reports", section_code: "HR" },
  { name: "HR - Leave Types", code: "4.10.1", route: "/leave-type", section_code: "HR" },
  { name: "HR - Credit Leave", code: "4.10.2", route: "/credit-leave", section_code: "HR" },
  { name: "HR - Apply Leave", code: "4.10.3", route: "/leave-apply", section_code: "HR" },

  // Doctor Shifts
  { name: "Doctor Shifts", code: "37", route: "/doctor-shifts", section_code: "DOCTOR_SHIFTS" },
  { name: "Doctor Shifts - Shifts", code: "37.1", route: "/doctor-shifts", section_code: "DOCTOR_SHIFTS" },
  { name: "Doctor Shifts - View", code: "37.2", route: "/view-doctor-shifts", section_code: "DOCTOR_SHIFTS" },
  { name: "Doctor Shifts - Appointments", code: "37.3", route: "/upcoming-appointments", section_code: "DOCTOR_SHIFTS" },
];

export const ensureSidebarSectionsSeeded = async (db = pool) => {
  for (const sec of SIDEBAR_SECTIONS) {
    await db.query(
      `INSERT INTO sidebar_sections (section_name, section_code, display_order)
       VALUES ($1, $2, $3)
       ON CONFLICT (section_code) DO NOTHING`,
      [sec.section_name, sec.section_code, sec.display_order]
    );
  }
};

/**
 * Checks if tab_master is empty.
 * - If empty (count === 0), inserts all sidebar tabs automatically.
 * - If non-empty (count > 0), skips without altering existing rows.
 */
export const seedTabsIfEmpty = async (db = pool, preferredHospitalId = null) => {
  await ensureSidebarSectionsSeeded(db);

  const countRes = await db.query(`SELECT COUNT(*)::int AS cnt FROM tab_master`);
  const existingCount = countRes.rows[0]?.cnt || 0;
  if (existingCount > 0) {
    return { skipped: true, count: existingCount, inserted: 0 };
  }

  let hospId = preferredHospitalId ? parseInt(preferredHospitalId, 10) : null;
  if (!hospId || isNaN(hospId)) {
    const hospRes = await db.query(
      `SELECT hospital_id FROM hospital_info ORDER BY hospital_id ASC LIMIT 1`
    );
    hospId = hospRes.rows[0]?.hospital_id || null;
  }

  if (!hospId) {
    // Wait until at least one hospital exists before seeding FK-constrained tab_master
    return { skipped: true, count: 0, inserted: 0, reason: "no_hospital" };
  }

  const secRes = await db.query(`SELECT section_id, section_code FROM sidebar_sections`);
  const sectionMap = {};
  secRes.rows.forEach((row) => {
    sectionMap[row.section_code] = row.section_id;
  });

  // Drop legacy unique(tab_name) constraint if present so multiple modules can have "Dashboard"
  await db.query(`ALTER TABLE tab_master DROP CONSTRAINT IF EXISTS tab_master_tab_name_key;`);

  let inserted = 0;
  for (const tab of SIDEBAR_TABS) {
    const sectionId = sectionMap[tab.section_code] || 1;
    const res = await db.query(
      `INSERT INTO tab_master (hospital_id, section_id, tab_name, tab_code, tab_routes, is_active)
       VALUES ($1, $2, $3, $4, $5, TRUE)
       ON CONFLICT (tab_code) DO NOTHING
       RETURNING tab_id`,
      [hospId, sectionId, tab.name, tab.code, tab.route]
    );
    if (res.rows.length > 0) inserted++;
  }

  return { skipped: false, count: inserted, inserted, hospital_id: hospId };
};
