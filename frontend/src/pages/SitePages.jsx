// The Why, How it works, Features and Pricing pages of the website. Header and footer come from LandingPage, so they match the home page.
// Prices and what each plan includes come from the super admin's plans (/public-plans).
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BedDouble, Boxes, Check, FlaskConical, Pill, ShieldCheck, Stethoscope, Users, Wallet } from "lucide-react";
import { api } from "../utils/api";
import TeamPricing from "./TeamPricing";
import WhiteLabel from "./WhiteLabel";

const CONTACT = "/contact?about=pricing";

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
  ["Are the prices with GST?", "Yes. Every price shown includes GST."],
];

// extra branch, per year: [branches, clinic price, hospital price]. Same prices as backend/utils/branches.js.
const BRANCHES = [[1, 9999, 27999], [2, 18999, 52999], [3, 26999, 74999]];

// outside India: the same card in US dollars. No online payment there, they contact us.
function WorldPrices() {
  return (
    <>
      <TeamPricing world contact={CONTACT} />
      <div className="lp-addons tp-more">
        <header><h3>Only if you need more</h3><p><strong>In the United States? Please contact us before signing up.</strong> WhatsApp messaging is not offered there.</p><p>Prices exclude local taxes. Ask us about the currency, tax and data protection rules for your country before you sign up.</p></header>
        <article>
          <h4>WhatsApp messages</h4>
          <p>Priced by country. Ask us for the price in yours. Not offered in the United States.</p>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Ask us</a>
        </article>
        <article className="lp-branches">
          <h4>Extra branches</h4>
          <p>One plan, many sites. Charged once a year, for each branch.</p>
          <ul><li><span>Clinic branch</span><strong>$299<small> a year</small></strong></li><li><span>Hospital branch</span><strong>$899<small> a year</small></strong></li></ul>
        </article>
      </div>
    </>
  );
}

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function Pricing({ world }) {
  const [data, setData] = useState(null), [failed, setFailed] = useState(false);
  useEffect(() => { api.get("/public-plans").then((r) => setData(r.data)).catch(() => setFailed(true)); }, []);
  if (world) return <WorldPrices />;
  if (failed) return <p className="lp-note">Prices could not be loaded just now. <a href={CONTACT}>Ask us for them</a>.</p>;
  if (!data) return <p className="lp-note">Loading prices…</p>;

  const monthlyPlan = data.plans.find((p) => p.plan_code === "TEAM_M"), yearlyPlan = data.plans.find((p) => p.plan_code === "TEAM_Y");

  return (
    <>
      {monthlyPlan && yearlyPlan
        ? <TeamPricing monthlyPlan={monthlyPlan} yearlyPlan={yearlyPlan} contact={CONTACT} />
        : <p className="lp-note"><a href={CONTACT}>Ask us for the price</a>.</p>}

      <div className="lp-addons tp-more">
        <header><h3>Only if you need more</h3><p>Every year clinics get 1,000 free WhatsApp messages and hospitals 2,500.</p></header>
        <article>
          <h4>More WhatsApp messages</h4>
          <p>After your free ones. Bought credits do not expire.</p>
          <ul>{(data.packs || []).map((p) => <li key={p.code}><span>{p.credits.toLocaleString("en-IN")} credits</span><strong>{rupees(p.price)}</strong><em>₹{(p.price / p.credits).toFixed(2)} each</em></li>)}</ul>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Need more? Ask us</a>
        </article>
        <article className="lp-branches">
          <h4>Extra branches</h4>
          <p>Run more than one location from one sign-in, on one plan. Charged once a year.</p>
          <table>
            <thead><tr><th scope="col">Extra branches</th><th scope="col">Clinic, a year</th><th scope="col">Hospital, a year</th></tr></thead>
            <tbody>
              {BRANCHES.map(([n, ...prices]) => (
                <tr key={n}>
                  <th scope="row">{n} branch{n > 1 ? "es" : ""}</th>
                  {prices.map((price, i) => {
                    const save = n * BRANCHES[0][i + 1] - price;
                    return <td key={i}><strong>{rupees(price)}</strong>{save > 0 && <em>Save {rupees(save)}</em>}</td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Ask us about branches</a>
        </article>
      </div>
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

// [the problem, what HealthXP does about it, why that matters to you]
const REASONS = [
  ["The same patient is typed again at every desk", "The patient is registered once and gets one number. The nurse, doctor, lab, pharmacy and billing counter all open the same record.", "Less typing, fewer wrong names and no lost papers."],
  ["Patients wait without knowing their turn", "Check-in gives a token for the doctor. A waiting-room TV shows who is next, and patients can follow the queue on their phone.", "Fewer people asking at the desk."],
  ["Things get used but not billed", "Consultation, lab tests, medicines and procedures are picked from your own price list, and the bill is made from them.", "You see what was billed, paid and still due."],
  ["Medicine stock runs out or expires", "Dispensing takes from the stock by batch and expiry date, and purchases add to it.", "You know what to reorder and what is about to expire."],
  ["Every clinic works differently", "Choose a clinic or a hospital menu and your speciality. Set for each doctor whether patients see the nurse first.", "Staff see only the screens they need, so there is less to learn."],
  ["Patient records must stay private", "Each person signs in with their own login and sees only their role's screens. Two-step sign-in and a record of who saw what are built in.", "You can check who opened a record."],
  ["Software costs grow with every user", "Plans are sized by the number of doctors. Nurses, reception and other staff are free.", "Give every desk its own login without extra cost."],
];

const STARTING = [
  ["Sign up", "Choose clinic or hospital and your speciality. The free trial is 14 days."],
  ["Add your people", "Add departments, doctors and staff. Each person gets their own login."],
  ["Set fees and prices", "Set each doctor's consultation fee and the prices of your services."],
  ["Set doctor times", "Needed for online booking: create them under Doctor Shifts."],
  ["Bring in old patients", "Upload them from a spreadsheet, so reception finds them on day one."],
  ["Start your day", "A checklist on the Go-live screen shows what is still missing."],
];

const VISIT = [
  ["Register", "The patient is added once and gets one number."],
  ["Check in", "Reception gives a token. The nurse records vitals if that doctor wants it."],
  ["Consult", "The doctor writes the case sheet, orders tests and prescribes."],
  ["Lab, pharmacy or ward", "Tests are reported, medicines dispensed, or a bed allotted."],
  ["Bill", "The bill is made from your price list and recorded in the accounts."],
];

const trial = <p style={{ margin: "20px 0 0" }}><Link className="hxp-lp-btn hxp-lp-btn--primary" to="/login?mode=signup">Start free trial</Link></p>;

export function WhyContent() {
  return (
    <Panel title="Why choose HealthXP" sub="The everyday problems of a clinic or hospital, what HealthXP does about each one, and why it matters.">
      <ul className="lp-rows">
        {REASONS.map(([problem, does, why]) => <li key={problem}><h3>{problem}</h3><p>{does} {why}</p></li>)}
      </ul>
      {trial}
    </Panel>
  );
}

export function HowContent({ home }) {
  return (
    <Panel title="How to get started" sub="From sign-up to your first patient, then what happens at each visit.">
      <div className="lp-how">
        {[["Setting up", STARTING], ["Then, for each visit", VISIT]].map(([heading, steps]) => (
          <div key={heading}>
            <h2 className="lp-then">{heading}</h2>
            <ol className="lp-line">{steps.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
          </div>
        ))}
      </div>
      {!home && trial}
    </Panel>
  );
}

export function FeaturesContent() {
  return (
    <>
      <Panel title="Everything HealthXP does" sub="What you see depends on your plan and on each person's role.">
        <ul className="lp-cols">
          {MODULES.map(({ icon: Icon, title, items }) => <li key={title}><Icon size={22} aria-hidden="true" /><h3>{title}</h3>{ticks(items)}</li>)}
        </ul>
      </Panel>
      <Panel title="Made for your speciality" sub="Choose it when you sign up. A single-speciality clinic sees only the screens it needs.">
        <ul className="lp-rows lp-two">{SPECIALITIES.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
      </Panel>
      <Panel title="Your patients book from their phone">{ticks(PATIENTS)}</Panel>
      <Panel title="Paid your way">{ticks(["Pay at the hospital, always available", "Your own Razorpay, marked paid by itself", "Your own UPI ID or bank payment page, checked at the desk", "Refunds approved by your administrator"])}</Panel>
      <Panel title="One branch or many" sub="Switch between your clinics from one sign-in, see today's numbers for each branch side by side, and share doctors across them without double booking." />
    </>
  );
}

export function PricingContent() {
  // start on the visitor's likely region, from the computer's time zone; the switch changes it
  const [world, setWorld] = useState(() => !/Asia\/(Kolkata|Calcutta)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone));
  // the GST and Indian payment answers are only true for India
  const questions = world ? QUESTIONS.filter(([q]) => !/GST|patient payments/.test(q)) : QUESTIONS;
  return (
    <>
      <Panel title="Simple pricing" sub={`One plan with everything in it. The price follows the number of doctors.${world ? " Prices are in US dollars." : ""}`}>
        <div className="lp-toggle" role="radiogroup" aria-label="Where you are" style={{ marginRight: 12 }}>
          {[[false, "India"], [true, "Rest of the world"]].map(([value, label]) => (
            <button key={label} type="button" role="radio" aria-checked={world === value} onClick={() => setWorld(value)}>{label}</button>
          ))}
        </div>
        <Pricing world={world} />
      </Panel>
      <WhiteLabel />
      <Panel title="Questions">{questions.map(([q, a]) => <details className="lp-q" key={q}><summary>{q}</summary><p>{a}</p></details>)}</Panel>
    </>
  );
}
