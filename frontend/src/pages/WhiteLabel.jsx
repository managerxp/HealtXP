// The offer to run HealthXP under the customer's own name, on their own premises.
import React from "react";
import "./WhiteLabel.css";

const CONTACT = "/contact?about=white-label";

const PARTS = [
  ["Your brand", "Your name, logo and colours on the software your staff and patients use."],
  ["Set up for you", "We install it on your premises and get your team working on it."],
  ["Support", "Our team helps you when something needs fixing or explaining."],
  ["Server looked after", "We manage the server on your premises, including updates and backups."],
];

export default function WhiteLabel() {
  return (
    <section className="wl" aria-labelledby="wl-title">
      <div className="hxp-lp-wrap">
      <div>
        <h2 id="wl-title">HealthXP under your own name</h2>
        <p>White label for hospital groups and partners, running on your own premises. There is no fixed price: tell us what you need and we confirm it with you.</p>
        <a className="hxp-lp-btn hxp-lp-btn--primary" href={CONTACT}>Ask about white label</a>
      </div>
      <dl>
        {PARTS.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}
      </dl>
      </div>
    </section>
  );
}
