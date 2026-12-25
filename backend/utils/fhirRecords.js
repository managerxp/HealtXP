// ABDM record bundles other than the OP consultation: lab report, pharmacy-style invoice, discharge summary.
// Shapes follow NRCeS's DiagnosticReport-Lab, InvoiceRecord and DischargeSummary examples (nrces.in/ndhm/fhir/r4).
// ponytail: everything is plain text, no LOINC / SNOMED codes (we hold no mapping), and no PDF attachment. ABDM's validator may want codes; not yet run against it.
import { P, SNOMED, uuid, ref, iso, entry, parties, documentBundle, checkBundle } from "./fhirCommon.js";

const section = (title, code, display, ids) => ({ title, code: { coding: [{ system: SNOMED, code, display }] }, entry: ids.map(ref) });
const composition = (id, profile, code, display, text, title, when, d, sections) => ({
  resourceType: "Composition", meta: { profile: [P + profile] }, identifier: { system: "https://ndhm.in/phr", value: uuid() }, status: "final",
  type: { coding: [{ system: SNOMED, code, display }], text }, subject: ref(id.pat), date: when, author: [ref(id.prac)], title, custodian: ref(id.org), section: sections,
});
const asText = (x) => (typeof x === "string" ? x : x?.name || x?.condition_name || x?.text || x?.procedure_name || x?.description || "").trim();
const list = (x) => (Array.isArray(x) ? x : x ? [x] : []).map((v) => (typeof v === "object" && v !== null ? v : { name: String(v) }));

// d: { hospital, patient, doctor, visit:{visit_date}, results:[{test_name, result_entry_date, result_data, ranges_data, remarks}] }
export function buildLabBundle(d) {
  const id = { comp: uuid(), prac: uuid(), org: uuid(), pat: uuid() };
  const { pat, org, prac } = parties(d, id);
  const when = iso(d.results[0]?.result_entry_date || d.visit.visit_date), entries = [], reports = [];
  for (const r of d.results) {
    const obs = Object.entries(r.result_data || {}).map(([name, v]) => {
      const oid = uuid(), val = v && typeof v === "object" ? v.value : v, unit = v && typeof v === "object" ? v.unit : undefined, num = Number(val);
      const range = r.ranges_data?.[name];
      entries.push(entry(oid, { resourceType: "Observation", meta: { profile: [P + "Observation"] }, status: "final", code: { text: name }, subject: ref(id.pat), effectiveDateTime: iso(r.result_entry_date || d.visit.visit_date),
        performer: [ref(id.org)], ...(val !== "" && val != null && Number.isFinite(num) ? { valueQuantity: { value: num, ...(unit ? { unit } : {}) } } : { valueString: String(val ?? "") }),
        ...(range ? { referenceRange: [{ text: typeof range === "object" ? JSON.stringify(range) : String(range) }] } : {}) }));
      return oid;
    });
    const rid = uuid();
    entries.push(entry(rid, { resourceType: "DiagnosticReport", meta: { profile: [P + "DiagnosticReportLab"] }, status: "final", category: [{ text: "Laboratory" }], code: { text: r.test_name },
      subject: ref(id.pat), issued: iso(r.result_entry_date || d.visit.visit_date), performer: [ref(id.org)], resultsInterpreter: [ref(id.prac)], result: obs.map(ref), ...(r.remarks ? { conclusion: r.remarks } : {}) }));
    reports.push(rid);
  }
  const comp = composition(id, "DiagnosticReportRecord", "721981007", "Diagnostic studies report", "Diagnostic Report- Lab", "Lab report", when, d, [section("Laboratory report", "721981007", "Diagnostic studies report", reports)]);
  const bundle = documentBundle(comp, id, [entry(id.pat, pat), entry(id.prac, prac), entry(id.org, org), ...entries], when);
  return { bundle, problems: d.results.length ? checkBundle(bundle) : ["No lab results are recorded for this visit"] };
}

