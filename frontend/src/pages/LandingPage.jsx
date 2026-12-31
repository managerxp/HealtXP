import React, { useEffect, useRef, useState } from "react";
import { Navigate, Link, useLocation } from "react-router-dom";
import { Flex, Spinner, Text } from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext";
import healthxpLogo from "../assets/logo/healthxp-mark-light.svg";
import dashboardShot from "../assets/screens/dashboard.webp";
import checkinShot from "../assets/screens/checkin.webp";
import dentalPic from "../assets/specialities/dental.webp";
import eyePic from "../assets/specialities/eye.webp";
import ivfPic from "../assets/specialities/gynaecology.webp";
import babyPic from "../assets/specialities/pregnancy.webp";
import bodyPic from "../assets/specialities/body.webp";
import billingShot from "../assets/screens/billing.webp";
import "./LandingPage.css";
import { FeaturesContent, PricingContent, HowContent, FaqContent } from "./SitePages";
import ContactContent from "./Contact";
import SiteNav from "../components/SiteNav";
import ScrollHero from "../components/ScrollHero";
import WhiteLabel from "./WhiteLabel";

// real screens from our test hospital; the patients are made up
const SCREENS = [
  [dashboardShot, 2000, 1596, "Dashboard", "The day at a glance: visits, money due, beds, lab reports and which doctors are in.", "Dashboard with appointment list, shortcut buttons, waiting counts and doctors online"],
  [checkinShot, 1600, 1159, "Reception", "Today's patients and one button to check each in.", "Check-in screen showing the doctors in today and a list of patients, each with a Check In button"],
  [billingShot, 1600, 1053, "Billing", "Find the patient, add the service, take cash, UPI or card.", "New bill with three lab tests, the total and the payment choices"],
];

// the 3D screens, pictured from the same models the app uses
const SPECIALITIES = [
  [dentalPic, "Dental", "Tooth chart, and each treatment shown step by step.", "A tooth cut in half, with gum and bone"],
  [eyePic, "Eye", "Cataract, glaucoma and more, on an eye cut in half.", "An eye cut in half"],
  [ivfPic, "Fertility and IVF", "Each stage, from growing the eggs to the pregnancy test.", "A womb with its tubes and ovaries"],
  [babyPic, "Pregnancy", "The baby in the womb, week by week.", "A baby before birth"],
  [bodyPic, "Whole body", "Shows the parts linked to a patient's results.", "A see-through body showing the organs"],
];

const SITE_PAGES = [
  ["/features", "Features"],
  ["/pricing", "Pricing"],
  ["/contact", "Contact us"],
];

const LandingPage = ({ page = "home" }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const viewer = useRef(null);
  const [big, setBig] = useState(null); // the screenshot opened large: [picture, description]
  const enlarge = (src, alt) => { setBig([src, alt]); viewer.current.showModal(); };
  // an address such as /#how-it-works opens at that section; other pages start at the top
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

  const trial = <Link className="hxp-lp-btn hxp-lp-btn--primary" to="/login?mode=signup">Start free trial</Link>;

  return (
    <div className="hxp-lp">
      <SiteNav pages={SITE_PAGES} over={page === "home"} />

      {page === "home" && <ScrollHero />}

      <main id="top" className="hxp-lp-wrap">
        {page === "features" && <FeaturesContent />}
        {page === "pricing" && <PricingContent />}
        {page === "contact" && <ContactContent />}

        {page === "home" && (
          <>
            <section className="lp-spec" aria-labelledby="spec-title">
              <h2 id="spec-title">Show patients what is happening, in 3D</h2>
              <p>Your doctor turns the picture and explains, so the patient can see it before deciding.</p>
              <ul>
                {SPECIALITIES.map(([src, name, text, alt]) => (
                  <li key={name}><img src={src} width="640" height="640" alt={alt} loading="lazy" /><h3>{name}</h3><p>{text}</p></li>
                ))}
              </ul>
              <small>
                <Link to="/features">Screens for other specialities too</Link>. Anatomy: HuBMAP Human Reference Atlas and BodyParts3D, © The Database Center for Life Science (both CC BY 4.0), simplified.
              </small>
            </section>

            <section className="lp-screens" aria-labelledby="screens-title">
              <h2 id="screens-title">What your staff will see</h2>
              {SCREENS.map(([src, width, height, role, text, alt]) => (
                <figure key={role}>
                  <button type="button" className="lp-zoom" onClick={() => enlarge(src, alt)} aria-label={`Enlarge the ${role.toLowerCase()} screen`}>
                    <img src={src} width={width} height={height} alt={alt} loading="lazy" />
                  </button>
                  <figcaption><b>{role}</b>{text}</figcaption>
                </figure>
              ))}
              <p>Screens from our test hospital, with made-up patients. Click one to enlarge it. <Link to="/features">See everything it does</Link>.</p>
              <dialog ref={viewer} className="lp-viewer" aria-label="Enlarged screen" onClick={() => viewer.current.close()}>
                <button type="button" autoFocus>Close</button>
                {big && <img src={big[0]} alt={big[1]} />}
              </dialog>
            </section>

            <HowContent />

            <section className="lp-price" aria-labelledby="price-title">
              <h2 id="price-title">One price for the whole team</h2>
              <p>It follows the number of doctors. Nurses, reception and other staff are free.</p>
              <Link className="hxp-lp-btn hxp-lp-btn--secondary" to="/pricing">See your price</Link>
            </section>

            <WhiteLabel />

            <FaqContent />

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
