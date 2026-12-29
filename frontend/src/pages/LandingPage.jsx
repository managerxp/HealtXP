import ThemeToggle from "../components/ui/ThemeToggle";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, Link, NavLink } from "react-router-dom";
import { Flex, Spinner, Text } from "@chakra-ui/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  Bell,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Database,
  FileText,
  FlaskConical,
  HeartPulse,
  Layers,
  LockKeyhole,
  Menu,
  Package,
  Pill,
  ShieldCheck,
  Stethoscope,
  Users,
  Utensils,
  Wallet,
  Wrench,
  X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import healthxpLogo from "../assets/logo/healthxp-mark-light.svg";
import "./LandingPage.css";
import { FeaturesContent, PricingContent, WhyContent, HowContent } from "./SitePages";

gsap.registerPlugin(ScrollTrigger);

const SPOTLIGHT_SUITES = [
  {
    id: "opd",
    label: "OPD & Smart Queue",
    badge: "Outpatient Care",
    accent: "#A6E89B",
    icon: Stethoscope,
    headline: "Zero-Friction OP Check-In with Configurable Nurse-to-Doctor Routing",
    description:
      "Register walk-in or existing patients in seconds by capturing their Chief Complaint and selecting an attending doctor. HealthXP generates daily sequential tokens per physician and adapts automatically to each hospital's clinical workflow.",
    highlights: [
      {
        title: "Configurable Queue Architecture",
        detail:
          "Hospitals can configure per doctor whether patients go first to the Nurse Station for vitals and preliminary screening—automatically unlocking the Doctor Queue upon completion—or straight to the Doctor Queue.",
      },
      {
        title: "Full Clinical Case Sheet",
        detail:
          "Record vitals, chief complaints, clinical examinations, diagnoses (ICD mapped), follow-up schedules, lab orders, and structured digital prescriptions inside one unified visit timeline.",
      },
      {
        title: "Active Visits & Live Monitoring",
        detail:
          "Track real-time consultation status across departments, active outpatients, pending vitals, and completed OP encounters without switching screens.",
      },
      {
        title: "Custom Print Templates",
        detail:
          "Generate hospital-branded OP case summaries and digital prescriptions with configurable layouts tailored in the Print Customization studio.",
      },
    ],
    subModules: [
      "OP Check-In",
      "Nurse Vitals Station",
      "Doctor Queue",
      "OP Case Sheet",
      "Clinical Examination",
      "Digital Prescriptions",
      "Follow-Up Tracking",
    ],
  },
  {
    id: "ipd",
    label: "IPD & Bed Management",
    badge: "Inpatient Care",
    accent: "#A39AF5",
    icon: BedDouble,
    headline: "Visual Ward Floorplans, Daily Rounds & Controlled Discharge Clearance",
    description:
      "Manage the complete inpatient lifecycle from admission order and room/bed allocation to daily clinical rounds, medication administration, and final billing/department clearance.",
    highlights: [
      {
        title: "Building-to-Bed Hierarchy",
        detail:
          "Model Buildings, Floors, Wards, Rooms, and individual Beds with live occupancy status (Available, Occupied, Reserved, Cleaning) and one-click bed transfers.",
      },
      {
        title: "Doctor & Nursing Daily Rounds",
        detail:
          "Dedicated progress notes, vitals trending, medication administration records (MAR), fluid charts, and therapy session logging for continuous inpatient care.",
      },
      {
        title: "Medication Reconciliation",
        detail:
          "Verify ongoing medicines against newly ordered ward regimens during admission, transfer, and discharge to eliminate dosing discrepancies.",
      },
      {
        title: "Discharge Summary & Clearance",
        detail:
          "Build comprehensive clinical discharge summaries linked to ward, pharmacy, housekeeping, and billing clearance gates before bed release.",
      },
    ],
    subModules: [
      "IPD Dashboard",
      "Admit Patient",
      "Bed Occupancy Chart",
      "Bed Transfer & Release",
      "Doctor Daily Rounds",
      "Daily Nursing Rounds",
      "Discharge Clearance",
    ],
  },
  {
    id: "diagnostics",
    label: "Diagnostics & LIS",
    badge: "Laboratory",
    accent: "#A6E89B",
    icon: FlaskConical,
    headline: "Complete Sample-to-Verified-Report Laboratory Information System",
    description:
      "Coordinate every diagnostic order from doctor requisition through phlebotomy collection, barcode labeling, verification, structured parameter entry, and clinical sign-off.",
    highlights: [
      {
        title: "LOINC & Master Test Catalog",
        detail:
          "Organize lab tests by category, normal reference ranges, specimen types, turnaround benchmarks, and standardized LOINC code mappings.",
      },
      {
        title: "Sample Collection & Labeling",
        detail:
          "Dedicated phlebotomy worklist with tube tracking, automated specimen barcode labels, and sample quality verification before testing.",
      },
      {
        title: "Two-Stage Result Verification",
        detail:
          "Technicians enter structured parameter values and clinical interpretations, routed automatically to pathologists/consultants for final verification.",
      },
      {
        title: "Custom Lab Report Layouts",
        detail:
          "Publish verified diagnostic reports straight to the patient's OPD/IPD chart and print with hospital header, signatory blocks, and reference ranges.",
      },
    ],
    subModules: [
      "Master Lab Tests",
      "LOINC Codes",
      "Sample Collection",
      "Verify Sample",
      "Result Entry",
      "Interpretation Verification",
      "Lab Reports",
    ],
  },
  {
    id: "pharmacy_inventory",
    label: "Pharmacy & Supply Chain",
    badge: "Stores & Procurement",
    accent: "#F3F4E3",
    icon: Pill,
    headline: "Prescription Dispensing, Batch Expiry Control & Full Procurement ERP",
    description:
      "Eliminate stockouts and leakage across central medical stores, retail pharmacy counters, and inpatient nursing indents with full batch and vendor traceability.",
    highlights: [
      {
        title: "OP Dispense & IP Ward Indents",
        detail:
          "Receive e-prescriptions directly from OPD doctors and medicine indents from IPD wards with batch-wise FEFO selection and instant return handling.",
      },
      {
        title: "Purchase Requisitions to GRN",
        detail:
          "Full procurement workflow spanning departmental Purchase Requisitions, multi-level Approvals, Purchase Orders, Vendor management, and Goods Receipt Notes.",
      },
      {
        title: "Multi-Store Stock & Asset Transfers",
        detail:
          "Track consumables, item variants, UOM conversions, store-in-charge accountability, and inter-store non-asset stock transfers in real time.",
      },
      {
        title: "Expiry & Valuation Intelligence",
        detail:
          "Proactive near-expiry monitoring, drug category classification, reorder alerts, and rate-master integration with hospital billing.",
      },
    ],
    subModules: [
      "Pharmacy Dispense",
      "Ward Indents",
      "Stock & Expiry",
      "Purchase Requisition",
      "Purchase Orders",
      "Goods Receipt (GRN)",
      "Store Transfers",
    ],
  },
  {
    id: "finance_billing",
    label: "Billing & Accounting",
    badge: "Revenue Cycle",
    accent: "#A39AF5",
    icon: Wallet,
    headline: "Integrated Patient Billing, Insurance/Schemes & Double-Entry Accounting",
    description:
      "Unify front-desk billing, quotations, tax and discount rules, corporate/insurance tariffs, and true double-entry hospital accounting inside one system.",
    highlights: [
      {
        title: "Service Tariffs, Schemes & Insurance",
        detail:
          "Map services to consumable items, configure GST/tax masters, promotional discounts, corporate schemes, and TPA/insurance tariffs per billing category.",
      },
      {
        title: "Estimates, Bills & Payments",
        detail:
          "Create pre-treatment quotations, consolidated OPD/IPD bills, split-mode collections, receipts, and customizable printed invoice templates.",
      },
      {
        title: "Chart of Accounts & Vouchers",
        detail:
          "Post opening balances, payment/receipt/contra/journal vouchers, and maintain structured Day Books tied directly to hospital revenue.",
      },
      {
        title: "Payables, Receivables & Statements",
        detail:
          "Inspect Cash & Bank books, vendor payables, insurance receivables, trial balance, and automated financial reports without external spreadsheets.",
      },
    ],
    subModules: [
      "Billing & Receipts",
      "Quotations",
      "Payments",
      "Service-Item Mapping",
      "Chart of Accounts",
      "Vouchers & Day Book",
      "Financial Reports",
    ],
  },
  {
    id: "hr_governance",
    label: "HR, RBAC & Operations",
    badge: "Enterprise Control",
    accent: "#A6E89B",
    icon: ShieldCheck,
    headline: "Workforce Payroll, Shift Rostering, Specialized Support & Granular Access",
    description:
      "Govern clinical teams, support departments, medical equipment, CSSD sterilization, kitchen diets, and module-level user permissions from one command center.",
    highlights: [
      {
        title: "Complete HR & Payroll Suite",
        detail:
          "Manage staff onboarding, shift templates, doctor rosters, leave credits & approvals, attendance tracking, salary structures, payroll runs, and employee payslips.",
      },
      {
        title: "Dynamic Tab Master & RBAC",
        detail:
          "Control exactly which modules, tabs, and dashboards every role or individual employee can view—auto-seeded cleanly and assignable immediately after hiring.",
      },
      {
        title: "CSSD, Kitchen, Blood Bank & Assets",
        detail:
          "Run specialized workflows for instrument sterilization cycles & recalls, patient diet prescriptions, blood component pricing, and biomedical maintenance.",
      },
      {
        title: "Automated Notifications & Security",
        detail:
          "Built-in subscription management, expiry bell notifications for Hospital Admins, SMTP transactional emails, and OTP-verified password resets.",
      },
    ],
    subModules: [
      "Employee Onboarding",
      "Shifts & Doctor Rosters",
      "Payroll & Attendance",
      "Dynamic RBAC",
      "CSSD & Sterilization",
      "Biomedical Assets",
      "Dietary & Kitchen",
    ],
  },
];

