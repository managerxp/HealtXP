// The website's header: one row at every width. Links that do not fit move into a full-screen menu.
import React, { useEffect, useState } from "react";
import { Link, NavLink, useLocation } from "react-router-dom";
import { Menu, X } from "lucide-react";
import ThemeToggle from "./ui/ThemeToggle";
import logo from "../assets/logo/healthxp-mark-light.svg";
import "./SiteNav.css";

// over: the page starts with a dark full-screen picture, so the bar is see-through until that has scrolled away
export default function SiteNav({ pages, over }) {
  const [scrolled, setScrolled] = useState(false), [open, setOpen] = useState(false);
  const { pathname } = useLocation();

  useEffect(() => {
    // see-through over the night picture; solid from the moment it is morning in it, at the same point as in ScrollHero
    const onScroll = () => {
      const r = document.querySelector(".sh")?.getBoundingClientRect(), travel = r ? r.height - window.innerHeight : 0;
      setScrolled(!r || r.bottom < 72 || (travel > 0 && -r.top / travel >= 0.68));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [pathname]);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const wide = window.matchMedia("(min-width: 1081px)"), onWide = () => wide.matches && setOpen(false);
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [open]);

  const links = pages.map(([to, label]) => <NavLink key={to} to={to} onClick={() => setOpen(false)}>{label}</NavLink>);
  return (
    <header className={`sn${over && !scrolled && !open ? " sn--over" : ""}`}>
      <nav className="sn-bar" aria-label="Primary">
        <Link to="/" className="sn-brand">
          <img src={logo} alt="" />
          <span>HealthXP<small>by ManagerXP</small></span>
        </Link>
        <div className="sn-links">{links}</div>
        <div className="sn-actions">
          <ThemeToggle />
          <Link className="sn-signin" to="/login">Sign in</Link>
          <Link className="sn-cta" to="/login?mode=signup"><span className="sn-long">Start free trial</span><span className="sn-short">Free trial</span></Link>
          <button type="button" className="sn-burger" aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open} aria-controls="sn-menu" onClick={() => setOpen((o) => !o)}>
            {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
          </button>
        </div>
      </nav>
      {open && (
        <div className="sn-sheet" id="sn-menu">
          {links}
          <div className="sn-sheet-end">
            <Link className="sn-cta" to="/login?mode=signup">Start free trial</Link>
            <Link className="sn-signin" to="/login">Sign in</Link>
            <ThemeToggle />
          </div>
        </div>
      )}
    </header>
  );
}
