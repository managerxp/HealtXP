// One card: pick the team size, see the price, watch the building light up. One window is one doctor.
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { teamExtra, worldMonthly } from "../utils/teamPrice";
import Tower from "../components/Tower";
import "./TeamPricing.css";

const WINDOWS = 100; // the building has one window for each doctor the slider can show
const rupees = (n) => `\u20b9${Math.round(n).toLocaleString("en-IN")}`;
const dollars = (n) => `$${Math.round(n).toLocaleString("en-US")}`;
// world: US dollars, and they contact us instead of signing up
export default function TeamPricing({ world, monthlyPlan, yearlyPlan, contact }) {
  const [doctors, setDoctors] = useState(1), [yearly, setYearly] = useState(true);
  const money = world ? dollars : rupees;
  // what a month costs when billed yearly or monthly
  const month = (byYear) => {
    if (world) return worldMonthly(doctors, byYear);
    const plan = byYear ? yearlyPlan : monthlyPlan;
    return (Number(plan.price) + teamExtra(plan, doctors)) / (byYear ? 12 : 1);
  };
  const perMonth = month(yearly);
  const saved = (month(false) - month(true)) * 12;
  return (
    <article className="tp-card">
      <div className="tp-ask">
        <h3><label htmlFor="tp-team">How big is your team?</label></h3>
        <output htmlFor="tp-team" className="tp-count">{doctors} doctor{doctors > 1 ? "s" : ""}</output>
        <input id="tp-team" type="range" min={1} max={WINDOWS} value={doctors} aria-valuetext={`${doctors} doctors, ${money(perMonth)} a month`}
          style={{ "--fill": `${((doctors - 1) / (WINDOWS - 1)) * 100}%` }} onChange={(e) => setDoctors(Number(e.target.value))} />
        <div className="tp-ends"><span>1</span><a href={contact}>More than {WINDOWS}? Talk to us</a></div>

        <p className="tp-price">{money(perMonth)}</p>
        <p className="tp-per">a month for the whole team{doctors > 1 && <>, {money(perMonth / doctors)} a doctor</>}</p>
        <p className="tp-small">{yearly ? `${money(perMonth * 12)} paid once a year. You save ${money(saved)}.` : "Paid month by month."} {world ? "Local taxes extra." : "GST included."}</p>
        {world && <p className="tp-small tp-setup">Setup and training, once: {doctors <= 5 ? "$299" : doctors <= 40 ? "$1,500" : "agreed with you"}.</p>}

        <div className="lp-toggle" role="radiogroup" aria-label="Billing period">
          {[[true, "Yearly"], [false, "Monthly"]].map(([value, label]) => (
            <button key={label} type="button" role="radio" aria-checked={yearly === value} onClick={() => setYearly(value)}>{label}</button>
          ))}
        </div>
        {world
          ? <a className="hxp-lp-btn hxp-lp-btn--primary tp-start" href={contact}>Contact us</a>
          : <Link className="hxp-lp-btn hxp-lp-btn--primary tp-start" to="/login?mode=signup">Start your 14-day free trial</Link>}
        <p className="tp-all"><strong>Everything is included.</strong> Outpatients, wards and theatre, lab and radiology, pharmacy, billing, stores, staff and the patient portal. Nurses, reception and other staff are free.</p>
      </div>
      <figure className="tp-night">
        <Tower lit={doctors} label={`A hospital at dusk with ${doctors} of ${WINDOWS} windows lit`} />
        <figcaption>{doctors === WINDOWS ? "Every light is on" : `${doctors} window${doctors > 1 ? "s" : ""} lit, one for each doctor`}</figcaption>
      </figure>
    </article>
  );
}