const MODULE_DIRECTORY = [
  {
    category: "Clinical Care",
    title: "Patient Registry & EMR Vault",
    icon: Users,
    tone: "#A6E89B",
    summary:
      "Unified UHID/UMR patient profiles with demographics, emergency contacts, identification, medical history, and OCR-searchable EMR document vault.",
    capabilities: [
      "Multi-step registration (Basic, Contact, Address, ID, Medical)",
      "Family profile linking & OTP patient portal verification",
      "Upload & categorize external reports and scans in EMR Vault",
    ],
  },
  {
    category: "Clinical Care",
    title: "OPD Check-In & Queue Flow",
    icon: Stethoscope,
    tone: "#A39AF5",
    summary:
      "Walk-in OP check-in with Chief Complaint & Doctor assignment, daily queue generation, and configurable Nurse-first or Direct-to-Doctor clinical routing.",
    capabilities: [
      "Per-doctor configurable Nurse Vitals -> Doctor vs Direct Doctor flow",
      "Daily sequential token queue generation without rigid slots",
      "Digital prescriptions, ICD diagnosis, case sheets & follow-ups",
    ],
  },
  {
    category: "Clinical Care",
    title: "IPD Admissions & Bed Management",
    icon: BedDouble,
    tone: "#F3F4E3",
    summary:
      "Real-time visual ward map across buildings, floors, and rooms with admissions, bed transfers, doctor & nursing daily rounds, and discharge clearance.",
    capabilities: [
      "Interactive bed status: Occupied, Available, Cleaning, Reserved",
      "Daily doctor progress notes & nursing MAR administration",
      "Medication reconciliation & clearance-gated discharge summary",
    ],
  },
  {
    category: "Diagnostics & Pharmacy",
    title: "Laboratory Information System",
    icon: FlaskConical,
    tone: "#A39AF5",
    summary:
      "End-to-end lab diagnostics tracking sample collection, barcode verification, structured parameter result entry, and pathologist sign-off.",
    capabilities: [
      "Test categories, reference ranges & standardized LOINC codes",
      "Phlebotomy worklist with tube labels & specimen verification",
      "Custom printable lab report headers & verified PDF delivery",
    ],
  },
  {
    category: "Diagnostics & Pharmacy",
    title: "Pharmacy & Ward Indents",
    icon: Pill,
    tone: "#A6E89B",
    summary:
      "Seamless link between prescribers and pharmacy counters with outpatient dispensing, IPD ward requests, returns, and batch expiry tracking.",
    capabilities: [
      "Auto-loaded doctor prescriptions for fast counter dispensing",
      "IPD ward indent fulfillment, returns & consumption tracking",
      "Batch-level stock valuation, near-expiry alerts & pharmacy reports",
    ],
  },
  {
    category: "Operations & Supply",
    title: "Inventory, Purchase & GRN Stores",
    icon: Package,
    tone: "#F3F4E3",
    summary:
      "Full hospital procurement lifecycle covering item specs, vendors, purchase requisitions, approvals, purchase orders, GRN, and inter-store transfers.",
    capabilities: [
      "PR -> Approval -> PO -> Goods Receipt Note (GRN) audit trail",
      "Multi-store inventory with item variants, specs & UOM masters",
      "Asset movements & store-in-charge custody accountability",
    ],
  },
  {
    category: "Operations & Supply",
    title: "CSSD, Kitchen, Blood Bank & Assets",
    icon: Wrench,
    tone: "#A6E89B",
    summary:
      "Purpose-built modules for biomedical maintenance logs, CSSD sterilization & recall tracking, inpatient meal prescriptions, and blood component management.",
    capabilities: [
      "CSSD sterilization phase tracking, issue & instrument recall",
      "Biomedical asset master, status tracking & preventive logs",
      "Diet types, food masters, meal templates & blood bank pricing",
    ],
  },
  {
    category: "Finance, HR & Governance",
    title: "Billing, Tariffs & Finance ERP",
    icon: CreditCard,
    tone: "#A39AF5",
    summary:
      "Transparent OPD/IPD billing with service-item mapping, tax/discount rules, insurance/schemes, paired directly with Chart of Accounts & Vouchers.",
    capabilities: [
      "Quotations, multi-mode payments, itemized bills & custom receipts",
      "Double-entry Day Book, Cash/Bank ledgers & Trial Balance reports",
      "Payables & receivables tracking for vendors, TPAs & schemes",
    ],
  },
  {
    category: "Finance, HR & Governance",
    title: "HR, Payroll, RBAC & Multi-Tenant",
    icon: LockKeyhole,
    tone: "#F3F4E3",
    summary:
      "Workforce scheduling, leave/attendance, payroll slips, granular tab-level RBAC, 2-stage hospital signup, 14-day Free Trial, and SMTP OTP alerts.",
    capabilities: [
      "Auto-seeded Tab Master & instant Employee-to-RBAC assignment",
      "Doctor shifts, staff rosters, leave approvals & payslip generation",
      "Subscription lifecycle alerts, SMTP notifications & OTP reset",
    ],
  },
];

