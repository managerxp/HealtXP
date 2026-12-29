// Parts of the product the super admin can leave out of a plan. A plan stores what it leaves OUT, so anything new is in
// every plan until someone unticks it. api = server routes it closes, pages = menu pages it hides.
import { tenant } from "../config/tenant.js";
import { billingId } from "./branches.js";
import pool from "../config/database.js";

export const FEATURES = [
  { key: "ipd", label: "Wards and admissions (IPD)", api: ["admissions", "ipd", "bed-allocations", "beds-master", "wards-master", "rooms-master", "floor-master", "building-master", "discharge-summaries", "ipd-discharge-clearances", "daily-notes", "mar"], pages: ["/ipd", "/building-master", "/floor-master", "/wards-master", "/rooms-master", "/bed-master", "/manage-beds"] },
  { key: "ot", label: "Surgery and theatre", api: ["ot", "surgery"], pages: ["/ot", "/surgery-orders"] },
  { key: "emergency", label: "Emergency and triage", api: ["emergency-patient", "emergency-triage", "emergency-vitals", "emergency-clinical-decisions"], pages: ["/emergency"] },
  { key: "ambulance", label: "Ambulance", api: ["ambulance"], pages: ["/ambulance"] },
  { key: "canteen", label: "Canteen counter", api: ["canteen"], pages: ["/canteen"] },
  { key: "lab", label: "Laboratory", api: ["lab-test-master", "lab-test-category", "lab-test-results", "lab-test-sample-collections", "lab-reports", "lab-labels", "lab-interpretation", "lab-flags", "lonic-codes"], pages: ["/lab-", "/lonic-codes", "/master-lab-tests", "/sample-collection", "/verify-sample", "/add-test-result-entry"] },
  { key: "radiology", label: "Radiology", api: ["radiology", "radiology-flags"], pages: ["/radiology"] },
  { key: "pharmacy", label: "Pharmacy", api: ["pharmacy", "drug-issues"], pages: ["/pharmacy"] },
  { key: "inventory", label: "Stores and purchases", api: ["purchase-requisitions", "purchase-entry", "purchase-analytics", "Inventory_Purchase_Stores_purchase-orders"], pages: ["/inventory", "/purchase", "/items-", "/master/"] },
  { key: "assets", label: "Equipment and assets", api: ["asset-master", "asset-movement-and-tracking", "asset-disposal", "equipment-master", "equipmentname-master", "amc-contract", "pm-schedule", "pm-execution", "pm-frequency", "pm-engineer-assignment", "breakdown", "calibration", "depreciation"], pages: ["/depreciation", "/equipment", "/asset"] },
  { key: "cssd", label: "Sterile supply (CSSD)", api: ["cssd", "cssd-masters"], pages: ["/cssd"] },
  { key: "blood", label: "Blood bank", api: ["blood", "blood-billing", "donor"], pages: ["/blood", "/donor"] },
  { key: "kitchen", label: "Diet and kitchen", api: ["kitchen", "diet-prescription", "diet-type-master", "food-items-master", "meal-template-master", "staff-meals"], pages: ["/diet", "/food", "/meal", "/kitchen", "/staff-meals"] },
  { key: "insurance", label: "Insurance and TPA claims", api: ["claims", "insurance", "insurance-master", "insurance-plan-master", "insurance-policy-rules", "insurance-procedure-limit", "insurance-reports", "preauth", "preauth-approval", "preauth-documents", "preauth-enhancement", "preauth-query", "preauth-status"], pages: ["/insurance", "/claims", "/preauth"] },
  { key: "hr", label: "HR and payroll", api: ["payroll", "attendance", "leaves", "leave-apply", "leave-type", "credit-leave", "appraisals", "tds"], pages: ["/payroll", "/attendance", "/my-attendance", "/salary-structure", "/my-payslips", "/hr-reports", "/leave-", "/credit-leave", "/appraisals"] },
  { key: "accounting", label: "Accounting", api: ["accounts"], pages: ["/finance"] },
  { key: "abdm", label: "ABHA and ABDM", api: ["abdm"], pages: ["/abdm"] },
  { key: "integrations", label: "Connect other systems (FHIR, HL7)", api: ["fhir-keys", "hl7"], pages: ["/fhir-keys", "/hl7"] },
  { key: "video", label: "Video visits", api: ["video-visits"], pages: ["/video-visits"] },
];
export const FEATURE_KEYS = FEATURES.map((f) => f.key);
// what a clinic plan leaves out until the super admin says otherwise
export const CLINIC_LEAVES_OUT = ["ipd", "ot", "emergency", "assets", "cssd", "blood", "kitchen"];

// the features the hospital's running plan leaves out; no running plan leaves nothing out (expiry is handled elsewhere)
// never part of a clinic, whatever its plan says
const NOT_FOR_CLINICS = ["ambulance", "canteen"];

export async function excludedFor(hospitalId) {
  const planOf = await billingId(hospitalId); // a covered branch has its main clinic's plan
  const { rows } = await tenant.exit(() => pool.query(`SELECT p.excluded_features FROM hospital_subscriptions s JOIN plans p ON p.plan_id = s.plan_id
    WHERE s.hospital_id = $1 AND s.status = 'active' AND s.ends_at > CURRENT_TIMESTAMP ORDER BY s.ends_at DESC, s.subscription_id DESC LIMIT 1`, [planOf]));
  const left = Array.isArray(rows[0]?.excluded_features) ? rows[0].excluded_features : [];
  const clinic = (await tenant.exit(() => pool.query("SELECT 1 FROM hospital_info WHERE hospital_id = $1 AND facility_type = 'clinic'", [hospitalId]))).rowCount > 0;
  return clinic ? [...new Set([...left, ...NOT_FOR_CLINICS])] : left;
}
// the left-out feature that a request path ("/admissions/4") belongs to, or null
export const closedBy = (path, excluded) => {
  const first = path.split("/")[1];
  return FEATURES.find((f) => excluded.includes(f.key) && f.api.includes(first)) || null;
};
export const hiddenPages = (excluded) => FEATURES.filter((f) => excluded.includes(f.key)).flatMap((f) => f.pages);
