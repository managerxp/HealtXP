// Plain FHIR R4 resources built from our own rows, for the read-only /fhir API that other systems call.
// ponytail: codes are LOINC for vitals and ICD-10 where the visit holds one; medicines and lab names go out as text because we hold no drug or test code map.
import { gender, person } from "./fhirCommon.js";

const LOINC = "http://loinc.org";
const UCUM = "http://unitsofmeasure.org";
const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : undefined);
const at = (d) => (d ? new Date(d).toISOString() : undefined);
const num = (v) => (v === null || v === undefined || v === "" || !Number.isFinite(Number(v)) ? null : Number(v));
const q = (value, unit, code) => ({ value, unit, system: UCUM, code: code || unit });
const subject = (id) => ({ reference: `Patient/${id}` });

export const patientRes = (p) => ({
  resourceType: "Patient", id: String(p.patient_id),
  identifier: [{ type: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v2-0203", code: "MR" }] }, system: "urn:healthxp:umr", value: p.umr_no },
    ...(p.abha_id ? [{ system: "https://healthid.abdm.gov.in", value: p.abha_id }] : [])],
  name: person(p.first_name, p.last_name), gender: gender(p.gender),
  ...(p.date_of_birth ? { birthDate: day(p.date_of_birth) } : {}),
  ...(p.phone ? { telecom: [{ system: "phone", value: p.phone, use: "mobile" }] } : {}),
});

export const encounterRes = (v) => ({
  resourceType: "Encounter", id: String(v.visit_id), status: v.visit_status === "completed" || v.queue_stage === "completed" ? "finished" : "in-progress",
  class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "AMB", display: "ambulatory" },
  subject: subject(v.patient_id), period: { start: at(v.visit_date) },
  ...(v.cheif_complaint ? { reasonCode: [{ text: v.cheif_complaint }] } : {}),
});

export const conditionRes = (v) => ({
  resourceType: "Condition", id: `c${v.visit_id}`,
  clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
  code: { text: v.diagnosis, ...(v.icd_code ? { coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: v.icd_code }] } : {}) },
  subject: subject(v.patient_id), encounter: { reference: `Encounter/${v.visit_id}` }, recordedDate: at(v.visit_date),
});

const VITAL_CATEGORY = [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "vital-signs" }] }];
const LAB_CATEGORY = [{ coding: [{ system: "http://terminology.hl7.org/CodeSystem/observation-category", code: "laboratory" }] }];

// one row of opd_vitals becomes one Observation per reading that was taken
export function vitalObservations(r) {
  const base = { resourceType: "Observation", status: "final", category: VITAL_CATEGORY, subject: subject(r.patient_id),
    ...(r.visit_id ? { encounter: { reference: `Encounter/${r.visit_id}` } } : {}), effectiveDateTime: at(r.created_at) };
  const one = (key, loinc, name, value, unit, ucum) => num(value) === null ? [] : [{ ...base, id: `v${r.vital_id}-${key}`, code: { coding: [{ system: LOINC, code: loinc, display: name }], text: name }, valueQuantity: q(num(value), unit, ucum) }];
  const sys = num(r.blood_pressure_systolic), dia = num(r.blood_pressure_diastolic);
  const t = num(r.temperature);
  return [
    ...(sys !== null && dia !== null ? [{ ...base, id: `v${r.vital_id}-bp`, code: { coding: [{ system: LOINC, code: "85354-9", display: "Blood pressure" }], text: "Blood pressure" },
      component: [{ code: { coding: [{ system: LOINC, code: "8480-6", display: "Systolic" }] }, valueQuantity: q(sys, "mmHg", "mm[Hg]") },
        { code: { coding: [{ system: LOINC, code: "8462-4", display: "Diastolic" }] }, valueQuantity: q(dia, "mmHg", "mm[Hg]") }] }] : []),
    ...one("hr", "8867-4", "Heart rate", r.heart_rate, "beats/minute", "/min"),
    ...one("rr", "9279-1", "Respiratory rate", r.respiratory_rate, "breaths/minute", "/min"),
    ...one("spo2", "2708-6", "Oxygen saturation", r.spo2, "%", "%"),
    // ponytail: no unit is stored; anything above 50 can only be Fahrenheit
    ...(t === null ? [] : one("temp", "8310-5", "Body temperature", t, t > 50 ? "degF" : "Cel", t > 50 ? "[degF]" : "Cel")),
    ...one("wt", "29463-7", "Body weight", r.weight, "kg"),
    ...one("ht", "8302-2", "Body height", r.height, "cm"),
    ...one("glu", "2339-0", "Blood glucose", r.blood_glucose, "mg/dL", "mg/dL"),
  ];
}

