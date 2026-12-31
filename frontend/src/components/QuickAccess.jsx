// Dashboard shortcuts (with Alt+number keys) and which doctors are in right now.
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { BedDouble, ClipboardList, FlaskConical, HeartPulse, Hourglass, Pill, Receipt, Stethoscope } from "lucide-react";
import { api } from "../utils/api";
import DoctorCards from "./DoctorCards";
import { useElastic } from "./motion/effects";
import "./QuickAccess.css";

// the pages this person's menu offers (set by the menu); null = not limited
export const MenuPaths = createContext(null);

const SHORTCUTS = [
  ["/opd-checkin", ClipboardList, "Check-in"],
  ["/active-visits", Hourglass, "Waiting list"],
  ["/opd-casesheets", HeartPulse, "Vitals"],
  ["/opd-consultation", Stethoscope, "Examine patient"],
  ["/billing", Receipt, "New bill"],
  ["/pharmacy/dispense", Pill, "Give medicines"],
  ["/sample-collection", FlaskConical, "Lab samples"],
  ["/ipd/admission", BedDouble, "Admit patient"],
];

export default function QuickAccess() {
  const allowed = useContext(MenuPaths);
  const navigate = useNavigate();
  const links = SHORTCUTS.filter(([to]) => !allowed || allowed.has(to));
  const [doctors, setDoctors] = useState(null);
  const [live, setLive] = useState(null);
  const strip = useRef(null);
  useElastic(strip, doctors?.length);

  useEffect(() => {
    const load = () => {
      api.get("/doctor-board").then((r) => setDoctors(r.data.data || [])).catch(() => {});
      api.get("/clinic-summary?range=today").then((r) => setLive(r.data.data)).catch(() => {});
    };
    load();
    const t = setInterval(load, 60000); // "online" changes through the day
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      const n = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1];
      if (!n || !e.altKey || e.ctrlKey || e.metaKey || !links[n - 1]) return;
      e.preventDefault();
      navigate(links[n - 1][0]);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const order = { in: 0, later: 1, out: 2 };
  const sorted = [...(doctors || [])].sort((a, b) => order[a.status] - order[b.status]);
  const online = sorted.filter((d) => d.status === "in").length;

  // a count links to its page only when that page is in this person's menu
  const counts = live?.labWaiting === undefined ? [] : [
    ["Patients waiting now", live.waitingNurse + live.waitingDoctor, `${live.waitingNurse} for nurse, ${live.waitingDoctor} for doctor`, "/active-visits", Hourglass],
    ["Free beds", live.totalBeds ? live.freeBeds : "—", live.totalBeds ? `out of ${live.totalBeds} beds` : "No beds added yet", "/ipd/bed-chart", BedDouble],
    ["Lab reports waiting", live.labWaiting, "Tests ordered, result not entered", "/sample-collection", FlaskConical],
  ];

  return (
    <>
      {links.length > 0 && (
        <nav className="hx-quick" aria-label="Shortcuts">
          {links.map(([to, Icon, label], i) => (
            <Link key={to} to={to}>
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
              <kbd>Alt {i + 1}</kbd>
            </Link>
          ))}
        </nav>
      )}
      {counts.length > 0 && (
        <div className="hx-live">
          {counts.map(([label, value, note, to, Icon]) => {
            const Tag = !allowed || allowed.has(to) ? Link : "div";
            return (
              <Tag key={label} to={Tag === Link ? to : undefined}>
                <Icon size={20} aria-hidden="true" />
                <span>{label}</span>
                <strong>{value}</strong>
                <small>{note}</small>
              </Tag>
            );
          })}
        </div>
      )}
      {doctors && (
        <section className="hx-doctors">
          <header>
            <strong>Doctors now</strong>
            {sorted.length > 0 && <span>{online} online, {sorted.length - online} not in</span>}
          </header>
          {sorted.length ? <div ref={strip}><DoctorCards doctors={sorted} row /></div> : <p>No doctors yet. Add doctors and their timings under Doctor Shifts.</p>}
        </section>
      )}
    </>
  );
}
