import { useEffect, useState } from "react";

// "clinic" = a short menu for a small clinic; "hospital" = everything.
// The server decides it from the number of doctors and overnight stays (backend/utils/teamPrice.js); nobody picks or sees the word.
const KEY = "hx_mode";
export const getMode = () => (localStorage.getItem(KEY) === "clinic" ? "clinic" : "hospital");

const SPECIALITY_KEY = "hx_speciality";
export const getSpeciality = () => localStorage.getItem(SPECIALITY_KEY) || "";

// Speciality screens, and who sees them. A single-speciality clinic hides the others; general, multi-speciality,
// hospitals and accounts with no speciality saved see everything. This tidies the menu only, it is not a permission.
const ONLY_FOR = {
  "/dental": ["dental-clinic"], "/eye": ["eye-clinic"], "/optical": ["eye-clinic"], "/pregnancy": ["gynaecology-clinic", "fertility-clinic"],
  "/ivf": ["fertility-clinic", "gynaecology-clinic"], "/child-health": ["paediatric-clinic"], "/diabetes": ["diabetology-clinic"],
  "/psychiatry": ["psychiatry-clinic"], "/ayurveda": ["ayurveda-clinic"], "/explain": ["cardiology-clinic", "neurology-clinic", "orthopaedic-clinic", "physiotherapy-clinic", "ent-clinic", "skin-clinic", "paediatric-clinic", "pulmonology-clinic"], // the others have theirs on their own page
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

// The pages a clinic needs for its day, by module. `true` = the whole module; a list = only those pages.
// Ward, theatre, ambulance, canteen and other hospital pages are left off so the menu stays short.
export const CLINIC_MENU = {
  Dashboard: true,
  Patients: true,
  "Patient Registration": true,
  OPD: ["/book-visit", "/opd-checkin", "/active-visits", "/opd-casesheets", "/opd-consultation", "/explain", "/opd-prescriptions", "/lab-reports",
    "/dental", "/eye", "/optical", "/diabetes", "/psychiatry", "/pregnancy", "/child-health", "/ivf", "/ayurveda"],
  Billing: ["/billing", "/payment"],
  Pharmacy: ["/pharmacy/prescriptions", "/pharmacy/dispense", "/pharmacy/stock"],
  Lab: ["/sample-collection", "/add-test-result-entry", "/lab-reports"],
  "Doctor Shifts": ["/doctor-shifts", "/upcoming-appointments"],
  HR: ["/employees", "/add-employee/basic"],
  Services: ["/revised-service-item-mapping", "/discount-master"],
  "Master Data": ["/add-department", "/consultancy-master"],
  Settings: ["/my-plan", "/practice-address", "/customization/prescription", "/customization/bill-receipt", "/customization/lab-report", "/holidays", "/patient-portal-link", "/security", "/go-live"],
};
// these clinics have no lab or medicine counter of their own
const NO_LAB_OR_PHARMACY = ["dental-clinic", "physiotherapy-clinic"];

export function clinicModules(modules, speciality = getSpeciality()) {
  return modules
    .filter((m) => CLINIC_MENU[m.label] && !(NO_LAB_OR_PHARMACY.includes(speciality) && (m.label === "Lab" || m.label === "Pharmacy")))
    .map((m) => {
      const keep = CLINIC_MENU[m.label];
      let items = keep === true ? m.items : m.items.filter((i) => keep.includes(i.path));
      if (NO_LAB_OR_PHARMACY.includes(speciality)) items = items.filter((i) => i.path !== "/lab-reports");
      return { ...m, items, hasChildren: m.hasChildren && items.length > 1 };
    })
    .filter((m) => m.items.length);
}
