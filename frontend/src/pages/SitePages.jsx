// The Features and Pricing pages of the website. Header and footer come from LandingPage, so they match the home page.
// Prices and what each plan includes come from the super admin's plans (/public-plans).
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BedDouble, Boxes, Check, FlaskConical, Minus, Pill, ShieldCheck, Stethoscope, Users, Wallet } from "lucide-react";
import { api } from "../utils/api";

const CONTACT = "mailto:support@managerxp.com?subject=HealthXP";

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
          <Link className="hxp-lp-btn hxp-lp-btn--secondary" to="/login?mode=signup">Start free trial</Link>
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
          <Link className="hxp-lp-btn hxp-lp-btn--primary" to="/login?mode=signup">Start free trial</Link>
        </article>

        <article className="lp-plan">
          <h3>Enterprise</h3>
          <p>For large hospitals and groups with 15 or more doctors</p>
          <div className="lp-price">From {rupees(30000)}<span> a month</span></div>
          <p className="lp-small">Yearly contract</p>
          <ul>{["Everything in Hospital", "Several branches", "99.5% uptime agreement", "Named account manager", "Priority phone and WhatsApp support", "Data migration and staff training", "FHIR and HL7 connections"].map(tick)}</ul>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Talk to us</a>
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

const Panel = ({ title, sub, children }) => (
  <section className="hxp-lp-section">
    <div className="hxp-lp-section-panel">
      <div className="hxp-lp-section-head"><div><h2 className="hxp-lp-h2">{title}</h2>{sub && <p className="hxp-lp-sub">{sub}</p>}</div></div>
      {children}
    </div>
  </section>
);
const ticks = (items) => <ul className="lp-ticks">{items.map((i) => <li key={i}><Check size={16} aria-hidden="true" />{i}</li>)}</ul>;

export function FeaturesContent() {
  return (
    <>
      <Panel title="Everything HealthXP does" sub="What you see depends on your plan and on each person's role.">
        <ul className="lp-grid">
          {MODULES.map(({ icon: Icon, title, items }) => <li key={title}><Icon size={22} aria-hidden="true" /><h3>{title}</h3>{ticks(items)}</li>)}
        </ul>
      </Panel>
      <Panel title="Made for your speciality" sub="Choose it when you sign up. A single-speciality clinic sees only the screens it needs.">
        <ul className="lp-grid">{SPECIALITIES.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
      </Panel>
      <Panel title="Your patients book from their phone">{ticks(PATIENTS)}</Panel>
      <Panel title="Paid your way">{ticks(["Pay at the hospital, always available", "Your own Razorpay, marked paid by itself", "Your own UPI ID or bank payment page, checked at the desk", "Refunds approved by your administrator"])}</Panel>
      <Panel title="One branch or many" sub="Switch between your clinics from one sign-in, see today's numbers for each branch side by side, and share doctors across them without double booking." />
    </>
  );
}

export function PricingContent() {
  return (
    <>
      <Panel title="Pricing by the number of doctors" sub="Nurses, reception and other staff are free. Prices are before GST."><Pricing /></Panel>
      <Panel title="Questions">{QUESTIONS.map(([q, a]) => <details className="lp-q" key={q}><summary>{q}</summary><p>{a}</p></details>)}</Panel>
    </>
  );
}
