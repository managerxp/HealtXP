// The Features and Pricing pages, and the home page sections for getting started and questions, of the website. Header and footer come from LandingPage, so they match the home page.
// Prices and what each plan includes come from the super admin's plans (/public-plans).
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check } from "lucide-react";
import { api } from "../utils/api";
import { COUNTRIES, countryFor, localMoney } from "../utils/teamPrice";
import TeamPricing from "./TeamPricing";
import WhiteLabel from "./WhiteLabel";
import consult from "../assets/screens/consult.webp";
import ward from "../assets/screens/ward.webp";
import billing from "../assets/screens/billing.webp";

const CONTACT = "/contact?about=pricing";

const SPECIALITIES = [
  ["Dental", "Drawn tooth chart, chair calendar, priced quotation, sittings and signed consent."],
  ["Ophthalmology (eye)", "Eye examination records and an optical shop."],
  ["Gynaecology and obstetrics", "Pregnancy care across visits."],
  ["Paediatrics", "Vaccination schedule, growth and child health records."],
  ["Fertility and IVF", "Cycle records for fertility treatment."],
  ["Diabetology", "Sugar follow-up over time."],
  ["Psychiatry", "Private session records and assessments."],
  ["Ayurveda", "Consultation with an Ayurveda pharmacy."],
  ["Orthopaedics", "Bone and joint history form, with a 3D knee and spine to explain."],
  ["Dermatology", "Skin history form, with 3D skin to explain."],
  ["Cardiology", "Heart history form, with a beating 3D heart to explain."],
  ["Neurology", "Nerve and brain history form, with a 3D brain to explain."],
  ["ENT", "Ear, nose and throat history form, with a 3D ear to explain."],
  ["Gastroenterology", "Stomach, bowel and liver history form."],
  ["Pulmonology", "Lung and breathing history form."],
  ["Urology", "Kidney, bladder and prostate history form."],
  ["Oncology", "Cancer history form, with past treatment noted."],
  ["General medicine", "Consultation, prescription and lab tests for every patient."],
];

