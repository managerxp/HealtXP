import React, { useEffect, useState } from "react";
import { Navigate, Link, useLocation } from "react-router-dom";
import { Flex, Spinner, Text } from "@chakra-ui/react";
import { BedDouble, Check, FlaskConical, Pill, Stethoscope, Users, Wallet } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import healthxpLogo from "../assets/logo/healthxp-mark-light.svg";
import dashboardShot from "../assets/screens/dashboard.webp";
import checkinShot from "../assets/screens/checkin.webp";
import dentalShot from "../assets/screens/dental.webp";
import billingShot from "../assets/screens/billing.webp";
import "./LandingPage.css";
import { FeaturesContent, PricingContent, WhyContent, HowContent } from "./SitePages";
import ContactContent from "./Contact";
import SiteNav from "../components/SiteNav";
import ScrollHero from "../components/ScrollHero";
import WhiteLabel from "./WhiteLabel";

// the Modules page: one department at a time, in the words staff use
const SUITES = [
  { label: "Outpatients", icon: Stethoscope, title: "From check-in to prescription", text: "Reception gives a token. The nurse and doctor work on the same visit.", points: [
    "Choose for each doctor whether patients see the nurse first",
    "Vitals, complaint, diagnosis, tests and prescription on one case sheet",
    "See who is waiting and who has been seen",
    "Print the slip and prescription with your own header",
  ] },
  { label: "Wards and beds", icon: BedDouble, title: "Admission to discharge", text: "Allot a bed, record the rounds and clear the discharge.", points: [
    "Buildings, floors, wards, rooms and beds, with which ones are free",
    "Doctor and nursing notes, vitals and medicines given",
    "Check medicines again at admission, transfer and discharge",
    "Ward, pharmacy, housekeeping and billing clear the patient before the bed is freed",
  ] },
  { label: "Lab", icon: FlaskConical, title: "Order to checked report", text: "The doctor orders a test and the lab follows it through.", points: [
    "Your test list with normal ranges and standard test codes",
    "Sample list with barcode labels",
    "One person enters the result, another checks it",
    "The report goes to the patient's record and prints with your header",
  ] },
  { label: "Pharmacy and stores", icon: Pill, title: "Medicines and supplies", text: "Prescriptions reach the pharmacy and stock reduces as you dispense.", points: [
    "Dispense from the doctor's prescription or a ward request",
    "The stock closest to expiry is used first",
    "Purchase request, approval, order and goods received",
    "Warnings for low stock and near expiry",
  ] },
  { label: "Billing and accounts", icon: Wallet, title: "Bills and books", text: "Bill from your own price list and keep the accounts in the same place.", points: [
    "Quotations, bills and receipts, paid in one way or split",
    "Tax, discounts and insurance rates",
    "Vouchers, day book, cash and bank books",
    "See what is due from patients and to suppliers",
  ] },
  { label: "Staff and support", icon: Users, title: "Your team and services", text: "Staff, pay and the services behind the wards.", points: [
    "Shifts, leave, attendance, salary and payslips",
    "Choose which screens each role or person sees",
    "Sterile supply, kitchen diets and blood bank",
    "Equipment list and upkeep",
  ] },
];

// real screens from our test hospital; the patients are made up
const SCREENS = [
  [dashboardShot, 1366, 1090, "Dashboard", "The day at a glance: visits, money due, beds, lab reports and which doctors are in.", "Dashboard with appointment list, shortcut buttons, waiting counts and doctors online"],
  [checkinShot, 1326, 578, "Reception", "Today's patients and one button to check each in.", "Check-in screen listing four patients, each with a Check In button"],
  [dentalShot, 1286, 490, "Doctor", "A dentist gets a tooth chart and a costed plan. Each speciality gets its own screens.", "Dental screen with a numbered tooth chart and a treatment plan"],
  [billingShot, 1150, 514, "Billing", "Find the patient, add the service, take cash, UPI or card.", "New bill window with a patient search and payment choices"],
];

const SITE_PAGES = [
  ["/why", "Why HealthXP"],
  ["/modules", "Modules"],
  ["/#how-it-works", "How it works"],
  ["/features", "Features"],
  ["/pricing", "Pricing"],
  ["/contact", "Contact us"],
];

