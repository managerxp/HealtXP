import { useEffect, useState } from "react";

// "clinic" = a short menu for a small clinic; "hospital" = everything. The account decides it at sign-up; nobody switches.
const KEY = "hx_mode";
export const getMode = () => (localStorage.getItem(KEY) === "clinic" ? "clinic" : "hospital");

// The mode always follows the logged-in account's type.
export const applyFacility = (user) => {
  if (!user) return;
  const want = user.facility_type === "clinic" ? "clinic" : "hospital";
  if (getMode() === want) return;
  try { localStorage.setItem(KEY, want); } catch { /* private mode */ }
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
