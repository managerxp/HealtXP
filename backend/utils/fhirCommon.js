// Pieces every ABDM record bundle shares: ids, references, the patient / hospital / doctor entries and the pre-send check.
import crypto from "crypto";

export const P = "https://nrces.in/ndhm/fhir/r4/StructureDefinition/";
export const SNOMED = "http://snomed.info/sct";
export const uuid = () => crypto.randomUUID();
export const ref = (id) => ({ reference: `urn:uuid:${id}` });
export const iso = (d) => new Date(d).toISOString();
export const person = (first, last) => [{ text: [first, last && last !== "-" ? last : ""].filter(Boolean).join(" ") }];
export const entry = (id, resource) => ({ fullUrl: `urn:uuid:${id}`, resource: { ...resource, id } });
export const gender = (g) => ({ male: "male", female: "female", other: "other" }[String(g || "").toLowerCase()] || "unknown");

// patient, hospital and doctor entries, same in every record
export function parties(d, id) {
  return {
    pat: {
      resourceType: "Patient", meta: { profile: [P + "Patient"] },
      identifier: [
        { type: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v2-0203", code: "MR", display: "Medical record number" }] }, system: "https://healthid.ndhm.gov.in", value: d.patient.umr_no },
        ...(d.patient.abha_id ? [{ type: { coding: [{ system: "http://terminology.hl7.org/CodeSystem/v2-0203", code: "MR", display: "ABHA number" }] }, system: "https://healthid.abdm.gov.in", value: d.patient.abha_id }] : []),
      ],
      name: person(d.patient.first_name, d.patient.last_name), gender: gender(d.patient.gender),
      ...(d.patient.date_of_birth ? { birthDate: iso(d.patient.date_of_birth).slice(0, 10) } : {}),
      ...(d.patient.phone ? { telecom: [{ system: "phone", value: d.patient.phone, use: "mobile" }] } : {}),
    },
    org: { resourceType: "Organization", meta: { profile: [P + "Organization"] }, identifier: d.hospital.facilityId ? [{ system: "https://facility.ndhm.gov.in", value: d.hospital.facilityId }] : undefined, name: d.hospital.name },
    prac: { resourceType: "Practitioner", meta: { profile: [P + "Practitioner"] }, identifier: [{ system: "https://doctor.ndhm.gov.in", value: String(d.doctor.id) }], name: person(d.doctor.first_name, d.doctor.last_name) },
  };
}

// the document wrapper: Composition first, then every other entry
export function documentBundle(comp, id, entries, when) {
  return { resourceType: "Bundle", id: uuid(), meta: { profile: [P + "DocumentBundle"], lastUpdated: when }, identifier: { system: "http://hip.in", value: uuid() }, type: "document", timestamp: when, entry: [entry(id.comp, comp), ...entries] };
}

// what the desk should see before anything is sent: empty records, and any reference that points outside the bundle
export function checkBundle(b) {
  const out = [];
  const have = new Set(b.entry.map((e) => e.fullUrl));
  const walk = (o, at) => {
    if (Array.isArray(o)) return o.forEach((x) => walk(x, at));
    if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) {
      if (k === "reference" && typeof v === "string" && !have.has(v)) out.push(`${at} points to ${v}, which is not in the record`);
      else walk(v, at);
    }
  };
  for (const e of b.entry) walk(e.resource, e.resource.resourceType);
  const comp = b.entry[0].resource;
  if (!comp.section.length) out.push("Nothing is recorded for this visit yet (no complaint, diagnosis or medicine)");
  if (!b.entry.some((e) => e.resource.resourceType === "Patient" && e.resource.identifier?.[0]?.value)) out.push("The patient has no record number");
  return out;
}