const LandingPage = ({ page = "home" }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const [open, setOpen] = useState(0);

  // a link such as /#how-it-works goes to that section, also when clicked again; other pages start at the top
  const { hash, key } = useLocation();
  useEffect(() => {
    const target = hash && document.getElementById(hash.slice(1));
    if (target) target.scrollIntoView(); else window.scrollTo(0, 0);
  }, [page, hash, key, loading]);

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

  const suite = SUITES[open];
  const trial = <Link className="hxp-lp-btn hxp-lp-btn--primary" to="/login?mode=signup">Start free trial</Link>;

  return (
    <div className="hxp-lp">
      <SiteNav pages={SITE_PAGES} over={page === "home"} />

      {page === "home" && <ScrollHero />}

      <main id="top" className="hxp-lp-wrap">
        {page === "features" && <FeaturesContent />}
        {page === "pricing" && <PricingContent />}
        {page === "why" && <WhyContent />}
        {page === "contact" && <ContactContent />}

        {page === "modules" && (
          <section className="hxp-lp-section">
            <div className="hxp-lp-section-panel">
              <div className="hxp-lp-section-head"><div>
                <h1 className="hxp-lp-h2">What each department does</h1>
                <p className="hxp-lp-sub">Pick a department. The <Link to="/features">full list is on Features</Link>.</p>
              </div></div>
              <div className="hxp-lp-spotlight">
                <div className="hxp-lp-spotlight-nav" role="tablist" aria-label="Departments">
                  {SUITES.map(({ label, icon: Icon }, i) => (
                    <button key={label} type="button" role="tab" aria-selected={i === open} onClick={() => setOpen(i)} className={`hxp-lp-spotlight-tab ${i === open ? "is-active" : ""}`}>
                      <span style={{ display: "flex", alignItems: "center", gap: "10px" }}><Icon size={16} aria-hidden="true" />{label}</span>
                    </button>
                  ))}
                </div>
                <div className="hxp-lp-spotlight-detail lp-suite" role="tabpanel" key={open}>
                  <h2>{suite.title}</h2>
                  <p>{suite.text}</p>
                  <ul>{suite.points.map((point) => <li key={point}><Check size={18} aria-hidden="true" />{point}</li>)}</ul>
                </div>
              </div>
            </div>
          </section>
        )}

        {page === "home" && (
          <>
            <section className="lp-screens" aria-labelledby="screens-title">
              <h2 id="screens-title">What your staff will see</h2>
              {SCREENS.map(([src, width, height, role, text, alt]) => (
                <figure key={role}>
                  <img src={src} width={width} height={height} alt={alt} loading="lazy" />
                  <figcaption><b>{role}</b>{text}</figcaption>
                </figure>
              ))}
              <p>Screens from our test hospital, with made-up patients. <Link to="/modules">See the other departments</Link>.</p>
            </section>

            <HowContent />

            <section className="lp-price" aria-labelledby="price-title">
              <h2 id="price-title">One price for the whole team</h2>
              <p>It follows the number of doctors. Nurses, reception and other staff are free.</p>
              <Link className="hxp-lp-btn hxp-lp-btn--secondary" to="/pricing">See your price</Link>
            </section>

            <WhiteLabel />

            <section className="hxp-lp-section">
              <div className="hxp-lp-cta-banner lp-cta">
                <h2>Start your hospital on HealthXP</h2>
                <p>Free for 14 days. Add your departments and doctors, and your staff can start.</p>
                <div>
                  <Link className="hxp-lp-btn hxp-lp-btn--green hxp-lp-btn--lg" to="/login?mode=signup">Start free trial</Link>
                  <Link to="/contact">Or talk to us first</Link>
                </div>
              </div>
            </section>
          </>
        )}

        <footer className="hxp-lp-footer">
          <div className="hxp-lp-footer-top">
            <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
              <div className="hxp-lp-brand-mark" style={{ width: "36px", height: "36px" }}>
                <img src={healthxpLogo} alt="HealthXP" />
              </div>
              <div>
                <div style={{ fontSize: "14px", fontWeight: 800, color: "#161616" }}>HealthXP</div>
                <div style={{ fontSize: "12px", color: "#6F6F7B" }}>Hospital software for OPD, wards, lab, pharmacy and billing</div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
              <Link className="hxp-lp-btn hxp-lp-btn--secondary" to="/login">Sign in</Link>
              {trial}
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
