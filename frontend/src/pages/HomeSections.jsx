// The home page below the opening picture. Every screen shown is a real one, from a test hospital with made-up patients.
import React, { useEffect, useRef, useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "framer-motion";
import { Link } from "react-router-dom";
import checkin from "../assets/screens/checkin.webp";
import vitals from "../assets/screens/vitals.webp";
import consult from "../assets/screens/consult.webp";
import lab from "../assets/screens/lab.webp";
import billing from "../assets/screens/billing.webp";
import dashboard from "../assets/screens/dashboard.webp";
import ward from "../assets/screens/ward.webp";
import pharmacy from "../assets/screens/pharmacy.webp";
import accounts from "../assets/screens/accounts.webp";
import labDesk from "../assets/screens/lab-desk.webp";
import phoneBook from "../assets/screens/phone-book.webp";
import phoneHome from "../assets/screens/phone-home.webp";
import earPic from "../assets/specialities/ear.webp";
import skinPic from "../assets/specialities/skin.webp";
import lungsPic from "../assets/specialities/lungs.webp";
import dentalPic from "../assets/specialities/dental.webp";
import eyePic from "../assets/specialities/eye.webp";
import ivfPic from "../assets/specialities/gynaecology.webp";
import babyPic from "../assets/specialities/pregnancy.webp";
import heartPic from "../assets/specialities/heart.webp";
import brainPic from "../assets/specialities/brain.webp";
import kneePic from "../assets/specialities/knee.webp";
import spinePic from "../assets/specialities/spine.webp";
import sugarPic from "../assets/specialities/diabetes.webp";
import { MODULES } from "./SitePages";
import morningPic from "../assets/hero/wide-14.webp";

// one made-up patient, desk by desk: [desk, what happens, picture, what the picture shows]
const VISIT = [
  ["Reception", "Meena is registered once and gets one number. Check-in gives her a token for the doctor.", checkin, "Check-in screen with today's doctors and patients"],
  ["Nurse", "Her temperature, pulse and pressure go on her record before she sees the doctor.", vitals, "Screen for recording a patient's vital signs"],
  ["Doctor", "The doctor opens the same record, writes the notes, orders a blood test and prescribes.", consult, "Consultation screen with the patient's record"],
  ["Lab", "The order is already at the lab. The sample is labelled, tested and reported.", lab, "Lab test orders waiting for collection"],
  ["Billing", "The bill is made from your price list. She pays by cash, UPI or card.", billing, "New bill with services, the total and the ways to pay"],
];

// On a computer the section stays on the screen and scrolling walks through the desks. On phones, short windows
// and for people who asked for less movement it does not: there every desk is listed, or opened by pressing it.
// The scroll part follows "Sticky Scroll Reveal" by Manu Arora (21st.dev).
const WALK = "(min-width: 901px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)";

export function Journey() {
  const box = useRef(null);
  const [at, setAt] = useState(0), [walk, setWalk] = useState(() => window.matchMedia(WALK).matches);
  const { scrollYProgress } = useScroll({ target: box, offset: ["start start", "end end"] });
  useMotionValueEvent(scrollYProgress, "change", (p) => { if (walk) setAt(Math.min(VISIT.length - 1, Math.floor(p * VISIT.length))); });
  useEffect(() => {
    const m = window.matchMedia(WALK), on = () => setWalk(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  const open = (i) => {
    if (!walk) return setAt(i);
    const r = box.current.getBoundingClientRect();
    window.scrollTo({ top: window.scrollY + r.top + ((i + 0.5) / VISIT.length) * (r.height - window.innerHeight), behavior: "smooth" });
  };
  return (
    <section ref={box} id="how-it-works" className={`hs-journey${walk ? " hs-journey--walk" : ""}`} aria-labelledby="journey-title">
      <div className="hs-track hxp-lp-wrap">
        <div>
          <h2 id="journey-title">Follow one patient through the hospital</h2>
          <ol>
            {walk && <motion.li className="hs-line" aria-hidden="true" style={{ scaleY: scrollYProgress }} />}
            {VISIT.map(([desk, text, src, alt], i) => (
              <li key={desk}>
                <button type="button" aria-pressed={i === at} onClick={() => open(i)}><b>{desk}</b><span>{text}</span></button>
                <img src={src} width="1100" height="825" alt={alt} loading="lazy" />
              </li>
            ))}
          </ol>
          <p className="hs-note">Real screens from our test hospital. The patients are made up.</p>
        </div>
        <div className="hs-stage" aria-hidden="true">
          {VISIT.map(([desk, , src], i) => <img key={desk} src={src} width="1100" height="825" alt="" loading="lazy" className={i === at ? "is-on" : i < at ? "is-past" : undefined} />)}
        </div>
      </div>
    </section>
  );
}

const ROLES = [
  ["Owner", "The day at a glance: visits, money due, beds and which doctors are in.", dashboard, "Dashboard with counts, shortcuts and today's schedule"],
  ["Ward", "Who is in which bed, and which beds are free.", ward, "Bed chart of a ward"],
  ["Lab", "Tests waiting, urgent ones marked.", labDesk, "Lab work list"],
  ["Pharmacy", "Medicines from the doctor's prescription, oldest batch first.", pharmacy, "Pharmacy screen for giving out medicines"],
  ["Accounts", "What was billed, paid and is still due.", accounts, "Billing and revenue screen"],
];

export function Roles() {
  const [at, setAt] = useState(0), viewer = useRef(null), [name, text, src, alt] = ROLES[at];
  return (
    <section className="hs-roles" aria-labelledby="roles-title">
      <div className="hxp-lp-wrap">
        <h2 id="roles-title">Everyone opens their own work, not the whole system</h2>
        <div className="hs-pick" role="group" aria-label="Choose a role">
          {ROLES.map(([role], i) => <button key={role} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{role}</button>)}
        </div>
        <p aria-live="polite">{text}</p>
        <button type="button" className="hs-zoom" onClick={() => viewer.current.showModal()} aria-label={`Enlarge the ${name.toLowerCase()} screen`}>
          <img key={name} src={src} width="1600" height="900" alt={alt} loading="lazy" />
        </button>
        <dialog ref={viewer} className="hs-viewer" aria-label="Enlarged screen" onClick={() => viewer.current.close()}>
          <button type="button" autoFocus>Close</button>
          <img src={src} alt={alt} loading="lazy" />
        </dialog>
      </div>
    </section>
  );
}

export function BackOffice() {
  return (
    <section className="hs-index hxp-lp-wrap" aria-labelledby="index-title">
      <h2 id="index-title">The parts patients never see are in here too</h2>
      <ul>
        {MODULES.map(({ title, items }) => <li key={title}><h3>{title}</h3><p>{items.slice(0, 3).join(", ").toLowerCase().replace(/^./, (c) => c.toUpperCase()).replace(/\btds\b|\bcssd\b|\btpa\b|\btv\b/g, (c) => c.toUpperCase())}</p></li>)}
      </ul>
      <Link to="/features">See every feature</Link>
    </section>
  );
}

export function OnThePhone() {
  return (
    <section className="hs-phone" aria-labelledby="phone-title">
      <div className="hxp-lp-wrap">
        <div>
          <h2 id="phone-title">Patients book and read reports on their phone</h2>
          <p>They sign in with a code on WhatsApp, with no password to remember. They pick a doctor and a time, and open their reports, prescriptions and bills later.</p>
        </div>
        <div className="hs-phones">
        <img src={phoneBook} width="780" height="1400" alt="Booking page on a phone, with doctors, fees and open times" loading="lazy" />
        <img src={phoneHome} width="780" height="1400" alt="A patient's own page on a phone" loading="lazy" />
        </div>
      </div>
    </section>
  );
}

// the ones with a picture have a 3D view in the app, and the picture is of that same model
const PRACTICES = [
  ["Dental", "Show decay, an infected root, gum disease or a crack, then each treatment step by step. Tap a tooth to record what it needs.", dentalPic, "Upper and lower teeth in their gums"],
  ["Heart", "A beating heart, whole or opened. Show a narrowed artery, a heart attack, a stent or an uneven beat.", heartPic, "A heart with its arteries"],
  ["Brain", "Every fold, the areas and the inside. Show a stroke, a seizure, Parkinson's disease or memory loss.", brainPic, "A brain seen from the side, with its arteries"],
  ["Knee", "Bend it, then look inside. Show a worn joint, a torn meniscus, a torn ligament or a knee replacement.", kneePic, "A knee seen from the front and side, with its bones, cartilage and tendons"],
  ["Spine", "Show a slipped disc pressing a nerve, worn discs, a collapsed bone or a sideways curve.", spinePic, "A whole spine seen from the side, with the neck, chest and lower back in different colours"],
  ["Eye", "See how light reaches the retina, and what cataract, glaucoma and diabetes change.", eyePic, "An eye cut in half: light passes through the lens and meets on the retina, with the optic nerve behind it"],
  ["Ear", "Follow a sound from the outer ear to the nerve. Show packed wax, fluid behind the eardrum, a hole in it, hearing loss or dizziness.", earPic, "An ear cut open from the front, with the canal, eardrum, hearing bones and the spiral of the inner ear"],
  ["Skin", "Show what lies under the surface, and what acne, eczema, ringworm, psoriasis and vitiligo do to it.", skinPic, "A cut block of skin with its hairs, glands, blood vessels and the fat below"],
  ["Children", "See how a child breathes. Show asthma, bronchiolitis, pneumonia, or a peanut stuck in the airway.", lungsPic, "A child's lungs, one cut open to show the airways and blood vessels inside"],
  ["Pregnancy", "Follow the baby from week 4 to week 40. Show a low placenta, or a baby lying bottom first or across.", babyPic, "A baby curled up in the womb, joined by the cord to the placenta"],
  ["Fertility and IVF", "Walk through each step: growing and collecting the eggs, fertilisation, the embryo day by day, and the transfer.", ivfPic, "A womb cut open, with its tubes, and ovaries carrying egg sacs"],
  ["Diabetes and general", "Show how sugar builds up and what it harms, or light up the body parts behind a patient's results.", sugarPic, "The pancreas sends insulin into a blood vessel, and sugar passes from the blood into body cells"],
];

export function Specialities() {
  const [at, setAt] = useState(0), [, text, src, alt] = PRACTICES[at];
  return (
    <section className="hs-spec" aria-labelledby="spec-title">
      <div className="hxp-lp-wrap">
        <div>
          <h2 id="spec-title">Show patients what is happening, in 3D</h2>
          <div className="hs-names" role="group" aria-label="Choose a speciality">
            {PRACTICES.map(([name], i) => <button key={name} type="button" aria-pressed={i === at} onClick={() => setAt(i)}>{name}</button>)}
          </div>
          <p aria-live="polite">{text}</p>
          <p className="hs-more">Also set up for gastroenterology, pulmonology, urology, oncology, psychiatry, physiotherapy and Ayurveda.</p>
        </div>
        <img key={src} src={src} width="1000" height="1000" alt={alt} loading="lazy" />
      </div>
    </section>
  );
}

const SAFE = [
  ["Two-step sign-in", "Each person has their own login and a second check."],
  ["Who saw what", "Opening a patient's record is written down."],
  ["Backups", "Copies are made on a schedule, without anyone remembering."],
  ["Works with others", "FHIR and HL7 connections, and DICOM scans."],
];

export function Safety() {
  return (
    <section className="hs-safe hxp-lp-wrap" aria-labelledby="safe-title">
      <h2 id="safe-title">Patient records stay private</h2>
      <dl>{SAFE.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
    </section>
  );
}

export function Morning() {
  return (
    <section className="hs-end" aria-labelledby="end-title">
      <img src={morningPic} width="1920" height="1080" alt="" loading="lazy" />
      <div className="hxp-lp-wrap">
        <h2 id="end-title">Try it with your own team for 14 days</h2>
        <p>Add your departments and doctors, and your staff can start.</p>
        <Link className="hxp-lp-btn hxp-lp-btn--green" to="/login?mode=signup">Start free trial</Link>
        <Link className="hs-talk" to="/contact">Talk to us</Link>
      </div>
    </section>
  );
}
