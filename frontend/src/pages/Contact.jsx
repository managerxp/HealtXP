// Contact us: ManagerXP's details and a form asked one small step at a time. The server emails it (backend/routes/contact.js).
import React, { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Check } from "lucide-react";
import { api } from "../utils/api";
import { Steps } from "../components/motion/Motion";
import "./Contact.css";

const TOPICS = [
  ["white-label", "White label", "HealthXP under your name, on your premises"],
  ["pricing", "Pricing and plans", "A price for your team or your branches"],
  ["demo", "A demo", "See HealthXP with someone from our team"],
  ["support", "Help with my account", "You already use HealthXP"],
  ["other", "Something else", "Any other question"],
];
const STEPS = ["Need", "Hospital", "Size", "Place", "You"];
const LAST = STEPS.length - 1;
// one tap writes these into the message
const QUICK = ["Please call me back", "Send me a price", "Show me a demo", "We want to bring our old patient records", "Can it run on our own server?"];

// every country (ISO 3166-1), named by the browser
const regions = new Intl.DisplayNames(["en"], { type: "region" });
const COUNTRIES = ("AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ "
  + "CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR "
  + "GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP "
  + "KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ "
  + "NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW "
  + "SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ "
  + "UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW").split(" ").map((code) => regions.of(code)).sort((a, b) => a.localeCompare(b));

