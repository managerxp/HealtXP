import { useEffect, useState } from "react";

// "clinic" = a short menu for a small clinic; "hospital" = everything. Remembered per browser.
const KEY = "hx_mode";
export const getMode = () => (localStorage.getItem(KEY) === "clinic" ? "clinic" : "hospital");

// A clinic account always sees the short menu; at login a hospital account starts on the full one.
export const applyFacility = (user, atLogin = false) => {
  const want = user?.facility_type === "clinic" ? "clinic" : atLogin ? "hospital" : null;
  if (!want || getMode() === want) return;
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
  const change = (next) => {
    try { localStorage.setItem(KEY, next); } catch { /* private mode */ }
    window.dispatchEvent(new Event("hx-mode"));
  };
  return [mode, change];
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
