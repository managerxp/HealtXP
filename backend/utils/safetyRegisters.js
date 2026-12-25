// The registers a hospital keeps for NABH-style quality and patient safety. Each is a short form; the same table stores them all.
// Starter set: check the wording and fields against your own NABH standards and edit here. Entries cannot be edited or deleted,
// only closed with the action taken, so the record stays trustworthy for an assessor.
const SEVERITY = ["Near miss", "No harm", "Minor harm", "Major harm", "Sentinel event"];
const yn = ["Yes", "No"];
export const REGISTERS = {
  incident: { label: "Incident / adverse event", severity: true, fields: [
    { key: "category", label: "Type of event", type: "select", required: true, options: ["Patient fall", "Medication event", "Surgery or procedure event", "Equipment failure", "Patient identification error", "Blood transfusion event", "Aggression or violence", "Other"] },
    { key: "patient", label: "Patient UMR or name (if involved)", type: "text" },
    { key: "what", label: "What happened", type: "textarea", required: true },
    { key: "immediate", label: "Immediate action taken", type: "textarea" } ] },
  medication_error: { label: "Medication error / near miss", severity: true, fields: [
    { key: "stage", label: "Where it happened", type: "select", required: true, options: ["Prescribing", "Dispensing", "Administration", "Storage"] },
    { key: "drug", label: "Medicine involved", type: "text", required: true },
    { key: "error", label: "Type of error", type: "select", required: true, options: ["Wrong drug", "Wrong dose", "Wrong patient", "Wrong time", "Wrong route", "Omitted dose", "Look-alike / sound-alike mix-up", "Other"] },
    { key: "reached", label: "Reached the patient", type: "select", required: true, options: yn },
    { key: "what", label: "What happened", type: "textarea", required: true } ] },
  fall: { label: "Patient fall", severity: true, fields: [
    { key: "patient", label: "Patient UMR or name", type: "text", required: true },
    { key: "riskScore", label: "Fall risk score before the fall", type: "number" },
    { key: "injury", label: "Injury", type: "select", required: true, options: ["None", "Bruise or graze", "Cut needing stitches", "Fracture", "Head injury", "Other"] },
    { key: "witnessed", label: "Witnessed", type: "select", options: yn } ] },
  hai: { label: "Hospital-acquired infection", severity: false, fields: [
    { key: "type", label: "Infection", type: "select", required: true, options: ["Catheter urinary tract infection (CAUTI)", "Central line bloodstream infection (CLABSI)", "Ventilator pneumonia (VAP)", "Surgical site infection (SSI)", "Other"] },
    { key: "patient", label: "Patient UMR or name", type: "text", required: true },
    { key: "organism", label: "Organism (if known)", type: "text" },
    { key: "deviceDays", label: "Days the device was in place", type: "number" } ] },
  hand_hygiene: { label: "Hand hygiene audit", severity: false, fields: [
    { key: "observed", label: "Opportunities observed", type: "number", required: true },
    { key: "compliant", label: "Times hand hygiene was done correctly", type: "number", required: true },
    { key: "group", label: "Staff group observed", type: "select", options: ["Doctors", "Nurses", "Other clinical staff", "Housekeeping", "Mixed"] } ] },
  sharps: { label: "Needle-stick / sharps injury", severity: false, fields: [
    { key: "staff", label: "Staff member", type: "text", required: true },
    { key: "device", label: "Device", type: "select", required: true, options: ["Hollow needle", "Suture needle", "Scalpel or blade", "Glass", "Other"] },
    { key: "source", label: "Source patient known", type: "select", options: yn },
    { key: "pep", label: "Post-exposure prophylaxis given", type: "select", options: yn } ] },
};
export { SEVERITY };

// → { error } or { summary, severity, details }
export function validateEntry(kind, body) {
  const reg = REGISTERS[kind];
  if (!reg) return { error: "Unknown register" };
  const details = {};
  for (const f of reg.fields) {
    let v = body.details?.[f.key];
    v = typeof v === "string" ? v.trim() : v;
    if (v === undefined || v === null || v === "") { if (f.required) return { error: `${f.label} is required` }; continue; }
    if (f.type === "number") { v = Number(v); if (!Number.isFinite(v) || v < 0) return { error: `${f.label} must be a number` }; }
    else { v = String(v).slice(0, 1000); if (f.type === "select" && !f.options.includes(v)) return { error: `${f.label}: choose one of the list` }; }
    details[f.key] = v;
  }
  if (kind === "hand_hygiene" && details.compliant > details.observed) return { error: "Correct hand hygiene cannot be more than the opportunities observed" };
  let severity = null;
  if (reg.severity) { severity = body.severity; if (!SEVERITY.includes(severity)) return { error: "Choose how serious it was" }; }
  const summary = String(body.summary || "").trim().slice(0, 300);
  if (!summary) return { error: "Write a one-line summary" };
  return { summary, severity, details };
}
