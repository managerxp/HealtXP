import { useEffect, useState } from "react";

// "clinic" = a short menu for a small clinic; "hospital" = everything. The account decides it at sign-up; nobody switches.
const KEY = "hx_mode";
export const getMode = () => (localStorage.getItem(KEY) === "clinic" ? "clinic" : "hospital");

const SPECIALITY_KEY = "hx_speciality";
export const getSpeciality = () => localStorage.getItem(SPECIALITY_KEY) || "";

// Speciality screens, and who sees them. A single-speciality clinic hides the others; general, multi-speciality,
// hospitals and accounts with no speciality saved see everything. This tidies the menu only, it is not a permission.
const ONLY_FOR = {
  "/dental": ["dental-clinic"], "/eye": ["eye-clinic"], "/optical": ["eye-clinic"], "/pregnancy": ["gynaecology-clinic", "fertility-clinic"],
  "/ivf": ["fertility-clinic", "gynaecology-clinic"], "/child-health": ["paediatric-clinic"], "/diabetes": ["diabetology-clinic"],
  "/psychiatry": ["psychiatry-clinic"], "/ayurveda": ["ayurveda-clinic"],
};
const SEES_ALL = ["", "general-clinic", "multi-speciality-clinic", "general-hospital", "multi-speciality-hospital"];
export const specialityModules = (modules, speciality = getSpeciality()) => {
  const single = !SEES_ALL.includes(speciality) && speciality.endsWith("-clinic");
  if (!single) return modules;
  return modules.map((m) => ({ ...m, items: m.items.filter((i) => !ONLY_FOR[i.path] || ONLY_FOR[i.path].includes(speciality)) })).filter((m) => m.items.length);
};

// The mode always follows the logged-in account's type.
export const applyFacility = (user) => {
  if (!user) return;
  const want = user.facility_type === "clinic" ? "clinic" : "hospital";
  const speciality = user.speciality || "";
  if (getMode() === want && getSpeciality() === speciality) return;
  try { localStorage.setItem(KEY, want); localStorage.setItem(SPECIALITY_KEY, speciality); } catch { /* private mode */ }
  window.dispatchEvent(new Event("hx-mode"));
};

export function useMode() {
  const [mode, setMode] = useState(getMode);
  useEffect(() => {
    const sync = () => setMode(getMode());
    window.addEventListener("hx-mode", sync);
    return () => window.removeEventListener("hx-mode", sync);
  }, []);
  return [mode];
}

// Pages a clinic needs, by module. `true` = the whole module; a list = only those pages.
export const CLINIC_MENU = {
  Dashboard: true,
  Patients: true,
  "Patient Registration": true,
  OPD: true,
  Billing: ["/payment", "/billing"],
  Pharmacy: ["/pharmacy/prescriptions", "/pharmacy/dispense", "/pharmacy/stock"],
  Lab: ["/sample-collection", "/add-test-result-entry", "/lab-reports"],
  "Doctor Shifts": ["/upcoming-appointments", "/doctor-shifts"],
  "Master Data": true,
  "My Plan": true,
};

export function clinicModules(modules) {
  return modules
    .filter((m) => CLINIC_MENU[m.label])
    .map((m) => {
      const keep = CLINIC_MENU[m.label];
      const items = keep === true ? m.items : m.items.filter((i) => keep.includes(i.path));
      return { ...m, items, hasChildren: m.hasChildren && items.length > 1 };
    })
    .filter((m) => m.items.length);
}
