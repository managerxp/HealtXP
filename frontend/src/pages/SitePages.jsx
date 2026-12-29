// The Why, How it works, Features and Pricing pages of the website. Header and footer come from LandingPage, so they match the home page.
// Prices and what each plan includes come from the super admin's plans (/public-plans).
import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BedDouble, Boxes, Building2, Check, FlaskConical, MessageCircle, Minus, Pill, ShieldCheck, Stethoscope, Users, Wallet } from "lucide-react";
import { api } from "../utils/api";
import { extraCost } from "../components/SeatPicker";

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
  ["Are the prices with GST?", "Yes. Every price shown includes GST."],
];

// extra branch, per year: [branches, clinic price, hospital price]. Same prices as backend/utils/branches.js.
const BRANCHES = [[1, 9999, 27999], [2, 18999, 52999], [3, 26999, 74999]];

// US-dollar prices for outside India, the same as docs/brochure/brochure-international.html. No online payment for these: they contact us.
const WORLD_PLANS = [
  { name: "Clinic", who: "For small clinics up to 5 doctors", month: 99, year: 948, setup: "$299", list: ["OPD management", "Pharmacy management", "Appointment scheduling", "Patient portal", "WhatsApp reminders (not in the US)", "Basic reporting", "Email support"] },
  { name: "Hospital", who: "For hospitals up to 40 doctors", month: 499, year: 4788, setup: "$1,500", main: true, list: ["Everything in Clinic", "IPD management", "Laboratory module", "Radiology module", "Insurance claims", "HR and payroll", "Asset management", "Advanced analytics", "Priority support"] },
];
const dollars = (n) => `$${n.toLocaleString("en-US")}`;

function WorldPrices({ yearly }) {
  const tick = (text) => <li key={text}><Check size={16} aria-hidden="true" />{text}</li>;
  return (
    <>
      <div className="lp-plans">
        {WORLD_PLANS.map((p) => (
          <article key={p.name} className={p.main ? "lp-plan lp-plan--main" : "lp-plan"}>
            {p.main && <span className="lp-badge">Most popular</span>}
            <h3>{p.name}</h3>
            <p>{p.who}</p>
            <div className="lp-price">{dollars(yearly ? p.year / 12 : p.month)}<span> a month</span></div>
            <p className="lp-small">{yearly ? `${dollars(p.year)} paid once a year` : "Paid monthly"}</p>
            <p className="lp-small">Setup and training, once: {p.setup}</p>
            <ul>{p.list.map(tick)}</ul>
            <a className={`hxp-lp-btn hxp-lp-btn--${p.main ? "primary" : "secondary"}`} href={CONTACT}>Contact us</a>
          </article>
        ))}
        <article className="lp-plan">
          <h3>Enterprise</h3>
          <p>For more than 40 doctors</p>
          <div className="lp-price">Custom</div>
          <ul>{["Everything in Hospital", "Price agreed for your size", "Remote onboarding and training"].map(tick)}</ul>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Contact sales</a>
        </article>
      </div>
      <div className="lp-addons">
        <header><h3>Add-ons</h3><p><strong>In the United States? Please contact us before signing up.</strong> WhatsApp messaging is not offered there.</p><p>Prices exclude local taxes. Ask us about the currency, tax and data protection rules for your country before you sign up.</p></header>
        <article>
          <h4><Stethoscope size={18} aria-hidden="true" />Extra doctors</h4>
          <p>Above what your plan includes.</p>
          <ul><li><span>1 doctor</span><strong>{dollars(yearly ? 15 : 19)}<small> a month</small></strong></li></ul>
        </article>
        <article>
          <h4><Building2 size={18} aria-hidden="true" />Extra branches</h4>
          <p>One plan, many sites. Charged once a year, for each branch.</p>
          <ul><li><span>Clinic branch</span><strong>$299<small> a year</small></strong></li><li><span>Hospital branch</span><strong>$899<small> a year</small></strong></li></ul>
        </article>
        <article className="lp-branches">
          <h4><MessageCircle size={18} aria-hidden="true" />WhatsApp messages</h4>
          <p>Priced by country. Ask us for the price in yours. Not offered in the United States.</p>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Ask us</a>
        </article>
      </div>
    </>
  );
}

