// The server's permissions keep every clinical page under "OPD". This only sorts them for the eye:
// OPD in the order a visit happens, specialties together, hospital services together.
const OPD = ["/book-visit", "/opd-checkin", "/opd-casesheets", "/opd-consultation", "/explain", "/opd-prescriptions", "/lab-reports",
  "/active-visits", "/nursing", "/monitoring-dashboard", "/waiting-room-control", "/referral-tracker", "/video-visits", "/custom-forms"];
// daily lab work first, in order; set-up pages after
const LAB = ["/sample-collection", "/verify-sample", "/add-test-result-entry", "/lab-interpretation", "/lab-interpretation-verification", "/lab-reports"];
const inOrder = (items, order) => {
  const at = (i) => order.indexOf(i.path) + 1 || order.length + 1;
  return [...items].sort((a, b) => at(a) - at(b));
};
const MOVE = {
  "Specialty Care": ["/dental", "/eye", "/diabetes", "/psychiatry", "/pregnancy", "/child-health", "/ivf"],
  "Hospital Services": ["/ambulance", "/staff-meals"],
  Pharmacy: ["/optical", "/ayurveda"],
  HR: ["/appraisals"],
  Settings: ["/fhir-keys", "/hl7"],
};

export function groupMenu(modules) {
  const out = modules.map((m) => (m.label === "Lab" ? { ...m, items: inOrder(m.items, LAB) } : { ...m }));
  const opd = out.find((m) => m.label === "OPD");
  if (!opd) return out;
  // the canteen is kept out of the menu; its page still opens at /canteen
  let rest = opd.items.filter((i) => i.path !== "/canteen");
  for (const [label, paths] of Object.entries(MOVE)) {
    const moved = paths.map((p) => rest.find((i) => i.path === p)).filter(Boolean);
    if (!moved.length) continue;
    rest = rest.filter((i) => !moved.includes(i));
    const target = out.find((m) => m.label === label);
    if (target) target.items = [...target.items, ...moved];
    else out.splice(out.findIndex((m) => m.label === "OPD") + 1, 0, { label, section: "care", hasChildren: true, items: moved });
  }
  opd.items = inOrder(rest, OPD);
  return out.filter((m) => m.items.length);
}
