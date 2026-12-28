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

  // Legal records. The one-line summary is written from the answers. Starter fields: check them against your state's rules.
  death: { label: "Death summary", severity: false, print: true, whenLabel: "Date and time of death",
    auto: (d) => `${d.patient}: ${d.causeA}`,
    fields: [
      { key: "patient", label: "Patient name and UMR", type: "text", required: true },
      { key: "ageSex", label: "Age and sex", type: "text", required: true },
      { key: "admitted", label: "Date of admission", type: "date" },
      { key: "causeA", label: "Cause of death (a): disease or condition that directly led to death", type: "text", required: true },
      { key: "causeB", label: "(b) due to", type: "text" },
      { key: "causeC", label: "(c) due to", type: "text" },
      { key: "other", label: "Other significant conditions", type: "text" },
      { key: "manner", label: "Manner of death", type: "select", required: true, options: ["Natural", "Accident", "Suicide", "Homicide", "Pending investigation", "Not yet known"] },
      { key: "course", label: "Summary of illness and treatment", type: "textarea", required: true },
      { key: "doctor", label: "Certifying doctor and registration number", type: "text", required: true },
      { key: "handedTo", label: "Body handed over to (name, relation, ID)", type: "text" } ] },
  mlc: { label: "Medico-legal case", severity: false, print: true, whenLabel: "Date and time the patient arrived",
    auto: (d) => `${d.patient}: ${d.caseType}`,
    fields: [
      { key: "patient", label: "Patient name and UMR", type: "text", required: true },
      { key: "ageSex", label: "Age and sex", type: "text", required: true },
      { key: "caseType", label: "Type of case", type: "select", required: true, options: ["Road traffic accident", "Assault", "Poisoning", "Burns", "Suicide attempt", "Sexual offence", "Fall from height", "Industrial accident", "Brought dead", "Other"] },
      { key: "broughtBy", label: "Brought by (name, relation, phone)", type: "text", required: true },
      { key: "history", label: "History as told (and by whom)", type: "textarea", required: true },
      { key: "identification", label: "Two identification marks", type: "textarea", required: true },
      { key: "findings", label: "Injuries and examination findings", type: "textarea", required: true },
      { key: "police", label: "Police station informed", type: "text", required: true },
      { key: "informed", label: "Informed when, by whom, and officer or diary number", type: "text", required: true },
      { key: "samples", label: "Samples or articles preserved, and handed to whom", type: "textarea" },
      { key: "doctor", label: "Examining doctor and registration number", type: "text", required: true } ] },
  controlled_drug: { label: "Controlled drug register", severity: false,
    auto: (d) => `${d.drug}: ${d.movement.toLowerCase()} ${d.quantity} ${d.unit.toLowerCase()}`,
    check: (d) => {
      if (!(d.quantity > 0)) return "Quantity must be more than zero";
      if (d.movement === "Given to patient" && !(d.patient && d.prescriber)) return "Name the patient and the prescribing doctor";
      if (!["Opening stock", "Received"].includes(d.movement) && !d.witness) return "Name a second person as witness";
      if (d.movement.startsWith("Correction") && !d.remarks) return "Write the reason for the correction";
    },
    fields: [
      { key: "drug", label: "Medicine and strength (for example Morphine 10 mg/ml)", type: "text", required: true },
      { key: "movement", label: "What happened", type: "select", required: true, options: ["Opening stock", "Received", "Given to patient", "Returned to supplier", "Wasted or destroyed", "Correction (add)", "Correction (remove)"] },
      { key: "quantity", label: "Quantity", type: "number", required: true },
      { key: "unit", label: "Unit", type: "select", required: true, options: ["Ampoules", "Vials", "Tablets", "Capsules", "Patches", "Bottles", "ml", "mg"] },
      { key: "batch", label: "Batch number", type: "text" },
      { key: "source", label: "Supplier or bill number (when received)", type: "text" },
      { key: "patient", label: "Patient name and UMR (when given)", type: "text" },
      { key: "prescriber", label: "Prescribing doctor (when given)", type: "text" },
      { key: "witness", label: "Witness (needed when stock goes out or is corrected)", type: "text" },
      { key: "remarks", label: "Remarks", type: "textarea" },
      { key: "balance", label: "Balance after", type: "number", computed: true } ] },
};

const OUT = ["Given to patient", "Returned to supplier", "Wasted or destroyed", "Correction (remove)"];
// the running stock of one controlled drug; `last` is the details of its previous entry → { error } or { balance }
export function stockAfter(last, d) {
  if (last && d.movement === "Opening stock") return { error: "This medicine already has a balance. Use Received or a correction." };
  if (last && last.unit !== d.unit) return { error: `This medicine is counted in ${last.unit.toLowerCase()}` };
  const have = last?.balance ?? 0;
  const balance = Math.round((have + (OUT.includes(d.movement) ? -d.quantity : d.quantity)) * 1000) / 1000;
  return balance < 0 ? { error: `Only ${have} ${d.unit.toLowerCase()} in stock` } : { balance };
}
export { SEVERITY };

// → { error } or { summary, severity, details }
export function validateEntry(kind, body) {
  const reg = REGISTERS[kind];
  if (!reg) return { error: "Unknown register" };
  const details = {};
  for (const f of reg.fields) {
    if (f.computed) continue;
    let v = body.details?.[f.key];
    v = typeof v === "string" ? v.trim() : v;
    if (v === undefined || v === null || v === "") { if (f.required) return { error: `${f.label} is required` }; continue; }
    if (f.type === "number") { v = Number(v); if (!Number.isFinite(v) || v < 0) return { error: `${f.label} must be a number` }; }
    else if (f.type === "date") { if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return { error: `${f.label}: choose a date` }; }
    else { v = String(v).slice(0, f.type === "textarea" ? 4000 : 1000); if (f.type === "select" && !f.options.includes(v)) return { error: `${f.label}: choose one of the list` }; }
    details[f.key] = v;
  }
  if (kind === "hand_hygiene" && details.compliant > details.observed) return { error: "Correct hand hygiene cannot be more than the opportunities observed" };
  let severity = null;
  if (reg.severity) { severity = body.severity; if (!SEVERITY.includes(severity)) return { error: "Choose how serious it was" }; }
  const wrong = reg.check?.(details);
  if (wrong) return { error: wrong };
  const summary = String(reg.auto ? reg.auto(details) : body.summary || "").trim().slice(0, 300);
  if (!summary) return { error: "Write a one-line summary" };
  return { summary, severity, details };
}
