import React, { useEffect, useState } from "react";
import axios from "axios";
import { api } from "../../../utils/api";
import { useAuth } from "../../../context/AuthContext";
import WorkspaceShell from "./WorkspaceShell";
import { MenuPaths } from "../../QuickAccess";
import { clinicModules, specialityModules, useMode } from "../../../utils/appMode";

const BaseUrl = import.meta.env.VITE_API_URL;

import { groupMenu } from "../../../utils/groupMenu";
export default function HospitalWorkspace({ children }) {
  const { user, employeeId, isAuthenticated } = useAuth();
  const [accessibleTabCodes, setAccessibleTabCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode] = useMode();
  const [hidden, setHidden] = useState([]);
  useEffect(() => { api.get("/plans/my-features").then((r) => setHidden(r.data.hiddenPages || [])).catch(() => {}); }, []);
  const roleTokens = String(user?.role || "")
    .toLowerCase()
    .split(",")
    .map((r) => r.trim())
    .filter(Boolean);
  const isSuperAdmin = roleTokens.includes("super admin");
  const isAdmin =
    !isSuperAdmin && (user?.is_admin === true || roleTokens.includes("admin"));
  /* ── Fetch tab access ───────────────────────────────────────────── */
  useEffect(() => {
    const run = async () => {
      try {
        if (isAdmin) {
          setAccessibleTabCodes(["all"]);
          setLoading(false);
          return;
        }
        if (!isAuthenticated || !employeeId) {
          setAccessibleTabCodes([]);
          setLoading(false);
          return;
        }
        const res = await axios.get(
          `${BaseUrl}/tab-access/employee/${employeeId}`
        );
        setAccessibleTabCodes(
          res.data.success
            ? res.data.data
                .filter((a) => a.is_active)
                .map((a) => a.tab_code)
            : []
        );
      } catch {
        setAccessibleTabCodes([]);
      } finally {
        setLoading(false);
      }
    };
    if (user) run();
    else setLoading(false);
  }, [isAdmin, isAuthenticated, employeeId, user]);

  /* ── Menu data ──────────────────────────────────────────────────── */
  const menuItems = [
    {
      tab_code: "1",
      path: "/dashboard",
      label: "Dashboard",
      section: "quick",
    },
    { tab_code: "2", path: "/patients", label: "Patients", section: "quick" },
    { tab_code: "3", path: "/add-patient/basic", label: "Patient Registration", section: "quick" },
    {
      tab_code: "8",
      label: "OPD",
      section: "care",
      children: [
        { tab_code: "8.1", path: "/opd-checkin", label: "Check-in" },
        { tab_code: "8.1", path: "/book-visit", label: "Book a visit" }, // whoever may check in may book
        { tab_code: "8.7", path: "/active-visits", label: "Active Visits" },
        {
          tab_code: "8.6",
          path: "/monitoring-dashboard",
          label: "Monitoring",
        },
        { tab_code: "8.2", path: "/opd-casesheets", label: "Triage & Vitals" },
        { tab_code: "8.3", path: "/opd-consultation", label: "Examine" },
        { tab_code: "8.3", path: "/explain", label: "Explain in 3D" }, // whoever may examine may explain
        { tab_code: "8.4", path: "/lab-reports", label: "Lab Reports" },
        { tab_code: "8.5", path: "/opd-prescriptions", label: "Prescriptions" },
        { tab_code: "8.8", path: "/waiting-room-control", label: "Waiting Room TV" },
        { tab_code: "8.9", path: "/diabetes", label: "Diabetes Care" },
        { tab_code: "8.10", path: "/psychiatry", label: "Psychiatry Care" },
        { tab_code: "8.11", path: "/eye", label: "Eye Care" },
        { tab_code: "8.12", path: "/pregnancy", label: "Pregnancy Care" },
        { tab_code: "8.13", path: "/child-health", label: "Child Health" },
        { tab_code: "8.14", path: "/nursing", label: "Nursing Station" },
        { tab_code: "8.15", path: "/referral-tracker", label: "Referral Tracker" },
        { tab_code: "8.16", path: "/custom-forms", label: "Custom Forms" },
        { tab_code: "8.17", path: "/video-visits", label: "Video Visits" },
        { tab_code: "8.18", path: "/optical", label: "Optical Shop" },
        { tab_code: "8.19", path: "/ayurveda", label: "Ayurveda Pharmacy" },
        { tab_code: "8.20", path: "/ivf", label: "IVF and Fertility" },
        { tab_code: "8.21", path: "/staff-meals", label: "Staff Meals" },
        { tab_code: "8.26", path: "/ambulance", label: "Ambulance" },
        { tab_code: "8.27", path: "/canteen", label: "Canteen" },
        { tab_code: "8.22", path: "/appraisals", label: "Appraisals" },
        { tab_code: "8.23", path: "/dental", label: "Dental" },
        { tab_code: "8.24", path: "/fhir-keys", label: "Connect other systems" },
        { tab_code: "8.25", path: "/hl7", label: "HL7 messages" },
      ],
    },
    {
      tab_code: "9",
      label: "IPD",
      section: "care",
      children: [
        { tab_code: "9.1", path: "/ipd/dashboard", label: "Dashboard" },
        { tab_code: "9.2", path: "/ipd/admission", label: "Admit Patient" },
        { tab_code: "9.3", path: "/ipd/patients", label: "Admitted Patients" },
        { tab_code: "9.4", path: "/ipd/bed-chart", label: "Bed Chart" },
        { tab_code: "9.5", path: "/ipd/doctor-rounds", label: "Doctor Daily Rounds" },
        { tab_code: "9.6", path: "/ipd/nursing-rounds", label: "Daily Nursing Rounds" },
        { tab_code: "9.7", path: "/ipd/discharge-summary", label: "Discharge Summary" },
        { tab_code: "9.8", path: "/ipd/clearance", label: "Discharge Clearance" },
        { tab_code: "9.9", path: "/ot", label: "Operation Theatre" },
      ],
    },
    {
      tab_code: "41",
      label: "Surgery & OT",
      section: "care",
      children: [
        { tab_code: "41.1", path: "/ot-dashboard", label: "OT Dashboard & Analytics" },
        { tab_code: "41.2", path: "/surgery-orders", label: "Surgery Orders" },
        { tab_code: "41.3", path: "/ot", label: "Theatre Diary & Operation Note" },
        { tab_code: "41.4", path: "/ot-recovery", label: "Post-Operative Recovery" },
        { tab_code: "41.5", path: "/ot-resources", label: "OT Rates & Equipment" },
        { tab_code: "41.6", path: "/ot-billing", label: "OT Billing Reconciliation" },
      ],
    },
    // {
    //   tab_code: "20",
    //   label: "EMR",
    //   section: "care",
    //   children: [
    //     { tab_code: "20.3", path: "/emr-search", label: "Search" },
    //     { tab_code: "20.2", path: "/emr-upload", label: "Upload" },
    //     {
    //       tab_code: "20.1",
    //       path: "/patient-encounter-list",
    //       label: "Encounters",
    //     },
    //   ],
    // },
    {
      tab_code: "18",
      label: "Lab",
      section: "diag",
      children: [
        { tab_code: "18.9", path: "/lonic-codes", label: "LOINC Codes" },
        { tab_code: "18.10", path: "/lab-labels", label: "Labels" },
        {
          tab_code: "18.8",
          path: "/lab-test-category",
          label: "Test Category",
        },
        { tab_code: "18.1", path: "/master-lab-tests", label: "Lab Tests" },
        {
          tab_code: "18.2",
          path: "/sample-collection",
          label: "Sample Collection",
        },
        { tab_code: "18.3", path: "/verify-sample", label: "Verify Sample" },
        {
          tab_code: "18.4",
          path: "/add-test-result-entry",
          label: "Result Entry",
        },
        {
          tab_code: "18.5",
          path: "/lab-interpretation",
          label: "Interpretation",
        },
        {
          tab_code: "18.7",
          path: "/lab-interpretation-verification",
          label: "Verify Interpretation",
        },
        { tab_code: "18.6", path: "/lab-reports", label: "Reports" },
        { tab_code: "18.11", path: "/radiology", label: "Radiology" },
        { tab_code: "18.13", path: "/radiology-alerts", label: "Radiology Alerts" },
        { tab_code: "18.12", path: "/lab-alerts", label: "Lab Alerts" },
      ],
    },
    {
      tab_code: "23",
      label: "Billing",
      section: "finance",
      children: [
        {
          tab_code: "23.5",
          path: "/billing-dashboard",
          label: "Dashboard",
        },
        { tab_code: "23.4", path: "/quotations", label: "Quotations" },
        { tab_code: "23.2", path: "/payment", label: "Payments" },
        { tab_code: "23.3", path: "/billing", label: "Bill" },
      ],
    },
    {
      tab_code: "22",
      label: "Services",
      section: "finance",
      children: [
        { tab_code: "22.1", path: "/tax-master", label: "Tax" },
        { tab_code: "22.3", path: "/discount-master", label: "Discount" },
        {
          tab_code: "22.2",
          path: "/revised-service-item-mapping",
          label: "Service-Item Map",
        },
        {
          tab_code: "22.4",
          path: "/issuable-items-price",
          label: "Issuable Price",
        },
      ],
    },
    {
      tab_code: "50",
      label: "Finance & Accounting",
      section: "finance",
      children: [
        { tab_code: "50.1", path: "/finance/dashboard", label: "Accounting Gateway" },
        { tab_code: "50.2", path: "/finance/chart-of-accounts", label: "Masters & Opening Bal" },
        { tab_code: "50.3", path: "/finance/vouchers", label: "Vouchers & Day Book" },
        { tab_code: "50.4", path: "/finance/books", label: "Ledgers, Cash & Bank" },
        { tab_code: "50.5", path: "/finance/payables-receivables", label: "Payables & Receivables" },
        { tab_code: "50.6", path: "/finance/reports", label: "Financial Reports" },
      ],
    },
    
    {
      tab_code: "14",
      label: "Hospital",
      section: "facility",
      children: [
        { tab_code: "14.1.1", path: "/building-master", label: "Buildings" },
        { tab_code: "14.1.2", path: "/floor-master", label: "Floors" },
        { tab_code: "14.1.3", path: "/wards-master", label: "Wards" },
        { tab_code: "14.1.4", path: "/rooms-master", label: "Rooms" },
        { tab_code: "14.1.5", path: "/bed-master", label: "Beds" },
        { tab_code: "14.1.6", path: "/manage-beds", label: "Manage Beds" },
      ],
    },
    {
      tab_code: "12",
      label: "Master Data",
      section: "facility",
      children: [
        { tab_code: "12.20", path: "/dashboard-access", label: "Dashboard Access" },
        { tab_code: "12.1", path: "/add-designation", label: "Designations" },
        { tab_code: "12.2", path: "/add-department", label: "Departments" },
        { tab_code: "12.3", path: "/add-role", label: "Roles" },
        {
          tab_code: "12.4",
          path: "/add-specialization",
          label: "Specializations",
        },
        { tab_code: "12.5", path: "/add-symptom", label: "Symptoms" },
        { tab_code: "12.7", path: "/master-slots", label: "Slots" },
        {
          tab_code: "12.8",
          path: "/medication-category",
          label: "Med Categories",
        },
        {
          tab_code: "12.11",
          path: "/consultancy-master",
          label: "Consultations",
        },
        { tab_code: "12.12", path: "/icd-master", label: "ICD" },
        { tab_code: "12.13", path: "/tab-master", label: "Tab Master" },
        { tab_code: "12.14", path: "/tab-access", label: "Tab Access" },
        { tab_code: "12.15", path: "/insurance-master", label: "Insurance" },
        {
          tab_code: "12.16",
          path: "/blood-component-pricing",
          label: "Blood Pricing",
        },
        {
          tab_code: "12.17",
          path: "/add-qualification",
          label: "Qualifications",
        },
        {
          tab_code: "12.18",
          path: "/work-locations",
          label: "Work Locations",
        },
        { tab_code: "12.19", path: "/task-master", label: "Tasks" },
      ],
    },
    {
      tab_code: "38",
      label: "Print Customization",
      section: "facility",
      children: [
        { tab_code: "38.1", path: "/customization/lab-report", label: "Lab Report Layout" },
        { tab_code: "38.2", path: "/customization/prescription", label: "Prescription Layout" },
        { tab_code: "38.3", path: "/customization/bill-receipt", label: "Bill & Receipt Layout" },
      ],
    },
    {
      tab_code: "21",
      label: "Inventory Master",
      section: "supply",
      children: [
        { tab_code: "21.1", 
          path: "/items-category", 
          label: "Categories" 
        },
        {
          tab_code: "21.2",
          path: "/items-subcategory",
          label: "Sub Categories",
        },
        { 
          tab_code: "21.3", 
          path: "/items-master", 
          label: "Items" 
        },
        { 
          tab_code: "21.3.1", 
          path: "/master/item-varient", 
          label: "Item Variants" 
        },
        { 
          tab_code: "21.4", 
          path: "/master/uom-master", 
          label: "UOM Master" 
        },
        { 
          tab_code: "21.5", 
          path: "/master/item-specs-parameter", 
          label: "Item Specs Parameter" 
        },
        { 
          tab_code: "21.6", 
          path: "/master/item-specs-template", 
          label: "Item Specs Template" 
        },
        { 
          tab_code: "21.7", 
          path: "/master/item-specs-template-fields", 
          label: "Template Fields" 
        },
        { 
          tab_code: "21.8", 
          path: "/rates-master", 
          label: "Rates" 
        },
      ],
    },
    {
      tab_code: "10",
      label: "Inventory",
      section: "supply",
      children: [
        { 
          tab_code: "10.1.0", 
          path: "/inventory/dashboard", 
          label: "Dashboard" 
        },
        { tab_code: "10.1.1", 
          path: "/master/store-master", 
          label: "Stores" 
        },
        { tab_code: "10.1.2", 
          path: "/master/store-incharge", 
          label: "Store In-Charge" 
        },
        {
          tab_code: "10.1.3",
          path: "/master/vendor-master",
          label: "Vendors",
        },
        {
          tab_code: "10.1.4",
          path: "/inventory/grn",
          label: "Goods Receipt (GRN)",
        },
        {
          tab_code: "10.1.5",
          path: "/inventory/stock",
          label: "Stock & Inventory",
        },
        {
          tab_code: "10.1.6",
          path: "/inventory/assets",
          label: "Assets",
        },
        {
          tab_code: "10.1.7",
          path: "/inventory/assets/movement",
          label: "Asset Movement",
        },
        {
          tab_code: "10.1.8",
          path: "/inventory/non-asset-transfers",
          label: "Store Transfers",
        },
        { tab_code: "10.1.9", path: "/purchase/requisition-list", label: "Purchase Requisitions" },
        { tab_code: "10.1.10", path: "/purchase/requisition-approval", label: "Requisition Approval" },
        { tab_code: "10.1.11", path: "/purchase/po-list", label: "Purchase Orders" },
        { tab_code: "10.1.12", path: "/purchase/po-approval", label: "Order Approval" },
        { tab_code: "10.1.13", path: "/purchase/settings", label: "Purchase Settings" },
        { tab_code: "10.1.14", path: "/depreciation", label: "Asset Depreciation" },
        { tab_code: "10.1.15", path: "/purchase-analytics", label: "Purchase Analytics" },
      ],
    },
    {
      tab_code: "40",
      label: "Pharmacy",
      section: "supply",
      children: [
        { tab_code: "40.1", path: "/pharmacy-dashboard", label: "Dashboard" },
        { tab_code: "40.2", path: "/pharmacy/prescriptions", label: "Prescriptions" },
        { tab_code: "40.3", path: "/pharmacy/dispense", label: "Dispense" },
        { tab_code: "40.4", path: "/pharmacy/requests", label: "Ward Indents" },
        { tab_code: "40.5", path: "/pharmacy/returns", label: "Returns" },
        { tab_code: "40.6", path: "/pharmacy/stock", label: "Stock & Expiry" },
        { tab_code: "40.7", path: "/pharmacy/reports", label: "Reports" },
      ],
    },

    {
      tab_code: "25",
      label: "CSSD",
      section: "supply",
      children: [
        { tab_code: "25.1", path: "/cssd-dashboard", label: "Dashboard" },
        { tab_code: "25.2", path: "/cssd-collection", label: "Collection" },
        { tab_code: "25.3", path: "/cssd-inspection", label: "Inspection & Packing" },
        { tab_code: "25.4", path: "/cssd-sterilization", label: "Sterilization" },
        { tab_code: "25.5", path: "/cssd-validation", label: "Validation" },
        { tab_code: "25.6", path: "/cssd-storage", label: "Sterile Stock" },
        { tab_code: "25.7", path: "/cssd-issue", label: "Issue to Wards" },
        { tab_code: "25.8", path: "/cssd-audit", label: "Recalls & Audit" },
        { tab_code: "25.9", path: "/cssd-masters", label: "Instruments & Sterilizers" },
      ],
    },

    {
      tab_code: "4",
      label: "HR",
      section: "staff",
      children: [
        { tab_code: "4.1", path: "/employees", label: "Employees" },
        { tab_code: "4.2", path: "/add-employee/basic", label: "Employee Registration" },
        {
          tab_code: "4.3.1",
          path: "/add-shift-template",
          label: "Shift Template",
        },
        { tab_code: "4.3.2", path: "/assign-shift", label: "Assign Shift" },
        { tab_code: "4.3.3", path: "/view-shift", label: "View Shifts" },
        { tab_code: "4.3.4", path: "/my-shifts", label: "My Shifts" },
        {
          tab_code: "4.5.1",
          path: "/leave-approval",
          label: "Leave Approval",
        },
        { tab_code: "4.5.2", path: "/leave-credit", label: "Leave Credit" },
        {
          tab_code: "4.5.3",
          path: "/leave-application",
          label: "Leave Apply",
        },
        { tab_code: "4.5.4", path: "/leave-report", label: "Leave Report" },
        { tab_code: "4.6", path: "/holidays", label: "Holidays" },
        { tab_code: "4.7.1", path: "/attendance", label: "Attendance" },
        { tab_code: "4.7.2", path: "/my-attendance", label: "My Attendance" },
        {
          tab_code: "4.8.1",
          path: "/salary-structure",
          label: "Salary Structure",
        },
        { tab_code: "4.8.2", path: "/payroll", label: "Payroll" },
        { tab_code: "4.8.3", path: "/my-payslips", label: "Payslips" },
        { tab_code: "4.9", path: "/hr-reports", label: "Reports" },
        { tab_code: "4.10.1", path: "/leave-type", label: "Leave Types" },
        { tab_code: "4.10.2", path: "/credit-leave", label: "Credit Leave" },
        { tab_code: "4.10.3", path: "/leave-apply", label: "Apply Leave" },
      ],
    },
    {
      tab_code: "37",
      label: "Doctor Shifts",
      section: "staff",
      children: [
        { tab_code: "37.1", path: "/doctor-shifts", label: "Shifts" },
        { tab_code: "37.2", path: "/view-doctor-shifts", label: "View" },
        {
          tab_code: "37.3",
          path: "/upcoming-appointments",
          label: "Appointments",
        },
      ],
    },
    // admins see all of Settings; other staff only the entries marked "everyone"
          {
            tab_code: "SETTINGS",
            label: "Settings",
            section: "plan",
            children: [
              { tab_code: "SETTINGS.plan", path: "/my-plan", label: "My Plan" },
              { tab_code: "SETTINGS.address", path: "/practice-address", label: "Address" },
              { tab_code: "SETTINGS.rx", path: "/customization/prescription", label: "Prescription design" },
              { tab_code: "SETTINGS.bill", path: "/customization/bill-receipt", label: "Bill & receipt design" },
              { tab_code: "SETTINGS.lab", path: "/customization/lab-report", label: "Lab report design" },
              { tab_code: "SETTINGS.holidays", path: "/holidays", label: "Holidays" },
              { tab_code: "SETTINGS.portal", path: "/patient-portal-link", label: "Patient portal link" },
              { tab_code: "SETTINGS.login", path: "/security", label: "Two-step login", everyone: true },
              { tab_code: "SETTINGS.safety", path: "/safety-registers", label: "Safety and legal registers", everyone: true },
              { tab_code: "SETTINGS.autopilot", path: "/autopilot", label: "Autopilot" },
              { tab_code: "SETTINGS.tds", path: "/tds", label: "TDS and tax statement" },
              { tab_code: "SETTINGS.golive", path: "/go-live", label: "Go-live kit" },
            ],
          },
   
  ];

  /* ── Filter ──────────────────────────────────────────────────────── */
  const filterItems = (items) => {
    if (isAdmin) return items;
    return items.reduce((acc, item) => {
      if (item.children) {
        const matchedChildren = filterItems(item.children);
        if (matchedChildren.length > 0) {
          acc.push({ ...item, children: matchedChildren });
        } else if (accessibleTabCodes.includes(item.tab_code)) {
          // If module parent code is granted directly without individual child selections, allow its children
          acc.push({ ...item, children: item.children });
        }
      } else if (item.everyone || accessibleTabCodes.includes(item.tab_code)) {
        acc.push(item);
      }
      return acc;
    }, []);
  };

  const allModules = filterItems(menuItems)
    .map(item => ({
      label: item.label,
      section: item.section,
      hasChildren: Boolean(item.children),
      items: item.children || [item],
    }))
    .filter(module => module.items.length > 0);
  const shaped = mode === "clinic" ? specialityModules(clinicModules(allModules)) : allModules;
  // pages the plan leaves out are not offered (the server refuses them too)
  const modules = hidden.length ? shaped.map((m) => ({ ...m, items: m.items.filter((i) => !hidden.some((h) => i.path?.startsWith(h))) })).filter((m) => m.items.length) : shaped;

  // the dashboard offers only the shortcuts that are also in this person's menu
  const paths = new Set(modules.flatMap((m) => m.items.map((i) => i.path)));

  return <MenuPaths.Provider value={paths}><WorkspaceShell modules={groupMenu(modules)} home="/dashboard">{children}</WorkspaceShell></MenuPaths.Provider>;
}
