import React, { useEffect } from "react";
import { Navigate, Link, useLocation } from "react-router-dom";
import { Flex, Spinner, Text } from "@chakra-ui/react";
import { useAuth } from "../context/AuthContext";
import healthxpLogo from "../assets/logo/healthxp-mark-light.svg";
import "./LandingPage.css";
import { FeaturesContent, PricingContent, HomePrice, FaqContent } from "./SitePages";
import ContactContent from "./Contact";
import SiteNav from "../components/SiteNav";
import ScrollHero from "../components/ScrollHero";
import { Journey, Roles, BackOffice, OnThePhone, Specialities, Safety, Morning } from "./HomeSections";
import WhiteLabel from "./WhiteLabel";

const SITE_PAGES = [
  ["/features", "Features"],
  ["/pricing", "Pricing"],
  ["/contact", "Contact us"],
];

const TITLES = { features: "Features | HealthXP hospital software", pricing: "Pricing | HealthXP hospital software", contact: "Contact us | HealthXP hospital software" };

const LandingPage = ({ page = "home" }) => {
  const { isAuthenticated, user, loading } = useAuth();
  // an address such as /#how-it-works opens at that section; other pages start at the top
  const { hash, key } = useLocation();
  useEffect(() => {
    const before = document.title;
    document.title = TITLES[page] || before;
    return () => { document.title = before; };
  }, [page]);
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

  return (
    <div className="hxp-lp">
      <SiteNav pages={SITE_PAGES} over={page === "home"} />

      {page === "home" && <ScrollHero />}

      <main id="top">
        {page !== "home" && <div className="hxp-lp-wrap lp-page">
          {page === "features" && <FeaturesContent />}
          {page === "pricing" && <PricingContent />}
          {page === "contact" && <ContactContent />}
        </div>}

        {page === "home" && (
          <>
            <Journey />
            <Roles />
            <BackOffice />
            <OnThePhone />
            <Specialities />
            <Safety />
            <HomePrice />
            <WhiteLabel />
            <FaqContent />
            <Morning />
          </>
        )}
      </main>

      <footer className="hxp-lp-footer">
        <div className="hxp-lp-wrap">
          <div className="lp-foot-name">
            <img src={healthxpLogo} alt="" width="44" height="44" />
            <p><b>HealthXP</b>Hospital software for clinics and hospitals</p>
          </div>
          <nav aria-label="Footer">
            {SITE_PAGES.map(([to, label]) => <Link key={to} to={to}>{label}</Link>)}
            <Link to="/login">Sign in</Link>
            <a href="/privacy">Privacy notice</a>
          </nav>
          <address>
            <a href="tel:+919679549136">+91 96795 49136</a>
            <a href="mailto:hello@managerxp.com">hello@managerxp.com</a>
          </address>
          <p className="lp-foot-legal">© {new Date().getFullYear()} ManagerXP Private Limited. Anatomy pictures are adapted from the HuBMAP Human Reference Atlas, BodyParts3D (© The Database Center for Life Science), OpenEar, and work by aellis43, rodrigogelmi and joekarava on Sketchfab, all <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>.</p>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