const rupees = (n) => `₹${Math.round(n).toLocaleString("en-IN")}`;

function Pricing({ world }) {
  const [data, setData] = useState(null), [failed, setFailed] = useState(false), [yearly, setYearly] = useState(true);
  useEffect(() => { api.get("/public-plans").then((r) => setData(r.data)).catch(() => setFailed(true)); }, []);
  const period = (
    <div className="lp-toggle" role="radiogroup" aria-label="Billing period">
      {[[false, "Monthly"], [true, "Yearly, you save"]].map(([value, label]) => (
        <button key={label} type="button" role="radio" aria-checked={yearly === value} onClick={() => setYearly(value)}>{label}</button>
      ))}
    </div>
  );
  if (world) return <>{period}<WorldPrices yearly={yearly} /></>;
  if (failed) return <p className="lp-note">Prices could not be loaded just now. <a href={CONTACT}>Ask us for them</a>.</p>;
  if (!data) return <p className="lp-note">Loading prices…</p>;

  const plan = (code) => data.plans.find((p) => p.plan_code === `${code}_${yearly ? "Y" : "M"}`);
  const perMonth = (amount) => (yearly ? amount / 12 : amount);
  const clinic = plan("CLINIC"), starter = plan("HOSP_STARTER");
  const tick = (text) => <li key={text}><Check size={16} aria-hidden="true" />{text}</li>;
  const monthly = (p) => rupees(perMonth(p.price));
  const addOn = (n) => rupees(extraCost(Number(clinic.extra_doctor_price), n) / (yearly ? 12 : 1));
  const card = ({ name, who, p, list, main }) => (
    <article className={main ? "lp-plan lp-plan--main" : "lp-plan"}>
      {main && <span className="lp-badge">Most popular</span>}
      <h3>{name}</h3>
      <p>{who}</p>
      {p ? <>
        <div className="lp-price">{monthly(p)}<span> a month</span></div>
        <p className="lp-small">{yearly ? `${rupees(p.price)} paid once a year` : "Paid monthly"}</p>
      </> : <p className="lp-small">Ask us for the price.</p>}
      <ul>{list.map(tick)}</ul>
      <Link className={`hxp-lp-btn hxp-lp-btn--${main ? "primary" : "secondary"}`} to="/login?mode=signup">Get started</Link>
    </article>
  );

  return (
    <>
      {period}
      <div className="lp-plans">
        {card({ name: "Clinic", who: `For small clinics up to ${clinic?.included_doctors ?? 5} doctors`, p: clinic,
          list: ["OPD management", "Pharmacy management", "Appointment scheduling", "Patient portal", "WhatsApp reminders", "Basic reporting", "Email support", "1,000 free WhatsApp credits every year"] })}
        {card({ name: "Hospital", who: `For hospitals up to ${starter?.included_doctors ?? 40} doctors`, p: starter, main: true,
          list: ["Everything in Clinic", "IPD management", "Laboratory module", "Radiology module", "NABH audit trails", "TPA and insurance billing", "HR and payroll", "Asset management", "Advanced analytics", "Priority support", "2,500 free WhatsApp credits every year"] })}
        <article className="lp-plan">
          <h3>Enterprise</h3>
          <p>For large hospitals with 50 or more doctors</p>
          <div className="lp-price">Custom</div>
          <ul>{["Everything in Hospital", "NABH audit trails", "Custom modules", "Dedicated account manager", "SLA guarantee", "On-premise option", "Custom integrations", "24/7 phone support", "Staff training programme", "2,500 free WhatsApp credits every year"].map(tick)}</ul>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Contact sales</a>
        </article>
      </div>

      <div className="lp-addons">
        <header><h3>Add-ons</h3><p>Add only what you need, on top of any plan.</p></header>
        {clinic && (
          <article>
            <h4><Stethoscope size={18} aria-hidden="true" />Extra doctors</h4>
            <p>Above what your plan includes. Cheaper when you take more.</p>
            <ul>
              {[1, 2, 3].map((n) => {
                const save = n * extraCost(Number(clinic.extra_doctor_price), 1) - extraCost(Number(clinic.extra_doctor_price), n);
                return (
                  <li key={n}>
                    <span>{n} doctor{n > 1 ? "s" : ""}</span>
                    <strong>{addOn(n)}<small> a month</small></strong>
                    {save > 0 && <em>Save {rupees(save / (yearly ? 12 : 1))}</em>}
                  </li>
                );
              })}
            </ul>
          </article>
        )}
        <article>
          <h4><MessageCircle size={18} aria-hidden="true" />WhatsApp credits</h4>
          <p>For messages to your patients, after your free credits. Bought credits do not expire.</p>
          <ul>{(data.packs || []).map((p) => <li key={p.code}><span>{p.credits.toLocaleString("en-IN")} credits</span><strong>{rupees(p.price)}</strong><em>₹{(p.price / p.credits).toFixed(2)} each</em></li>)}</ul>
          <a className="hxp-lp-btn hxp-lp-btn--secondary" href={CONTACT}>Need more? Ask us</a>
        </article>
        <article className="lp-branches">
          <h4><Building2 size={18} aria-hidden="true" />Extra branches</h4>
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
  ["1. Sign up", "Choose clinic or hospital and your speciality. The free trial is 14 days."],
  ["2. Add your people", "Add departments, doctors and staff. Each person gets their own login."],
  ["3. Set fees and prices", "Set each doctor's consultation fee and the prices of your services."],
  ["4. Set doctor times", "Needed for online booking: create them under Doctor Shifts."],
  ["5. Bring in old patients", "Upload them from a spreadsheet, so reception finds them on day one."],
  ["6. Start your day", "A checklist on the Go-live screen shows what is still missing."],
];

const trial = <p style={{ margin: "20px 0 0" }}><Link className="hxp-lp-btn hxp-lp-btn--primary" to="/login?mode=signup">Start your 14-day free trial</Link></p>;

export function WhyContent() {
  return (
    <Panel title="Why choose HealthXP" sub="The everyday problems of a clinic or hospital, what HealthXP does about each one, and why it matters.">
      <ul className="lp-grid">
        {REASONS.map(([problem, does, why]) => <li key={problem}><h3>{problem}</h3><p>{does}</p><p><strong>Why it matters:</strong> {why}</p></li>)}
      </ul>
      {trial}
    </Panel>
  );
}

export function HowContent() {
  return (
    <Panel title="How to get started" sub="From sign-up to your first patient. After that, each visit follows the stages below.">
      <ul className="lp-grid">{STARTING.map(([title, text]) => <li key={title}><h3>{title}</h3><p>{text}</p></li>)}</ul>
      {trial}
    </Panel>
  );
}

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
  // start on the visitor's likely region, from the computer's time zone; the switch changes it
  const [world, setWorld] = useState(() => !/Asia\/(Kolkata|Calcutta)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone));
  // the GST and Indian payment answers are only true for India
  const questions = world ? QUESTIONS.filter(([q]) => !/GST|patient payments/.test(q)) : QUESTIONS;
  return (
    <>
      <Panel title="Simple pricing" sub={`Only doctors are counted. Nurses, reception and other staff are free. ${world ? "Prices are in US dollars." : "All prices include GST."}`}>
        <div className="lp-toggle" role="radiogroup" aria-label="Where you are" style={{ marginRight: 12 }}>
          {[[false, "India"], [true, "Rest of the world"]].map(([value, label]) => (
            <button key={label} type="button" role="radio" aria-checked={world === value} onClick={() => setWorld(value)}>{label}</button>
          ))}
        </div>
        <Pricing world={world} />
      </Panel>
      <Panel title="Questions">{questions.map(([q, a]) => <details className="lp-q" key={q}><summary>{q}</summary><p>{a}</p></details>)}</Panel>
    </>
  );
}