const SPECIAL_FEATURES = [
  {
    title: "Per-Doctor Queue Flow Control",
    desc: "Switch any doctor between Nurse Vitals Screening -> Doctor Consultation or Direct-to-Doctor walk-in flow without code changes.",
    tone: "#A6E89B",
    icon: Activity,
    tag: "OPD INTELLIGENCE",
  },
  {
    title: "Clinical Care Meets True ERP",
    desc: "Billing, pharmacy dispensing, and GRN stores connect directly to double-entry Chart of Accounts, Vouchers, and HR Payroll.",
    tone: "#A39AF5",
    icon: Layers,
    tag: "UNIFIED CORE",
  },
  {
    title: "Dynamic Auto-Seeded RBAC",
    desc: "Sidebar tabs, tab categories, and dashboards auto-seed cleanly; newly onboarded staff jump straight into role permission assignment.",
    tone: "#F3F4E3",
    icon: ShieldCheck,
    tag: "GOVERNANCE",
  },
  {
    title: "Instant Cloud Onboarding & Trial",
    desc: "New hospitals register in 2 guided steps, claim a 14-day Free Trial once, receive SMTP emails, and see admin-only expiry alerts.",
    tone: "#FFFFFF",
    icon: Bell,
    tag: "SAAS READY",
  },
];

const CARE_STEPS = [
  {
    step: "01",
    title: "Onboard & Register",
    desc: "Register hospital workspace or patient profile (UMR/UHID) with complete demographics.",
    accent: "#A6E89B",
  },
  {
    step: "02",
    title: "OPD Queue & Vitals",
    desc: "Capture Chief Complaint, auto-generate daily doctor token, and complete Nurse/Doctor routing.",
    accent: "#A39AF5",
  },
  {
    step: "03",
    title: "Consult, Lab & Rx",
    desc: "Record clinical exams, order LOINC lab investigations, and issue verified prescriptions.",
    accent: "#F3F4E3",
  },
  {
    step: "04",
    title: "IPD & Pharmacy",
    desc: "Allocate ward beds, run daily rounds, fulfill pharmacy indents, and execute discharge clearance.",
    accent: "#A6E89B",
  },
  {
    step: "05",
    title: "Billing & Ledgers",
    desc: "Generate tax-compliant bills, track insurance/schemes, and reconcile double-entry vouchers.",
    accent: "#A39AF5",
  },
];

const SITE_PAGES = [
  ["/why", "Why HealthXP"],
  ["/modules", "Modules"],
  ["/how-it-works", "How it works"],
  ["/features", "Features"],
  ["/pricing", "Pricing"],
];