// a lab result row holds {testName: value | {value, unit}} and the matching ranges
export function labObservations(r) {
  return Object.entries(r.result_data || {}).map(([name, v], i) => {
    const val = v && typeof v === "object" ? v.value : v, unit = v && typeof v === "object" ? v.unit : undefined, n = num(val), range = r.ranges_data?.[name];
    return { resourceType: "Observation", id: `l${r.result_id}-${i}`, status: "final", category: LAB_CATEGORY, code: { text: name }, subject: subject(r.patient_id),
      ...(r.visit_id ? { encounter: { reference: `Encounter/${r.visit_id}` } } : {}), effectiveDateTime: at(r.result_entry_date),
      ...(n !== null ? { valueQuantity: { value: n, ...(unit ? { unit } : {}) } } : { valueString: String(val ?? "") }),
      ...(range ? { referenceRange: [{ text: typeof range === "object" ? JSON.stringify(range) : String(range) }] } : {}),
      ...(r.test_name ? { note: [{ text: `Test: ${r.test_name}` }] } : {}) };
  });
}

export function medicationRequests(p) {
  const meds = Array.isArray(p.medicine) ? p.medicine : [];
  return meds.flatMap((m, i) => {
    const name = m?.drug_name || m?.generic_name;
    if (!name) return [];
    const text = [m.dosage, m.frequency, m.no_of_days ? `for ${m.no_of_days} days` : "", m.food_timing, m.instructions].filter(Boolean).join(", ");
    return [{ resourceType: "MedicationRequest", id: `p${p.prescription_id}-${i}`, status: "active", intent: "order", medicationCodeableConcept: { text: name },
      subject: subject(p.patient_id), ...(p.visit_id ? { encounter: { reference: `Encounter/${p.visit_id}` } } : {}), authoredOn: at(p.prescription_date),
      ...(text ? { dosageInstruction: [{ text }] } : {}) }];
  });
}

export const searchset = (base, resources, path) => ({
  resourceType: "Bundle", type: "searchset", total: resources.length,
  entry: resources.map((resource) => ({ fullUrl: `${base}/${path || resource.resourceType}/${resource.id}`, resource, search: { mode: "match" } })),
});

export const outcome = (code, text) => ({ resourceType: "OperationOutcome", issue: [{ severity: "error", code, diagnostics: text }] });

export const capability = (base, hospital) => ({
  resourceType: "CapabilityStatement", status: "active", date: new Date().toISOString().slice(0, 10), kind: "instance", fhirVersion: "4.0.1",
  format: ["json"], implementation: { description: `${hospital || "HealthXP"} read-only FHIR API`, url: base },
  rest: [{ mode: "server", security: { description: "Send the access key as: Authorization: Bearer <key>" },
    resource: [
      { type: "Patient", interaction: [{ code: "read" }, { code: "search-type" }], searchParam: [{ name: "name", type: "string" }, { name: "identifier", type: "token" }, { name: "phone", type: "string" }] },
      { type: "Encounter", interaction: [{ code: "read" }, { code: "search-type" }], searchParam: [{ name: "patient", type: "reference" }] },
      { type: "Observation", interaction: [{ code: "search-type" }], searchParam: [{ name: "patient", type: "reference" }, { name: "category", type: "token" }] },
      { type: "MedicationRequest", interaction: [{ code: "search-type" }], searchParam: [{ name: "patient", type: "reference" }] },
      { type: "Condition", interaction: [{ code: "search-type" }], searchParam: [{ name: "patient", type: "reference" }] },
    ] }],
});