export default function ContactContent() {
  const about = useSearchParams()[0].get("about");
  const [step, setStep] = useState(0);
  const [form, setForm] = useState(() => ({
    topic: TOPICS.some(([id]) => id === about) ? about : "",
    whitelabel: about === "white-label" ? "Yes" : "",
    country: /Asia\/(Kolkata|Calcutta)/.test(Intl.DateTimeFormat().resolvedOptions().timeZone) ? "India" : "",
  }));
  const [state, setState] = useState({});
  const set = (name, value) => setForm((f) => ({ ...f, [name]: value }));

  const field = (name, label, props = {}) => {
    const Tag = props.options ? "select" : props.rows ? "textarea" : "input";
    const { options, wide, ...rest } = props;
    return (
      <label className={wide ? "ct-wide" : undefined}>
        {label}
        <Tag name={name} value={form[name] || ""} onChange={(e) => set(name, e.target.value)} {...rest}>
          {options && [<option key="" value="">Choose</option>, ...options.map((o) => <option key={o}>{o}</option>)]}
        </Tag>
      </label>
    );
  };

  // tap an answer, or type your own
  const chips = (name, label, options, own) => (
    <fieldset className="ct-chips ct-wide">
      <legend>{label}</legend>
      {options.map((o) => (
        <label key={o}><input type="radio" name={name} value={o} checked={form[name] === o} onChange={() => set(name, o)} /><span>{o}</span></label>
      ))}
      {own && <input type="text" className="ct-own" aria-label={`${label}: type your own`} placeholder={own} maxLength={20} value={options.includes(form[name]) ? "" : form[name] || ""} onChange={(e) => set(name, e.target.value)} />}
    </fieldset>
  );

  const next = async (e) => {
    e.preventDefault();
    if (step < LAST) return setStep(step + 1);
    setState({ sending: true });
    try {
      await api.post("/contact", form);
      setState({ sent: true });
    } catch (err) {
      setState({ error: err.response?.data?.message || "Your message could not be sent. Please email hello@managerxp.com." });
    }
  };

  const screens = [
    ["What can we help you with?", (
      <div className="ct-topics ct-wide">
        {TOPICS.map(([id, title, text]) => (
          <label key={id}>
            <input type="radio" name="topic" value={id} required checked={form.topic === id} onChange={() => set("topic", id)} />
            <span><b>{title}</b>{text}</span>
          </label>
        ))}
      </div>
    )],
    ["Tell us about your place", (
      <>
        {chips("type", "What is it?", ["Clinic", "Hospital", "Hospital group", "Partner or reseller"], "Or type it")}
        {field("hospital", "Its name", { wide: true, maxLength: 150, autoComplete: "organization" })}
        {chips("whitelabel", "Do you want white label: the software under your own name and logo?", ["Yes", "No", "Not sure"])}
        {form.whitelabel === "Yes" && (
          <div className="ct-preview ct-wide" aria-hidden="true">
            <span>{(form.hospital || "Your hospital").trim().charAt(0).toUpperCase()}</span>
            <b>{form.hospital || "Your hospital"}</b>
            <small>Your name on the screen</small>
          </div>
        )}
      </>
    )],
    ["How big is your team?", (
      <>
        {chips("doctors", "Doctors", ["1", "2 to 5", "6 to 20", "21 to 40", "More than 40"], "Or type a number")}
        {chips("branches", "Branches", ["1", "2 to 3", "4 or more"], "Or type a number")}
      </>
    )],
    ["Where are you?", (
      <>
        {field("country", "Country", { options: COUNTRIES, autoComplete: "country-name" })}
        {field("city", "City", { maxLength: 80, autoComplete: "address-level2" })}
        {form.whitelabel === "Yes" && chips("server", "Where should it run?", ["On our own premises", "Not sure yet"])}
      </>
    )],
    ["How do we reach you?", (
      <>
        {field("name", "Your name", { wide: true, required: true, maxLength: 100, autoComplete: "name" })}
        {field("phone", "Phone", { type: "tel", required: true, maxLength: 30, pattern: "(\\D*\\d){7,}\\D*", title: "At least 7 digits", autoComplete: "tel" })}
        {field("email", "Email", { type: "email", required: true, maxLength: 150, pattern: "[^\\s@]+@[^\\s@]+\\.[^\\s@]+", autoComplete: "email" })}
        {field("message", "Message (optional)", { wide: true, rows: 3, maxLength: 2000, placeholder: "Write here, or tap a line below" })}
        <div className="ct-quick ct-wide">
          {QUICK.map((q) => (
            <button type="button" key={q} disabled={(form.message || "").includes(q)} onClick={() => set("message", [form.message?.trim(), q].filter(Boolean).join("\n").slice(0, 2000))}>{q}</button>
          ))}
        </div>
        {/* a box people never see: only form-filling programs write in it */}
        <input className="ct-trap" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website || ""} onChange={(e) => set("website", e.target.value)} />
      </>
    )],
  ];
  const [title, body] = screens[step];

  return (
    <section className="ct" aria-labelledby="ct-title">
      <div className="ct-side">
        <h1 id="ct-title">Contact us</h1>
        <p>White label, pricing, a demo or help with your account: tell us and a person from our team will reply.</p>
        <dl>
          <div><dt>Email</dt><dd><a href="mailto:hello@managerxp.com">hello@managerxp.com</a></dd></div>
          <div><dt>Already a customer?</dt><dd><a href="mailto:support@managerxp.com">support@managerxp.com</a></dd></div>
          <div><dt>Phone</dt><dd><a href="tel:+919679549136">+91 96795 49136</a><small>Monday to Friday, 9 AM to 6 PM IST</small></dd></div>
          <div><dt>Office</dt><dd><address>ManagerXP Private Limited<br />8-2-644/1/205 F205, Hiline Complex, Road No. 12, Banjara Hills, Hyderabad 500034, India</address></dd></div>
        </dl>
      </div>

      <div className="ct-card">
        {state.sent ? (
          <div className="ct-done" role="status">
            <span className="ct-tick"><Check size={34} aria-hidden="true" /></span>
            <h2>Message sent</h2>
            <p>Thank you, {form.name}. We will reply to {form.email}.</p>
          </div>
        ) : (
          <form onSubmit={next}>
            <Steps labels={STEPS} current={step} />
            <fieldset className="ct-screen" key={step}>
              <legend>{title}</legend>
              {body}
            </fieldset>
            {state.error && <p className="ct-error" role="alert">{state.error}</p>}
            <div className="ct-nav">
              {step > 0 && <button type="button" className="hxp-lp-btn hxp-lp-btn--secondary" onClick={() => { setStep(step - 1); setState({}); }}>Back</button>}
              <button type="submit" className="hxp-lp-btn hxp-lp-btn--primary" disabled={state.sending}>{step < LAST ? "Next" : state.sending ? "Sending" : "Send message"}</button>
            </div>
          </form>
        )}
      </div>
    </section>
  );
}
