import React, { useEffect, useState } from "react";
import { Navigate, Link } from "react-router-dom";
import {
  ArrowRight, BedDouble, Boxes, Building2, CalendarCheck, Check, FlaskConical, Minus, Pill, ShieldCheck,
  Smartphone, Stethoscope, Users, Wallet,
} from "lucide-react";
import ThemeToggle from "../components/ui/ThemeToggle";
import { useAuth } from "../context/AuthContext";
import { api } from "../utils/api";
import logo from "../assets/logo/healthxp-mark-light.svg";
import "./LandingPage.css";

// Only what the product really does goes on this page. Prices and what each plan includes come from the
// super admin's plans (/public-plans), so changing a plan changes the website.
const CONTACT = "mailto:support@managerxp.com?subject=HealthXP";

const JOURNEY = [
  ["Patient books online", "Picks a doctor and a time, sees the fee, pays now or at the hospital."],
  ["Front desk checks in", "A token is given and the patient appears in the right queue."],
  ["Nurse and doctor", "Vitals, case sheet and prescription on one record."],
  ["Lab and pharmacy", "Orders arrive by themselves; reports go back to the doctor."],
  ["Bill and accounts", "One bill, any way of paying, entered in the books."],
];

const SPECIALITIES = [
  ["Dental", "Drawn tooth chart, chair calendar, priced quotation, sittings and signed consent."],
  ["Eye", "Eye examination records and an optical shop."],
  ["Gynaecology and obstetrics", "Pregnancy care across visits."],
  ["Paediatrics", "Child health and growth records."],
  ["Fertility and IVF", "Cycle records for fertility treatment."],
  ["Diabetology", "Sugar follow-up over time."],
  ["Psychiatry", "Private session records and assessments."],
  ["Ayurveda", "Consultation with an Ayurveda pharmacy."],
  ["Orthopaedics, skin and more", "Ready-made forms you can change or add to."],
  ["General and multi-speciality", "Every department in one place."],
];

const MODULES = [
  { icon: Stethoscope, title: "Outpatients", items: ["Check-in and tokens", "Waiting-room TV", "Nurse vitals and triage", "Doctor case sheet and prescription", "Drug interaction and allergy warnings", "Video visits"] },
  { icon: BedDouble, title: "Wards and theatre", items: ["Admission and bed chart", "Doctor and nursing rounds", "Discharge summary and clearance", "Surgery orders and safety checklist", "Anaesthesia check, recovery, implants", "Emergency and triage"] },
  { icon: FlaskConical, title: "Lab and radiology", items: ["Test list and sample collection", "Barcode labels", "Result entry and verification", "Scan reports with a second-doctor check", "DICOM image viewer", "Alerts for urgent results"] },
  { icon: Pill, title: "Pharmacy", items: ["Dispensing from the prescription", "Batch and expiry control", "Returns", "Pharmacy reports"] },
  { icon: Wallet, title: "Billing and accounts", items: ["Bills, quotations and discounts", "Tax settings", "Insurance and TPA claims", "Vouchers, day book and ledgers", "Payables and receivables"] },
  { icon: Boxes, title: "Stores and equipment", items: ["Purchase requests, orders and approvals", "Goods receipt and stock", "Store transfers", "Equipment upkeep and depreciation", "Sterile supply (CSSD)", "Blood bank, diet and kitchen"] },
  { icon: Users, title: "Staff", items: ["Doctor shifts and rosters", "Attendance and leave", "Salary, payslips and TDS", "Appraisals", "Each role sees only its own screens"] },
  { icon: ShieldCheck, title: "Safety and records", items: ["Two-step sign-in", "Record of who saw what", "Safety and incident registers", "Scheduled backups", "FHIR and HL7 connections", "Your own print layouts"] },
];

const PATIENTS = [
  "A booking page for your clinic or hospital, with doctors, fees and open times",
  "Sign in with a code on WhatsApp, no password",
  "Reports, prescriptions, discharge summaries and bills",
  "Move or cancel a booking, add family members",
  "Appointment reminders on WhatsApp",
];

