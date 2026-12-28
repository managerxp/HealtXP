// ABDM OP consultation record as a FHIR document bundle (the shape of NRCeS's OPConsultNote example, profiles from nrces.in/ndhm/fhir/r4).
// Pure: gets plain rows, returns the bundle plus a list of problems. Nothing here reads the database or the network.
// ponytail: medicines and complaints go out as text only (no SNOMED code) because we hold no SNOMED mapping; diagnoses carry their ICD-10 code.
// ABDM's validator may ask for codes: add a mapping then. Not yet checked against ABDM's validator.
import { P, SNOMED, uuid, ref, iso, entry, parties, documentBundle, checkBundle } from "./fhirCommon.js";
export { checkBundle };

// in: { hospital:{name,facilityId}, patient:{first_name,last_name,gender,date_of_birth,umr_no,abha_id,abha_address,phone}, doctor:{first_name,last_name,id},
//       visit:{visit_id,visit_date,cheif_complaint,diagnosis,icd_codes}, prescriptions:[{prescription_date,medicine:[{drug_name,generic_name,dosage,frequency,no_of_days,food_timing,instructions}]}] }
export function buildOpConsultBundle(d) {
  const id = { comp: uuid(), prac: uuid(), org: uuid(), pat: uuid(), enc: uuid() };
  const when = iso(d.visit.visit_date);
  const entries = [], sections = [];
  const { pat, org, prac } = parties(d, id);
  const enc = { resourceType: "Encounter", meta: { profile: [P + "Encounter"] }, status: "finished", class: { system: "http://terminology.hl7.org/CodeSystem/v3-ActCode", code: "AMB", display: "ambulatory" }, subject: ref(id.pat), period: { start: when } };

  if (d.visit.cheif_complaint?.trim()) {
    const cid = uuid();
    entries.push(entry(cid, { resourceType: "Condition", meta: { profile: [P + "Condition"] }, clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] }, code: { text: d.visit.cheif_complaint.trim() }, subject: ref(id.pat) }));
    sections.push({ title: "Chief complaints", code: { coding: [{ system: SNOMED, code: "422843007", display: "Chief complaint section" }] }, entry: [ref(cid)] });
  }
  const dx = (Array.isArray(d.visit.icd_codes) ? d.visit.icd_codes : []).filter((c) => c?.icd_code);
  if (dx.length || d.visit.diagnosis?.trim()) {
    const ids = (dx.length ? dx : [{ condition_name: d.visit.diagnosis.trim() }]).map((c) => {
      const cid = uuid();
      entries.push(entry(cid, { resourceType: "Condition", meta: { profile: [P + "Condition"] }, clinicalStatus: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/condition-clinical", code: "active" }] },
        code: { ...(c.icd_code ? { coding: [{ system: "http://hl7.org/fhir/sid/icd-10", code: c.icd_code, display: c.condition_name }] } : {}), text: c.condition_name || d.visit.diagnosis }, subject: ref(id.pat) }));
      return ref(cid);
    });
    sections.push({ title: "Medical History", code: { coding: [{ system: SNOMED, code: "371529009", display: "History and physical report" }] }, entry: ids });
  }
  const meds = d.prescriptions.flatMap((p) => (Array.isArray(p.medicine) ? p.medicine : []).filter((m) => m?.generic_name || m?.drug_name).map((m) => ({ m, at: p.prescription_date })));
  if (meds.length) {
    const ids = meds.map(({ m, at }) => {
      const mid = uuid();
      const text = [m.dosage, m.frequency, m.no_of_days ? `for ${m.no_of_days} days` : "", m.food_timing, m.instructions].filter(Boolean).join(", ");
      entries.push(entry(mid, { resourceType: "MedicationRequest", meta: { profile: [P + "MedicationRequest"] }, status: "active", intent: "order",
        medicationCodeableConcept: { text: m.drug_name || m.generic_name }, subject: ref(id.pat), authoredOn: iso(at || d.visit.visit_date).slice(0, 10), requester: ref(id.prac), ...(text ? { dosageInstruction: [{ text }] } : {}) }));
      return ref(mid);
    });
    sections.push({ title: "Medications", code: { coding: [{ system: SNOMED, code: "721912009", display: "Medication summary document" }] }, entry: ids });
  }

  const comp = {
    resourceType: "Composition", meta: { profile: [P + "OPConsultRecord"] }, identifier: { system: "https://ndhm.in/phr", value: uuid() }, status: "final",
    type: { coding: [{ system: SNOMED, code: "371530004", display: "Clinical consultation report" }], text: "Clinical Consultation report" },
    subject: ref(id.pat), encounter: ref(id.enc), date: when, author: [ref(id.prac)], title: "Consultation Report", custodian: ref(id.org), section: sections,
  };
  const bundle = documentBundle(comp, id, [entry(id.prac, prac), entry(id.org, org), entry(id.pat, pat), entry(id.enc, enc), ...entries], when);
  return { bundle, problems: checkBundle(bundle) };
}