// d: { hospital, patient, doctor, visit:{visit_date}, invoice:{invoice_number, invoice_date, total_amount, final_amount, is_paid}, items:[{service_name, quantity, unit_price, total_price}] }
export function buildInvoiceBundle(d) {
  const id = { comp: uuid(), prac: uuid(), org: uuid(), pat: uuid(), inv: uuid() };
  const { pat, org, prac } = parties(d, id);
  const when = iso(d.invoice.invoice_date), entries = [];
  const money = (n) => ({ value: Number(n), currency: "INR" });
  const lineItem = d.items.map((it, i) => {
    const cid = uuid();
    entries.push(entry(cid, { resourceType: "ChargeItem", meta: { profile: [P + "ChargeItem"] }, status: "billed", code: { text: it.service_name }, subject: ref(id.pat), quantity: { value: Number(it.quantity) } }));
    return { sequence: i + 1, chargeItemReference: { ...ref(cid), display: it.service_name }, priceComponent: [{ type: "base", amount: money(it.unit_price) }] };
  });
  const inv = { resourceType: "Invoice", meta: { profile: [P + "Invoice"] }, identifier: [{ value: d.invoice.invoice_number }], status: d.invoice.is_paid ? "balanced" : "issued", subject: ref(id.pat), date: when,
    participant: [{ actor: ref(id.prac) }], lineItem, totalNet: money(d.invoice.final_amount ?? d.invoice.total_amount), totalGross: money(d.invoice.total_amount) };
  const comp = { ...composition(id, "InvoiceRecord", "", "", "Invoice Record", "Invoice Record", when, d, [{ title: "Invoice details", entry: [ref(id.inv)] }]), type: { text: "Invoice Record" } };
  const bundle = documentBundle(comp, id, [entry(id.pat, pat), entry(id.prac, prac), entry(id.org, org), entry(id.inv, inv), ...entries], when);
  return { bundle, problems: d.items.length ? checkBundle(bundle) : ["The invoice has no items"] };
}

// d: { hospital, patient, doctor, summary:{discharge_date, admission_time, discharge_type, final_diagnosis_text, procedures_done, procedures_performed, medications_prescribed, treatment_summary, advice_on_discharge, follow_up_instructions, follow_up_date} }
export function buildDischargeBundle(d) {
  const id = { comp: uuid(), prac: uuid(), org: uuid(), pat: uuid(), enc: uuid() };
  const { pat, org, prac } = parties(d, id);
  const s = d.summary, when = iso(s.discharge_date), entries = [], sections = [];
  const enc = { resourceType: "Encounter", meta: { profile: [P + "Encounter"] }, status: "finished", class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "IMP", display: "inpatient encounter" }, subject: ref(id.pat),
    period: { ...(s.admission_time ? { start: iso(s.admission_time) } : {}), end: when }, ...(s.discharge_type ? { hospitalization: { dischargeDisposition: { text: s.discharge_type } } } : {}) };
  const add = (resource) => { const x = uuid(); entries.push(entry(x, resource)); return x; };
  const dx = list(s.final_diagnosis_text).map((x) => add({ resourceType: "Condition", meta: { profile: [P + "Condition"] }, clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
    code: { ...(x.icd_code ? { coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: x.icd_code, display: asText(x) }] } : {}), text: asText(x) }, subject: ref(id.pat) }));
  if (dx.length) sections.push(section("Medical History", "1003642006", "Past medical history section", dx));
  const procs = [...list(s.procedures_done), ...list(s.procedures_performed)].filter((x) => asText(x)).map((x) => add({ resourceType: "Procedure", meta: { profile: [P + "Procedure"] }, status: "completed", code: { text: asText(x) }, subject: ref(id.pat) }));
  if (procs.length) sections.push(section("Procedures", "1003640003", "History of past procedure section", procs));
  const meds = list(s.medications_prescribed).filter((x) => x.generic_name || x.drug_name || x.name).map((x) => add({ resourceType: "MedicationRequest", meta: { profile: [P + "MedicationRequest"] }, status: "active", intent: "order",
    medicationCodeableConcept: { text: x.drug_name || x.generic_name || x.name }, subject: ref(id.pat), authoredOn: when.slice(0, 10), requester: ref(id.prac),
    ...([x.dosage, x.frequency, x.no_of_days ? `for ${x.no_of_days} days` : "", x.instructions].filter(Boolean).length ? { dosageInstruction: [{ text: [x.dosage, x.frequency, x.no_of_days ? `for ${x.no_of_days} days` : "", x.instructions].filter(Boolean).join(", ") }] } : {}) }));
  if (meds.length) sections.push(section("Medications", "1003606003", "Medication history section", meds));
  const plan = [s.treatment_summary, s.advice_on_discharge, s.follow_up_instructions, s.follow_up_date ? `Follow up on ${iso(s.follow_up_date).slice(0, 10)}` : ""].filter((t) => t && String(t).trim());
  if (plan.length) sections.push(section("Care Plan", "734163000", "Care plan", [add({ resourceType: "CarePlan", meta: { profile: [P + "CarePlan"] }, status: "completed", intent: "plan", title: "Discharge plan", description: plan.join("\n"), subject: ref(id.pat) })]));
  const comp = { ...composition(id, "DischargeSummaryRecord", "373942005", "Discharge summary", "Discharge Summary", "Discharge Summary", when, d, sections), encounter: ref(id.enc) };
  const bundle = documentBundle(comp, id, [entry(id.prac, prac), entry(id.org, org), entry(id.pat, pat), entry(id.enc, enc), ...entries], when);
  return { bundle, problems: checkBundle(bundle) };
}
