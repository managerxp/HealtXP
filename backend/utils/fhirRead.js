// Read a FHIR record bundle that came from another hospital (M3) into plain lines a doctor can scan.
// ponytail: covers the resource kinds ABDM's record types use; anything else shows its type name. The full bundle is always kept and returned beside it.
const KIND = { OPConsultRecord: "OPConsultation", DiagnosticReportRecord: "DiagnosticReport", PrescriptionRecord: "Prescription", DischargeSummaryRecord: "DischargeSummary",
  ImmunizationRecord: "ImmunizationRecord", HealthDocumentRecord: "HealthDocumentRecord", WellnessRecord: "WellnessRecord", InvoiceRecord: "Invoice" };
const comp = (b) => (b?.entry || []).map((e) => e.resource).find((r) => r?.resourceType === "Composition");
const text = (x) => x?.text || (x?.coding || []).map((c) => c.display || c.code).filter(Boolean).join(", ") || "";

export function hiTypeOf(bundle) {
  for (const p of comp(bundle)?.meta?.profile || []) { const k = KIND[String(p).split("/").pop()]; if (k) return k; }
  return null;
}

function value(r) {
  if (r.valueQuantity) return `${r.valueQuantity.value ?? ""} ${r.valueQuantity.unit || ""}`.trim();
  return r.valueString ?? text(r.valueCodeableConcept) ?? "";
}
function line(r) {
  const t = r.resourceType;
  if (t === "Observation") return [text(r.code), value(r)].filter(Boolean).join(": ") + (r.referenceRange?.[0]?.text ? ` (normal ${r.referenceRange[0].text})` : "");
  if (t === "MedicationRequest" || t === "MedicationStatement") return [text(r.medicationCodeableConcept), r.dosageInstruction?.[0]?.text].filter(Boolean).join(" — ");
  if (t === "DiagnosticReport") return [text(r.code), r.conclusion].filter(Boolean).join(" — ");
  if (t === "Invoice") return `Total ${r.totalNet?.value ?? ""} ${r.totalNet?.currency || ""}`.trim() + (r.status ? ` (${r.status})` : "");
  if (t === "ChargeItem") return text(r.code);
  if (t === "Immunization") return [text(r.vaccineCode), r.occurrenceDateTime && String(r.occurrenceDateTime).slice(0, 10)].filter(Boolean).join(" — ");
  if (t === "CarePlan") return r.description || r.title || "";
  if (t === "DocumentReference") return r.description || r.content?.[0]?.attachment?.title || "Document";
  if (t === "Encounter") return [text(r.type?.[0]) || text(r.class), r.period?.start && String(r.period.start).slice(0, 10)].filter(Boolean).join(" — ");
  return text(r.code) || t; // Condition, Procedure and anything else with a code
}

export function summarize(bundle) {
  const all = (bundle?.entry || []).map((e) => ({ url: e.fullUrl, r: e.resource })).filter((x) => x.r);
  const find = (ref) => all.find((x) => x.url === ref || `${x.r.resourceType}/${x.r.id}` === ref || (ref || "").endsWith(`/${x.r.resourceType}/${x.r.id}`))?.r;
  const c = comp(bundle);
  const people = ["Composition", "Patient", "Practitioner", "Organization", "PractitionerRole"];
  const sections = (c?.section || []).map((s) => ({ title: s.title || text(s.code), lines: (s.entry || []).map((e) => find(e.reference)).filter(Boolean).map(line).filter(Boolean) }));
  if (!sections.length) sections.push({ title: "Records", lines: all.map((x) => x.r).filter((r) => !people.includes(r.resourceType)).map(line).filter(Boolean) });
  const files = [];
  for (const { r } of all) {
    for (const a of [...(r.presentedForm || []), ...(r.content || []).map((x) => x.attachment).filter(Boolean)]) if (a?.data) files.push({ title: a.title || text(r.code) || "Document", contentType: a.contentType || "application/pdf", data: a.data });
  }
  const patient = all.find((x) => x.r.resourceType === "Patient")?.r, author = all.find((x) => x.r.resourceType === "Practitioner")?.r;
  const nm = (n) => [(n?.given || []).join(" "), n?.family].filter(Boolean).join(" ") || n?.text || "";
  return { title: c?.title || c?.type?.text || "Health record", date: c?.date || null, patient: nm(patient?.name?.[0]), author: nm(author?.name?.[0]), sections, files };
}