const LandingPage = ({ page = "home" }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const navigate = useNavigate();

  const [activeSuiteId, setActiveSuiteId] = useState(SPOTLIGHT_SUITES[0].id);
  const [selectedCategory, setSelectedCategory] = useState("All Modules");
  const [isScrolled, setIsScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const pageRef = useRef(null);
  const heroStageRef = useRef(null);
  const hasInteractedFilterRef = useRef(false);
  const hasInteractedTabRef = useRef(false);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 18);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (loading || isAuthenticated || !pageRef.current || page !== "home") return;

    const ctx = gsap.context(() => {
      // Navbar entrance
      gsap.from(".hxp-lp-nav", {
        y: -24,
        opacity: 0,
        duration: 0.75,
        ease: "power3.out",
        clearProps: "transform",
      });

      // Hero left content staggered 3D reveal
      gsap.from(".hxp-lp-hero-item", {
        y: 28,
        rotateX: 8,
        transformPerspective: 900,
        opacity: 0,
        duration: 0.75,
        stagger: 0.08,
        ease: "power3.out",
        clearProps: "transform",
      });

      // Hero 3D Obsidian stage reveal + ambient floating depth
      gsap.from(".hxp-lp-hero-stage", {
        y: 36,
        rotateY: -10,
        rotateX: 6,
        transformPerspective: 1000,
        scale: 0.95,
        opacity: 0,
        duration: 0.9,
        delay: 0.15,
        ease: "power3.out",
        clearProps: "transform",
      });

      gsap.to(".hxp-lp-mini-card--green", {
        y: -5,
        duration: 2.6,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      gsap.to(".hxp-lp-mini-card--lavender", {
        y: 5,
        duration: 2.9,
        repeat: -1,
        yoyo: true,
        ease: "sine.inOut",
      });

      // Subtle scrubbed scroll parallax on Hero Stage without 3D plane clipping
      gsap.to(".hxp-lp-hero-stage-wrap", {
        y: -18,
        ease: "none",
        scrollTrigger: {
          trigger: ".hxp-lp-hero",
          start: "top top",
          end: "bottom top",
          scrub: 0.8,
        },
      });

      // Differentiator 3D cards reveal
      gsap.from("#highlights .hxp-lp-diff-card", {
        y: 44,
        rotateX: 12,
        transformPerspective: 900,
        scale: 0.96,
        opacity: 0,
        duration: 0.72,
        stagger: 0.1,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: "#highlights",
          start: "top 80%",
          once: true,
        },
      });

      // Spotlight container 3D reveal
      gsap.from(".hxp-lp-spotlight", {
        y: 42,
        rotateX: 8,
        transformPerspective: 1000,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: ".hxp-lp-spotlight",
          start: "top 82%",
          once: true,
        },
      });

      // Module directory grid cards reveal
      gsap.from(".hxp-lp-module-card", {
        y: 38,
        rotateX: 10,
        transformPerspective: 900,
        scale: 0.96,
        opacity: 0,
        duration: 0.65,
        stagger: 0.06,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: ".hxp-lp-modules-grid",
          start: "top 84%",
          once: true,
        },
      });

      // 5-stage workflow sequential 3D cascade
      gsap.from("#workflow .hxp-lp-flow-step", {
        y: 36,
        rotateY: -10,
        transformPerspective: 900,
        scale: 0.96,
        opacity: 0,
        duration: 0.65,
        stagger: 0.09,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: "#workflow",
          start: "top 82%",
          once: true,
        },
      });

      // Trial banner & footer depth reveal
      gsap.from("#trial .hxp-lp-cta-banner", {
        y: 40,
        rotateX: 8,
        transformPerspective: 1000,
        scale: 0.97,
        opacity: 0,
        duration: 0.8,
        ease: "power3.out",
        clearProps: "transform",
        scrollTrigger: {
          trigger: "#trial",
          start: "top 84%",
          once: true,
        },
      });
    }, pageRef);

    return () => ctx.revert();
  }, [loading, isAuthenticated, page]);

  // Animate filtered directory cards smoothly when changing category
  useEffect(() => {
    if (!hasInteractedFilterRef.current) {
      hasInteractedFilterRef.current = true;
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".hxp-lp-module-card",
        { y: 20, rotateX: 8, opacity: 0 },
        {
          y: 0,
          rotateX: 0,
          opacity: 1,
          duration: 0.42,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "transform",
        }
      );
    }, pageRef);
    return () => ctx.revert();
  }, [selectedCategory]);

  // Animate spotlight panel smoothly when switching tabs
  useEffect(() => {
    if (!hasInteractedTabRef.current) {
      hasInteractedTabRef.current = true;
      return;
    }
    const ctx = gsap.context(() => {
      gsap.fromTo(
        ".hxp-lp-spotlight-detail",
        { y: 12, rotateY: 4, opacity: 0.6 },
        {
          y: 0,
          rotateY: 0,
          opacity: 1,
          duration: 0.36,
          ease: "power2.out",
          clearProps: "transform",
        }
      );
    }, pageRef);
    return () => ctx.revert();
  }, [activeSuiteId]);

  // Interactive 3D tilt on Hero Stage
  const handleStageMouseMove = (e) => {
    if (!heroStageRef.current || window.innerWidth <= 1040) return;
    const rect = heroStageRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    gsap.to(heroStageRef.current, {
      rotateY: x * 10,
      rotateX: -y * 9,
      duration: 0.35,
      ease: "power2.out",
      transformPerspective: 1000,
    });
  };

  const handleStageMouseLeave = () => {
    if (!heroStageRef.current) return;
    gsap.to(heroStageRef.current, {
      rotateY: 0,
      rotateX: 0,
      duration: 0.5,
      ease: "power3.out",
    });
  };

  const activeSuite = useMemo(
    () => SPOTLIGHT_SUITES.find((s) => s.id === activeSuiteId) || SPOTLIGHT_SUITES[0],
    [activeSuiteId]
  );

  const categories = useMemo(
    () => [
      "All Modules",
      "Clinical Care",
      "Diagnostics & Pharmacy",
      "Operations & Supply",
      "Finance, HR & Governance",
    ],
    []
  );

  const visibleModules = useMemo(() => {
    if (selectedCategory === "All Modules") return MODULE_DIRECTORY;
    return MODULE_DIRECTORY.filter((m) => m.category === selectedCategory);
  }, [selectedCategory]);

  useEffect(() => { window.scrollTo(0, 0); setMenuOpen(false); }, [page]);

  if (loading) {
    return (
      <Flex
        height="100vh"
        alignItems="center"
        justifyContent="center"
        flexDirection="column"
        bg="#F1F1F1"
      >
        <Spinner
          thickness="4px"
          speed="0.65s"
          emptyColor="gray.200"
          color="#111111"
          size="xl"
          mb={4}
        />
        <Text color="#161616" fontSize="md" fontWeight="600">
          Loading HealthXP...
        </Text>
      </Flex>
    );
  }

  if (isAuthenticated) {
    if (user?.role?.toLowerCase() === "super admin") {
      return <Navigate to="/admin-dashboard" replace />;
    }
    if (user && user.has_active_subscription === false) {
      return <Navigate to="/select-plan" replace />;
    }
    return <Navigate to="/dashboard" replace />;
  }

  const goSignIn = () => navigate("/login");
  const goTryNow = () => navigate("/login?mode=signup");

  const ActiveSuiteIcon = activeSuite.icon;

  return (
    <div ref={pageRef} className="hxp-lp">
      {/* 3D Floating Pill Navigation */}
      <header className={`hxp-lp-header ${isScrolled ? "is-scrolled" : ""}`}>
        <div className="hxp-lp-wrap">
          <nav className="hxp-lp-nav" aria-label="Primary Navigation">
            <Link to="/" className="hxp-lp-brand">
              <div className="hxp-lp-brand-mark">
                <img src={healthxpLogo} alt="HealthXP Logo" />
              </div>
              <div>
                <div className="hxp-lp-brand-name">HealthXP</div>
                <div className="hxp-lp-brand-sub">Powered by ManagerXP</div>
              </div>
            </Link>

            <div id="hxp-lp-menu" className={`hxp-lp-links ${menuOpen ? "is-open" : ""}`}>
              {SITE_PAGES.map(([to, label]) => (
                <NavLink key={to} to={to} className="hxp-lp-link" onClick={() => setMenuOpen(false)}>{label}</NavLink>
              ))}
            </div>

            <div className="hxp-lp-nav-actions">
              <ThemeToggle />
              <button
                type="button"
                onClick={goSignIn}
                className="hxp-lp-btn hxp-lp-btn--secondary"
              >
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={goTryNow}
                className="hxp-lp-btn hxp-lp-btn--primary"
              >
                <span>Try Now</span>
                <ArrowRight size={15} />
              </button>
              <button
                type="button"
                className="hxp-lp-btn hxp-lp-btn--secondary hxp-lp-burger"
                aria-label={menuOpen ? "Close menu" : "Open menu"}
                aria-expanded={menuOpen}
                aria-controls="hxp-lp-menu"
                onClick={() => setMenuOpen((open) => !open)}
              >
                {menuOpen ? <X size={18} /> : <Menu size={18} />}
              </button>
            </div>
          </nav>
        </div>
      </header>

      <main id="top" className="hxp-lp-wrap">
        {page === "features" && <FeaturesContent />}
        {page === "pricing" && <PricingContent />}
        {page === "why" && <WhyContent />}
        {page === "how" && <HowContent />}
        {page === "home" && <>
        {/* Hero Showcase */}
        <section className="hxp-lp-hero">
          <div>
            <h1 className="hxp-lp-hero-title hxp-lp-hero-item">
              OPD, wards, lab, pharmacy and billing in one place.
            </h1>

            <p className="hxp-lp-hero-desc hxp-lp-hero-item">
              <strong>HealthXP</strong> runs your whole hospital on one screen: check-in,
              wards, lab, pharmacy, billing, stores, staff pay and accounts. Everyone
              sees the same patient, so nothing is typed twice.
            </p>

            <div className="hxp-lp-hero-actions hxp-lp-hero-item">
              <button
                type="button"
                onClick={goSignIn}
                className="hxp-lp-btn hxp-lp-btn--secondary hxp-lp-btn--lg"
              >
                <span>Sign In</span>
              </button>

              <button
                type="button"
                onClick={goTryNow}
                className="hxp-lp-btn hxp-lp-btn--primary hxp-lp-btn--lg"
              >
                <span>Start your 14-day free trial</span>
                <ArrowRight size={16} />
              </button>
            </div>

            <div className="hxp-lp-trust-row hxp-lp-hero-item">
              <div className="hxp-lp-trust-item">
                <CheckCircle2 size={15} color="#16A34A" />
                <span>Set up your hospital in minutes</span>
              </div>
              <div className="hxp-lp-trust-item">
                <CheckCircle2 size={15} color="#16A34A" />
                <span>Nurse and doctor queues that match your OPD</span>
              </div>
              <div className="hxp-lp-trust-item">
                <CheckCircle2 size={15} color="#16A34A" />
                <span>Each role sees only its own screens</span>
              </div>
            </div>
          </div>

          {/* Interactive 3D Obsidian + Pastel Feature Preview Panel */}
          <div className="hxp-lp-hero-stage-wrap">
            <div
              ref={heroStageRef}
              onMouseMove={handleStageMouseMove}
              onMouseLeave={handleStageMouseLeave}
              className="hxp-lp-hero-stage"
              aria-label="HealthXP Architecture Highlights"
            >
            <div className="hxp-lp-stage-top">
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    background: "#FFFFFF",
                    padding: "5px",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <img
                    src={healthxpLogo}
                    alt="HealthXP"
                    style={{ width: "100%", height: "100%", objectFit: "contain" }}
                  />
                </div>
                <div>
                  <div style={{ fontSize: "14px", fontWeight: 700 }}>
                    HealthXP
                  </div>
                  <div style={{ fontSize: "12px", color: "rgba(255,255,255,0.62)" }}>
                    Hospital software
                  </div>
                </div>
              </div>
              <span
                style={{
                  background: "rgba(166, 232, 155, 0.16)",
                  color: "#A6E89B",
                  fontSize: "12px",
                  fontWeight: 700,
                  padding: "5px 11px",
                  borderRadius: "999px",
                }}
              >
                All modules live
              </span>
            </div>

            <div className="hxp-lp-stage-cards">
              <div className="hxp-lp-mini-card hxp-lp-mini-card--green">
                <div
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "50%",
                    background: "#FFFFFF",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <Stethoscope size={17} color="#161616" />
                </div>
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 700 }}>
                    OUTPATIENT QUEUE
                  </div>
                  <div style={{ fontSize: "15.5px", fontWeight: 800, marginTop: "3px" }}>
                    Nurse first or straight to doctor
                  </div>
                </div>
              </div>

              <div className="hxp-lp-mini-card hxp-lp-mini-card--lavender">
                <div
                  style={{
                    width: "34px",
                    height: "34px",
                    borderRadius: "50%",
                    background: "#FFFFFF",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <BedDouble size={17} color="#161616" />
                </div>
                <div>
                  <div style={{ fontSize: "12px", fontWeight: 700 }}>
                    WARDS
                  </div>
                  <div style={{ fontSize: "15.5px", fontWeight: 800, marginTop: "3px" }}>
                    Bed chart and rounds
                  </div>
                </div>
              </div>
            </div>

            <div className="hxp-lp-stage-panel">
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  fontSize: "12px",
                  fontWeight: 700,
                  color: "rgba(255,255,255,0.85)",
                }}
              >
                <span>One patient, every desk</span>
                <span style={{ color: "#A6E89B" }}>Typed once</span>
              </div>

              <div className="hxp-lp-queue-pill">
                <span style={{ fontWeight: 600 }}>1. Check-in and complaint</span>
                <span style={{ color: "#A6E89B", fontWeight: 700 }}>Token given</span>
              </div>
              <div className="hxp-lp-queue-pill">
                <span style={{ fontWeight: 600 }}>2. Doctor, lab and pharmacy</span>
                <span style={{ color: "#A39AF5", fontWeight: 700 }}>Linked</span>
              </div>
              <div className="hxp-lp-queue-pill">
                <span style={{ fontWeight: 600 }}>3. Bill, stock and accounts</span>
                <span style={{ color: "#F3F4E3", fontWeight: 700 }}>Up to date</span>
              </div>
            </div>
          </div>
          </div>
        </section>

        </>}

        {/* What Makes HealthXP Special */}
        {(page === "home" || page === "why") && (
        <section id="highlights" className="hxp-lp-section">
          <div className="hxp-lp-section-panel">
            <div className="hxp-lp-section-head">
              <div>
                <span className="hxp-lp-tag">
                  <HeartPulse size={13} />
                  <span>Built Around Real Hospital Workflows</span>
                </span>
                <h2 className="hxp-lp-h2">Built around how hospitals really work</h2>
                <p className="hxp-lp-sub">
                  Replaces paper registers, spreadsheets and software that do not talk to each other.
                </p>
              </div>
            </div>

            <div className="hxp-lp-diff-grid">
              {SPECIAL_FEATURES.map((item) => {
                const Icon = item.icon;
                return (
                  <article
                    key={item.title}
                    className="hxp-lp-diff-card"
                    style={{ background: item.tone }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "10px",
                      }}
                    >
                      <div
                        className="hxp-lp-circle-icon"
                        style={{
                          background: item.tone === "#FFFFFF" ? "#F3F4F6" : "#FFFFFF",
                        }}
                      >
                        <Icon size={18} color="#161616" />
                      </div>
                      <span
                        style={{
                          fontSize: "12px",
                          fontWeight: 800,
                          letterSpacing: "0.04em",
                          color: "#161616",
                          opacity: 1,
                        }}
                      >
                        {item.tag}
                      </span>
                    </div>

                    <div>
                      <h3
                        style={{
                          margin: "0 0 8px",
                          fontSize: "16.5px",
                          fontWeight: 800,
                          letterSpacing: "-0.02em",
                          color: "#161616",
                        }}
                      >
                        {item.title}
                      </h3>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "13px",
                          lineHeight: 1.55,
                          color: "#2C2C35",
                        }}
                      >
                        {item.desc}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {/* Deep-Dive Interactive Module Spotlight + Directory */}
        {(page === "home" || page === "modules") && (
        <section id="modules" className="hxp-lp-section">
          <div className="hxp-lp-section-panel">
            <div className="hxp-lp-section-head">
              <div>
                <span className="hxp-lp-tag">
                  <Database size={13} />
                  <span>Complete Suite Breakdown</span>
                </span>
                <h2 className="hxp-lp-h2">Every module, one by one</h2>
                <p className="hxp-lp-sub">
                  Pick a module to see what it does, or browse the full list: clinical care,
                  lab, stores, finance, HR and administration.
                </p>
              </div>
            </div>

            {/* Interactive Module Spotlight */}
            <div className="hxp-lp-spotlight">
              <div className="hxp-lp-spotlight-nav" role="tablist" aria-label="Module Suites">
                <div
                  style={{
                    padding: "6px 12px 10px",
                    fontSize: "12px",
                    fontWeight: 700,
                    letterSpacing: "0.06em",
                    color: "rgba(255,255,255,0.5)",
                  }}
                >
                  Core System Suites
                </div>
                {SPOTLIGHT_SUITES.map((suite) => {
                  const Icon = suite.icon;
                  const active = suite.id === activeSuite.id;
                  return (
                    <button
                      key={suite.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveSuiteId(suite.id)}
                      className={`hxp-lp-spotlight-tab ${active ? "is-active" : ""}`}
                    >
                      <span style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                        <Icon size={16} />
                        <span>{suite.label}</span>
                      </span>
                      <ArrowRight size={14} opacity={active ? 1 : 0.45} />
                    </button>
                  );
                })}
              </div>

              <div className="hxp-lp-spotlight-detail" role="tabpanel">
                <div>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "12px",
                      flexWrap: "wrap",
                      marginBottom: "12px",
                    }}
                  >
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "7px",
                        padding: "5px 12px",
                        borderRadius: "999px",
                        background: activeSuite.accent,
                        color: "#161616",
                        fontSize: "12px",
                        fontWeight: 800,
                      }}
                    >
                      <ActiveSuiteIcon size={13} />
                      <span>{activeSuite.badge}</span>
                    </span>

                    <button
                      type="button"
                      onClick={goTryNow}
                      className="hxp-lp-btn hxp-lp-btn--primary"
                      style={{ height: "34px", padding: "0 14px", fontSize: "12px" }}
                    >
                      <span>Try This Module</span>
                      <ArrowUpRight size={14} />
                    </button>
                  </div>

                  <h3
                    style={{
                      margin: "0 0 8px",
                      fontSize: "22px",
                      fontWeight: 800,
                      letterSpacing: "-0.03em",
                      color: "#161616",
                    }}
                  >
                    {activeSuite.headline}
                  </h3>
                  <p
                    style={{
                      margin: "0 0 18px",
                      fontSize: "14px",
                      lineHeight: 1.6,
                      color: "#5C5C68",
                    }}
                  >
                    {activeSuite.description}
                  </p>

                  <div className="hxp-lp-feature-cols">
                    {activeSuite.highlights.map((h) => (
                      <div key={h.title} className="hxp-lp-feature-box">
                        <div
                          style={{
                            fontSize: "13.5px",
                            fontWeight: 700,
                            color: "#161616",
                            marginBottom: "5px",
                          }}
                        >
                          {h.title}
                        </div>
                        <div
                          style={{
                            fontSize: "12.5px",
                            lineHeight: 1.55,
                            color: "#6F6F7B",
                          }}
                        >
                          {h.detail}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                    paddingTop: "12px",
                    borderTop: "1px solid #EAEAEF",
                  }}
                >
                  <span style={{ fontSize: "12px", fontWeight: 700, color: "#6F6F7B" }}>
                    Included screens:
                  </span>
                  {activeSuite.subModules.map((sub) => (
                    <span
                      key={sub}
                      style={{
                        padding: "4px 10px",
                        borderRadius: "999px",
                        background: "#FFFFFF",
                        border: "1px solid #E5E5EA",
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#2C2C35",
                      }}
                    >
                      {sub}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Category Filter + Full Module Directory */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: "12px",
                flexWrap: "wrap",
                marginBottom: "18px",
                marginTop: "28px",
              }}
            >
              <h3
                style={{
                  margin: 0,
                  fontSize: "20px",
                  fontWeight: 800,
                  letterSpacing: "-0.025em",
                }}
              >
                Complete Module Directory
              </h3>

              <div className="hxp-lp-filter-bar" role="group" aria-label="Filter modules">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setSelectedCategory(cat)}
                    className={`hxp-lp-filter-pill ${
                      selectedCategory === cat ? "is-active" : ""
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="hxp-lp-modules-grid">
              {visibleModules.map((mod) => {
                const Icon = mod.icon;
                return (
                  <article key={mod.title} className="hxp-lp-module-card">
                    <div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "10px",
                          marginBottom: "14px",
                        }}
                      >
                        <div
                          className="hxp-lp-circle-icon"
                          style={{ background: mod.tone }}
                        >
                          <Icon size={18} color="#161616" />
                        </div>
                        <span
                          style={{
                            padding: "4px 10px",
                            borderRadius: "999px",
                            background: "#FFFFFF",
                            border: "1px solid #EAEAEF",
                            fontSize: "12px",
                            fontWeight: 700,
                            color: "#5C5C68",
                          }}
                        >
                          {mod.category}
                        </span>
                      </div>

                      <h4
                        style={{
                          margin: "0 0 8px",
                          fontSize: "16.5px",
                          fontWeight: 800,
                          letterSpacing: "-0.02em",
                          color: "#161616",
                        }}
                      >
                        {mod.title}
                      </h4>
                      <p
                        style={{
                          margin: "0 0 14px",
                          fontSize: "13px",
                          lineHeight: 1.55,
                          color: "#6F6F7B",
                        }}
                      >
                        {mod.summary}
                      </p>
                    </div>

                    <ul
                      style={{
                        margin: 0,
                        padding: 0,
                        listStyle: "none",
                        display: "grid",
                        gap: "7px",
                      }}
                    >
                      {mod.capabilities.map((cap) => (
                        <li
                          key={cap}
                          style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "8px",
                            fontSize: "12.5px",
                            lineHeight: 1.45,
                            color: "#2C2C35",
                            fontWeight: 500,
                          }}
                        >
                          <CheckCircle2
                            size={14}
                            color="#16A34A"
                            style={{ marginTop: "2px", flexShrink: 0 }}
                          />
                          <span>{cap}</span>
                        </li>
                      ))}
                    </ul>
                  </article>
                );
              })}
            </div>
          </div>
        </section>
        )}

        {/* End-to-End Hospital Lifecycle */}
        {(page === "home" || page === "how") && (
        <section id="workflow" className="hxp-lp-section">
          <div className="hxp-lp-section-panel">
            <div className="hxp-lp-section-head">
              <div>
                <span className="hxp-lp-tag">
                  <ClipboardCheck size={13} />
                  <span>Connected Hospital Lifecycle</span>
                </span>
                <h2 className="hxp-lp-h2">
                  From check-in to the finished report
                </h2>
                <p className="hxp-lp-sub">
                  Each step updates pharmacy stock, bills, bed occupancy and accounts for you.
                </p>
              </div>
            </div>

            <div className="hxp-lp-flow-grid">
              {CARE_STEPS.map((s) => (
                <div key={s.step} className="hxp-lp-flow-step">
                  <span
                    style={{
                      display: "inline-block",
                      padding: "4px 10px",
                      borderRadius: "999px",
                      background: s.accent,
                      color: "#161616",
                      fontSize: "12px",
                      fontWeight: 800,
                      marginBottom: "12px",
                    }}
                  >
                    STAGE {s.step}
                  </span>
                  <div
                    style={{
                      fontSize: "15px",
                      fontWeight: 800,
                      color: "#161616",
                      marginBottom: "6px",
                    }}
                  >
                    {s.title}
                  </div>
                  <p
                    style={{
                      margin: 0,
                      fontSize: "12.5px",
                      lineHeight: 1.55,
                      color: "#6F6F7B",
                    }}
                  >
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
        )}

        {page === "home" && <>
        {/* ManagerXP Private Limited + Try Now / Sign In CTA */}
        <section id="trial" className="hxp-lp-section">
          <div className="hxp-lp-cta-banner">
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "8px",
                  padding: "6px 12px",
                  borderRadius: "999px",
                  background: "rgba(166, 232, 155, 0.16)",
                  color: "#A6E89B",
                  fontSize: "12px",
                  fontWeight: 700,
                  marginBottom: "14px",
                }}
              >
                <Building2 size={13} />
                <span>Free for 14 days</span>
              </div>

              <h2
                style={{
                  margin: "0 0 12px",
                  fontSize: "clamp(24px, 3vw, 36px)",
                  fontWeight: 800,
                  letterSpacing: "-0.035em",
                  lineHeight: 1.15,
                }}
              >
                Start your hospital on HealthXP. Free for 14 days.
              </h2>

              <p
                style={{
                  margin: "0 0 22px",
                  fontSize: "14.5px",
                  lineHeight: 1.6,
                  color: "rgba(255,255,255,0.72)",
                  maxWidth: "560px",
                }}
              >
                Set up your hospital in two steps, add departments and doctors, and let
                your staff start working straight away.
                </p>

              <div style={{ display: "flex", flexWrap: "wrap", gap: "10px" }}>
                <button
                  type="button"
                  onClick={goSignIn}
                  className="hxp-lp-btn hxp-lp-btn--secondary hxp-lp-btn--lg"
                >
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={goTryNow}
                  className="hxp-lp-btn hxp-lp-btn--green hxp-lp-btn--lg"
                >
                  <span>Start your free trial</span>
                  <ArrowRight size={16} />
                </button>
              </div>
            </div>

            <div style={{ display: "grid", gap: "12px" }}>
              <div
                style={{
                  background: "rgba(255,255,255,0.07)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  borderRadius: "22px",
                  padding: "18px 20px",
                }}
              >
                <div style={{ fontSize: "12px", fontWeight: 700, color: "#A6E89B" }}>
                  INCLUDED IN YOUR FREE TRIAL
                </div>
                <div style={{ fontSize: "17px", fontWeight: 800, marginTop: "4px" }}>
                  Full Clinical &amp; Administrative Workspace
                </div>
                <div
                  style={{
                    marginTop: "10px",
                    display: "grid",
                    gap: "6px",
                    fontSize: "12.5px",
                    color: "rgba(255,255,255,0.78)",
                  }}
                >
                  <div>• Full OPD, IPD, LIS, Pharmacy, Billing &amp; Finance access</div>
                  <div>• Automated welcome emails, expiry bell alerts &amp; OTP recovery</div>
                  <div>• Dedicated My Plan controls &amp; seamless upgrade anytime</div>
                </div>
              </div>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    background: "#A39AF5",
                    color: "#161616",
                    borderRadius: "20px",
                    padding: "16px",
                  }}
                >
                  <FileText size={16} />
                  <div style={{ fontSize: "14px", fontWeight: 800, marginTop: "8px" }}>
                    Custom Print Studio
                  </div>
                  <div style={{ fontSize: "12px", opacity: 1, marginTop: "2px" }}>
                    Lab, Rx, Bills &amp; Discharge
                  </div>
                </div>
                <div
                  style={{
                    background: "#F3F4E3",
                    color: "#161616",
                    borderRadius: "20px",
                    padding: "16px",
                  }}
                >
                  <Utensils size={16} />
                  <div style={{ fontSize: "14px", fontWeight: 800, marginTop: "8px" }}>
                    CSSD &amp; Kitchen
                  </div>
                  <div style={{ fontSize: "12px", opacity: 1, marginTop: "2px" }}>
                    Sterilization &amp; Diets
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        </>}

        {/* Corporate Footer */}
        <footer className="hxp-lp-footer">
          <div className="hxp-lp-footer-top">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div className="hxp-lp-brand-mark" style={{ width: "36px", height: "36px" }}>
                <img src={healthxpLogo} alt="HealthXP" />
              </div>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 800, color: "#161616" }}>HealthXP</div>
                <div style={{ fontSize: "12px", color: "#6F6F7B" }}>
                  Hospital software for OPD, wards, lab, pharmacy and billing
                </div>
              </div>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <button type="button" onClick={goSignIn} className="hxp-lp-btn hxp-lp-btn--secondary">
                <span>Sign In</span>
              </button>
              <button type="button" onClick={goTryNow} className="hxp-lp-btn hxp-lp-btn--primary">
                <span>Try Now</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>

          <nav className="hxp-lp-footer-links" aria-label="Footer">
            {SITE_PAGES.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
            <a href="/privacy">Privacy notice</a>
          </nav>

          <div className="hxp-lp-footer-legal">
            © {new Date().getFullYear()} ManagerXP Private Limited. All rights reserved.
          </div>
        </footer>
      </main>
    </div>
  );
};

export default LandingPage;