const START = [
  ["Sign up", "Choose clinic or hospital and your speciality. Departments, roles and lists are filled in to start with."],
  ["Add your people", "Add doctors and staff. Each gets their own sign-in."],
  ["Set your fees", "Enter each doctor's consultation fee and the first-visit fee in the go-live checklist."],
  ["Choose how you are paid", "Pay at the hospital works from day one. Add your own Razorpay, UPI ID or bank page when you like."],
  ["Open", "Bring in old patients from a spreadsheet and hand each team its one-page guide."],
];

const QUESTIONS = [
  ["Is there a free trial?", "Yes, 14 days, once per hospital."],
  ["Who counts as a doctor?", "Active staff with the role Doctor, Consultant Doctor or Visiting Doctor. Nurses, reception and other staff are free."],
  ["What if we add a doctor later?", "You are asked to add a seat, charged only for the days left. Patient records are never locked."],
  ["Do patient payments come through HealthXP?", "No. They go to your own Razorpay, UPI ID or bank account, or you take them at the desk."],
  ["We have more than one branch.", "You can switch between your clinics from one sign-in, see them side by side, and a doctor cannot be booked in two places at once."],
  ["Are the prices with GST?", "No. GST is added on top."],
];

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function Pricing() {
  const [data, setData] = useState(null), [failed, setFailed] = useState(false), [yearly, setYearly] = useState(true);
  useEffect(() => { api.get("/public-plans").then((r) => setData(r.data)).catch(() => setFailed(true)); }, []);
  if (failed) return <p className="lp-note">Prices could not be loaded just now. <a href={CONTACT}>Ask us for them</a>.</p>;
  if (!data) return <p className="lp-note">Loading prices…</p>;

  const plan = (code) => data.plans.find((p) => p.plan_code === `${code}_${yearly ? "Y" : "M"}`);
  const perMonth = (amount) => (yearly ? amount / 12 : amount);
  const clinic = plan("CLINIC"), starter = plan("HOSP_STARTER"), growth = plan("HOSP_GROWTH");
  const included = (p) => data.features.filter((f) => p && !p.excluded_features.includes(f.key));
  const limit = (p) => (p?.max_departments ? `Up to ${p.max_departments} departments` : "Any number of departments");
  const tick = (text) => <li key={text}><Check size={16} aria-hidden="true" />{text}</li>;

  return (
    <>
      <div className="lp-toggle" role="radiogroup" aria-label="Billing period">
        {[[false, "Monthly"], [true, "Yearly, you save"]].map(([value, label]) => (
          <button key={label} type="button" role="radio" aria-checked={yearly === value} onClick={() => setYearly(value)}>{label}</button>
        ))}
      </div>
      <div className="lp-plans">
        <article className="lp-plan">
          <h3>Clinic</h3>
          <p>For clinics and small practices</p>
          {clinic ? <>
            <div className="lp-price">{rupees(perMonth(clinic.price))}<span> per doctor a month</span></div>
            <p className="lp-small">{yearly ? `${rupees(clinic.price)} per doctor, paid once a year` : "Paid monthly"}</p>
            <ul>{[limit(clinic), "Patients, appointments and billing", "Online booking and patient portal", ...included(clinic).map((f) => f.label)].map(tick)}</ul>
          </> : <p className="lp-small">Ask us for the clinic price.</p>}
          <Link className="lp-btn lp-btn--line" to="/login?mode=signup">Start free trial</Link>
        </article>

        <article className="lp-plan lp-plan--main">
          <h3>Hospital</h3>
          <p>For hospitals with beds and several departments</p>
          {starter ? <>
            <div className="lp-price">{rupees(perMonth(starter.price))}<span> a month</span></div>
            <p className="lp-small">Includes {starter.included_doctors} doctors, then {rupees(perMonth(starter.extra_doctor_price))} a month for each extra doctor</p>
            {growth && <p className="lp-tier"><strong>Growth: {rupees(perMonth(growth.price))} a month</strong> for {growth.included_doctors} doctors, then {rupees(perMonth(growth.extra_doctor_price))} each</p>}
            <ul>{["Everything in Clinic", ...(limit(starter) === limit(clinic) ? [] : [limit(starter)]), ...included(starter).filter((f) => clinic?.excluded_features.includes(f.key)).map((f) => f.label)].map(tick)}</ul>
          </> : <p className="lp-small">Ask us for the hospital price.</p>}
          <Link className="lp-btn" to="/login?mode=signup">Start free trial</Link>
        </article>

        <article className="lp-plan">
          <h3>Enterprise</h3>
          <p>For large hospitals and groups with 15 or more doctors</p>
          <div className="lp-price">From {rupees(30000)}<span> a month</span></div>
          <p className="lp-small">Yearly contract</p>
          <ul>{["Everything in Hospital", "Several branches", "99.5% uptime agreement", "Named account manager", "Priority phone and WhatsApp support", "Data migration and staff training", "FHIR and HL7 connections"].map(tick)}</ul>
          <a className="lp-btn lp-btn--line" href={CONTACT}>Talk to us</a>
        </article>
      </div>

      {clinic && starter && (
        <details className="lp-compare">
          <summary>Compare what each plan includes</summary>
          <div style={{ overflowX: "auto" }}>
            <table>
              <thead><tr><th scope="col">Part of HealthXP</th><th scope="col">Clinic</th><th scope="col">Hospital</th></tr></thead>
              <tbody>
                {data.features.map((f) => (
                  <tr key={f.key}>
                    <th scope="row">{f.label}</th>
                    {[clinic, starter].map((p, i) => <td key={i}>{p.excluded_features.includes(f.key) ? <Minus size={16} aria-label="Not included" /> : <Check size={16} aria-label="Included" />}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </>
  );
}

export default function LandingPage() {
  const { isAuthenticated, user, loading } = useAuth();
  if (loading) return <div className="lp lp-wait" role="status">Loading HealthXP…</div>;
  if (isAuthenticated) {
    if (user?.role?.toLowerCase() === "super admin") return <Navigate to="/admin-dashboard" replace />;
    return <Navigate to={user?.has_active_subscription === false ? "/select-plan" : "/dashboard"} replace />;
  }
  const nav = [["#specialities", "Specialities"], ["#modules", "Features"], ["#patients", "For patients"], ["#pricing", "Pricing"], ["#questions", "Questions"]];
  const brand = <a href="#top" className="lp-brand"><img src={logo} alt="" /><span>HealthXP<small>Powered by ManagerXP</small></span></a>;

  return (
    <div className="lp" id="top">
      <header className="lp-header">
        <div className="lp-wrap lp-bar">
          {brand}
          <nav aria-label="Primary">{nav.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
          <div className="lp-actions">
            <ThemeToggle />
            <Link className="lp-btn lp-btn--line" to="/login">Sign in</Link>
            <Link className="lp-btn lp-hide-small" to="/login?mode=signup">Try now</Link>
          </div>
        </div>
      </header>

      <main>
        <section className="lp-wrap lp-hero">
          <div>
            <h1>Run your clinic or hospital from one screen.</h1>
            <p>Appointments, outpatients, wards, lab, pharmacy, billing, stores, staff and accounts share one patient record, so nothing is typed twice.</p>
            <div className="lp-actions">
              <Link className="lp-btn lp-btn--big" to="/login?mode=signup">Start your 14-day free trial <ArrowRight size={18} aria-hidden="true" /></Link>
              <a className="lp-btn lp-btn--line lp-btn--big" href="#pricing">See pricing</a>
            </div>
          </div>
          <ol className="lp-journey" aria-label="One patient visit">
            {JOURNEY.map(([title, text]) => <li key={title}><strong>{title}</strong><span>{text}</span></li>)}
          </ol>
        </section>

        <section id="specialities" className="lp-band">
          <div className="lp-wrap">
            <h2>Made for your speciality</h2>
            <p className="lp-lead">Choose it when you sign up. A single-speciality clinic sees only the screens it needs.</p>
            <ul className="lp-grid lp-grid--tight">{SPECIALITIES.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
          </div>
        </section>

        <section id="modules" className="lp-wrap">
          <h2>Everything the hospital does</h2>
          <p className="lp-lead">What you see depends on your plan and on each person's role.</p>
          <ul className="lp-grid">
            {MODULES.map(({ icon: Icon, title, items }) => (
              <li key={title}><Icon size={22} aria-hidden="true" /><h3>{title}</h3><ul>{items.map((i) => <li key={i}>{i}</li>)}</ul></li>
            ))}
          </ul>
        </section>

        <section id="patients" className="lp-band">
          <div className="lp-wrap lp-split">
            <div>
              <Smartphone size={26} aria-hidden="true" />
              <h2>Your patients book from their phone</h2>
              <ul className="lp-ticks">{PATIENTS.map((p) => <li key={p}><Check size={18} aria-hidden="true" />{p}</li>)}</ul>
            </div>
            <div className="lp-card">
              <Wallet size={22} aria-hidden="true" />
              <h3>Paid your way</h3>
              <ul className="lp-ticks">
                {["Pay at the hospital, always available", "Your own Razorpay, marked paid by itself", "Your own UPI ID or bank payment page, checked at the desk", "Refunds approved by your administrator"].map((p) => <li key={p}><Check size={18} aria-hidden="true" />{p}</li>)}
              </ul>
            </div>
          </div>
        </section>

        <section className="lp-wrap">
          <Building2 size={26} aria-hidden="true" />
          <h2>One branch or many</h2>
          <p className="lp-lead">Switch between your clinics from one sign-in, see today's numbers for each branch side by side, and share doctors across them without double booking.</p>
        </section>

        <section className="lp-band">
          <div className="lp-wrap">
            <CalendarCheck size={26} aria-hidden="true" />
            <h2>How you get started</h2>
            <ol className="lp-grid lp-grid--steps">{START.map(([title, text], i) => <li key={title}><b>{i + 1}</b><h3>{title}</h3><p>{text}</p></li>)}</ol>
          </div>
        </section>

        <section id="pricing" className="lp-wrap">
          <h2>Pricing by the number of doctors</h2>
          <p className="lp-lead">Nurses, reception and other staff are free. Prices are before GST.</p>
          <Pricing />
        </section>

        <section id="questions" className="lp-wrap lp-questions">
          <h2>Questions</h2>
          {QUESTIONS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}
        </section>

        <section className="lp-wrap">
          <div className="lp-cta">
            <h2>Try it with your own hospital</h2>
            <p>14 days free. Sign up takes two steps.</p>
            <div className="lp-actions">
              <Link className="lp-btn lp-btn--light lp-btn--big" to="/login?mode=signup">Start free trial</Link>
              <a className="lp-btn lp-btn--ghost lp-btn--big" href={CONTACT}>Talk to us</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap lp-foot">
          <div>{brand}<p>Hospital and clinic software by ManagerXP Private Limited.</p></div>
          <nav aria-label="Product"><strong>Product</strong>{nav.map(([href, label]) => <a key={href} href={href}>{label}</a>)}</nav>
          <nav aria-label="Account"><strong>Account</strong><Link to="/login">Sign in</Link><Link to="/login?mode=signup">Try now</Link><Link to="/patient-login">Patient sign-in</Link></nav>
          <nav aria-label="Company"><strong>Company</strong><a href={CONTACT}>Contact us</a><Link to="/privacy">Privacy notice</Link></nav>
        </div>
        <div className="lp-wrap lp-legal">© {new Date().getFullYear()} ManagerXP Private Limited. All rights reserved.</div>
      </footer>
    </div>
  );
}