export const MODULES = [
  { title: "Outpatients", items: ["Check-in and tokens", "Waiting-room TV", "Nurse vitals and triage", "Doctor case sheet and prescription", "Drug interaction and allergy warnings", "Video visits"] },
  { title: "Wards and theatre", items: ["Admission and bed chart", "Doctor and nursing rounds", "Discharge summary and clearance", "Medicines checked at admission, transfer and discharge", "Surgery orders and safety checklist", "Anaesthesia check, recovery, implants", "Emergency and triage"] },
  { title: "Lab and radiology", items: ["Test list and sample collection", "Barcode labels", "Result entry and verification", "Scan reports with a second-doctor check", "DICOM image viewer", "Alerts for urgent results"] },
  { title: "Pharmacy", items: ["Dispensing from the prescription", "Batch and expiry control", "Stock closest to expiry used first", "Low-stock warnings", "Returns", "Pharmacy reports"] },
  { title: "Billing and accounts", items: ["Bills, quotations and discounts", "Tax settings", "Insurance and TPA claims", "Vouchers, day book and ledgers", "Payables and receivables"] },
  { title: "Stores and equipment", items: ["Purchase requests, orders and approvals", "Goods receipt and stock", "Store transfers", "Equipment upkeep and depreciation", "Sterile supply (CSSD)", "Blood bank, diet and kitchen"] },
  { title: "Staff", items: ["Doctor shifts and rosters", "Attendance and leave", "Salary, payslips and TDS", "Appraisals", "Each role sees only its own screens"] },
  { title: "Safety and records", items: ["Two-step sign-in", "Record of who saw what", "Safety and incident registers", "Scheduled backups", "FHIR and HL7 connections", "Your own print layouts"] },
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

// outside India: the same card in the country's own money. No online payment there, they contact us.
function WorldPrices({ country }) {
  const us = country.id === "us", [clinic, hospital] = country.branch.map((n) => localMoney(country, n));
  return (
    <>
      <TeamPricing abroad={country} contact={CONTACT} />
      <div className="lp-addons tp-more">
        <header><h3>Only if you need more</h3>{us && <p><strong>Please contact us before signing up.</strong> WhatsApp messaging is not offered in the United States.</p>}<p>Prices exclude local taxes. Ask us about the tax and data protection rules for your country before you sign up.</p></header>
        {!us && <article>
          <h4>WhatsApp messages</h4>
          <p>{country.id === "other" ? "Priced by country. Ask us for the price in yours." : `Ask us for the price in the ${country.name}.`.replace("the Saudi", "Saudi")}</p>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Ask us</a>
        </article>}
        <article className="lp-branches">
          <h4>Extra branches</h4>
          <p>One plan, many sites. Charged once a year, for each branch.</p>
          <ul><li><span>Clinic branch</span><strong>{clinic}<small> a year</small></strong></li><li><span>Hospital branch</span><strong>{hospital}<small> a year</small></strong></li></ul>
        </article>
      </div>
    </>
  );
}

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function Pricing({ country, brief }) {
  const world = country.id !== "india";
  const [data, setData] = useState(null), [failed, setFailed] = useState(false);
  useEffect(() => { api.get("/public-plans").then((r) => setData(r.data)).catch(() => setFailed(true)); }, []);
  if (world) return brief ? <TeamPricing abroad={country} contact={CONTACT} /> : <WorldPrices country={country} />;
  if (failed) return <p className="lp-note">Prices could not be loaded just now. <a href={CONTACT}>Ask us for them</a>.</p>;
  if (!data) return <p className="lp-note lp-wait" role="status">Loading prices…</p>;

  const monthlyPlan = data.plans.find((p) => p.plan_code === "TEAM_M"), yearlyPlan = data.plans.find((p) => p.plan_code === "TEAM_Y");

  return (
    <>
      {monthlyPlan && yearlyPlan
        ? <TeamPricing monthlyPlan={monthlyPlan} yearlyPlan={yearlyPlan} contact={CONTACT} />
        : <p className="lp-note"><a href={CONTACT}>Ask us for the price</a>.</p>}

      {!brief && <div className="lp-addons tp-more">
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
      </div>}
    </>
  );
}

const Panel = ({ id, title, sub, children, as: Title = "h2", side }) => (
  <section id={id} className={`hxp-lp-section${side ? " lp-side" : ""}`}>
    <div className="hxp-lp-section-head"><Title>{title}</Title>{sub && <p className="hxp-lp-sub">{sub}</p>}</div>
    {children}
  </section>
);
const ticks = (items) => <ul className="lp-ticks">{items.map((i) => <li key={i}><Check size={16} aria-hidden="true" />{i}</li>)}</ul>;

// [question, answer]
const FAQ = [
  ["Do we have to type a patient's details at every desk?", "No. The patient is registered once and gets one number. The nurse, doctor, lab, pharmacy and billing counter all open the same record."],
  ["How do patients know when it is their turn?", "Check-in gives a token for the doctor. A waiting-room TV shows who is next, and patients can follow the queue on their phone."],
  ["How are bills made?", "Consultation, lab tests, medicines and procedures are picked from your own price list, and the bill is made from them. You see what was billed, paid and still due."],
  ["Will we know when medicine is running out or about to expire?", "Yes. Dispensing takes from the stock by batch and expiry date, and purchases add to it, so you know what to reorder and what is about to expire."],
  ["Our clinic works differently. Will it fit?", "The menu fits your number of doctors, your speciality and whether patients stay overnight. You set for each doctor whether patients see the nurse first. Staff see only the screens they need."],
  ["Are patient records kept private?", "Each person signs in with their own login and sees only their role's screens. Two-step sign-in and a record of who saw what are built in."],
  ["Do we pay for every staff login?", "No. Plans are sized by the number of doctors. Nurses, reception and other staff are free."],
];

const STARTING = [
  ["Sign up", "Tell us your speciality and how many doctors you have. The free trial is 14 days."],
  ["Add your people", "Add departments, doctors and staff. Each person gets their own login."],
  ["Set fees and prices", "Set each doctor's consultation fee and the prices of your services."],
  ["Set doctor times", "Needed for online booking: create them under Doctor Shifts."],
  ["Bring in old patients", "Upload them from a spreadsheet, so reception finds them on day one."],
  ["Start your day", "A checklist on the Go-live screen shows what is still missing."],
];

const Questions = ({ title, items }) => (
  <section id="faq" className="hxp-lp-section">
    <div className="hxp-lp-wrap lp-faq">
      <h2>{title}</h2>
      <div>{items.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}</div>
    </div>
  </section>
);
export const FaqContent = () => <Questions title="Questions hospitals ask" items={FAQ} />;

const here = () => countryFor(Intl.DateTimeFormat().resolvedOptions().timeZone);

export function HomePrice() {
  return (
    <section className="hxp-lp-section hxp-lp-wrap">
      <Pricing country={here()} brief />
      <p style={{ margin: "28px 0 0" }}><Link className="lp-more" to="/pricing">See all prices</Link></p>
    </section>
  );
}

const Group = ({ of }) => { const m = MODULES[of]; return <div><h3>{m.title}</h3>{ticks(m.items)}</div>; };
// height: how much of the screen to show, so it ends where the screen has something on it
const Shot = ({ src, alt, height }) => <img src={src} width="1100" height={height} style={{ aspectRatio: `1100 / ${height}` }} alt={alt} loading="lazy" />;

export function FeaturesContent() {
  return (
    <>
      <Panel as="h1" title="Everything HealthXP does" sub="Each person sees the screens for their own job.">
        <div className="lp-groups">
          <div className="lp-group"><div className="lp-lists"><Group of={0} /><Group of={2} /></div><Shot src={consult} alt="Consultation screen with the patient's record" height="734" /></div>
          <div className="lp-group"><div className="lp-lists"><Group of={1} /></div><Shot src={ward} alt="Bed chart of a ward" height="619" /></div>
          <div className="lp-group"><div className="lp-lists"><Group of={3} /><Group of={4} /></div><Shot src={billing} alt="New bill with services, the total and the ways to pay" height="705" /></div>
          <div className="lp-four"><Group of={5} /><Group of={6} /><Group of={7} /><div><h3>More than one branch</h3><p className="hxp-lp-sub">Switch between your clinics from one sign-in, see today's numbers for each branch side by side, and share doctors across them without double booking.</p></div></div>
        </div>
      </Panel>
      <Panel side title="Made for your speciality" sub="Choose it when you sign up. A single-speciality clinic sees only the screens it needs. A hospital with several specialities gets every department in one place.">
        <ul className="lp-kinds">{SPECIALITIES.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
      </Panel>
      <Panel side title="For your patients">
        <div className="lp-pair">
          <div><h3>On their phone</h3>{ticks(PATIENTS)}</div>
          <div><h3>Ways to pay</h3>{ticks(["Pay at the hospital, always available", "Your own Razorpay, marked paid by itself", "Your own UPI ID or bank payment page, checked at the desk", "Refunds approved by your administrator"])}</div>
        </div>
      </Panel>
      <Panel side title="Getting started" sub="From sign-up to your first patient.">
        <div>
          <ol className="lp-line">{STARTING.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ol>
          <p style={{ margin: "var(--head) 0 0" }}><Link className="hxp-lp-btn hxp-lp-btn--primary" to="/login?mode=signup">Start free trial</Link></p>
        </div>
      </Panel>
    </>
  );
}

export function PricingContent() {
  // start on the visitor's likely country; the list changes it
  const [country, setCountry] = useState(here), world = country.id !== "india";
  // the GST and Indian payment answers are only true for India
  const questions = world ? QUESTIONS.filter(([q]) => !/GST|patient payments/.test(q)) : QUESTIONS;
  return (
    <>
      <Panel as="h1" title="Simple pricing" sub={`One plan with everything in it. The price follows the number of doctors.${world ? ` Prices are in ${country.money}.` : ""}`}>
        <p className="lp-country">
          <label htmlFor="lp-country">Your country</label>
          <select id="lp-country" value={country.id} onChange={(e) => setCountry(COUNTRIES.find((c) => c.id === e.target.value))}>
            {COUNTRIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </p>
        <Pricing country={country} />
      </Panel>
      <WhiteLabel />
      <Questions title="Questions about prices" items={questions} />
    </>
  );
}
