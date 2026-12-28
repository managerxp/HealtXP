// Which staff may reach clinical records. Menus only hide screens; this is what the server enforces.
//   admin           everything
//   clinical        doctors, nurses and other people who treat patients: every clinical record
//   lab             tests, samples, reports and imaging
//   pharmacy        prescriptions and the medication chart
//   everyone else   (front desk, billing, housekeeping...) registration, appointments, beds and money;
//                   clinical fields are removed from the visit and admission lists they need
// A role is matched by the words in it, so "Staff Nurse" or "Duty Medical Officer" count as clinical.
const GROUPS = {
  admin: /^admin$/,
  clinical: /doctor|physician|surgeon|consultant|nurse|nursing|midwife|matron|resident|\bintern\b|\brmo\b|medical officer|dentist|dental|optometr|ophthal|psychiatr|psycholog|therapist|physio|dietician|dietitian|an(a)?esth|gyn|\bobs|p(a)?ediatr|vaidya|ayur|embryolog|clinical/,
  lab: /\blab|patholog|technician|technologist|radio|sonograph|phlebot|microbiolog|x-?ray/,
  pharmacy: /pharmac/,
  optical: /optic|optom/,
};
export const groupsOf = (role) => {
  const roles = String(role ?? "").toLowerCase().split(",").map((r) => r.trim()).filter(Boolean);
  return Object.keys(GROUPS).filter((g) => roles.some((r) => GROUPS[g].test(r)));
};
export const may = (user, ...groups) => groupsOf(user?.role).some((g) => g === "admin" || g === "clinical" || groups.includes(g));

// [path under /api, groups allowed besides admin and clinical, methods (all when left out)]
const RULES = [
  [/^\/(casesheets|new-casesheets|emr-documents|consultation|patient-encounters|patient-intake|opd-vitals|emergency-vitals|emergency-triage|emergency-clinical-decisions|treatment-plans|daily-notes|patient-progress|nursing-care-notes|discharge-summaries|ot|diabetes\/patient)(\/|$)/i, []],
  [/^\/(investigations|lab-reports|lab-test-results|lab-test-sample-collections|lab-labels|lab-interpretation|radiology|radiology-flags|ai)(\/|$)/i, ["lab"]],
  [/^\/prescriptions(\/|$)/i, ["pharmacy", "optical"]],
  [/^\/(mar|prescription-fulfillments|pharmacy\/prescriptions)(\/|$)/i, ["pharmacy"]],
  [/^\/ipd\/(nursing-rounds|nursing-assessment|vitals|mar|doctor-rounds?|discharge-summar(y|ies))(\/|$)/i, []],
  [/^\/surgery\/(orders|recovery|analytics)(\/|$)/i, []], // theatre billing and equipment stay open
  [/^\/opd-visits\/(vitals-notes|medical-details)(\/|$)|^\/opd-visits\/[^/]+\/send-to-doctor/i, []],
];
export const blocked = (user, path) => {
  const rule = RULES.find(([re]) => re.test(path));
  return !!rule && !may(user, ...rule[1]);
};

// visit, admission and patient answers keep their rows; only these fields are taken out. The misspellings are real column names.
// Patient allergies stay: the front desk records them at registration and saving without them would erase them.
const MIXED = /^\/(opd-visits|admissions|appointments|check-in|checkins|patients|ipd|bed-allocations|dashboard|emergency-patient)(\/|$)/i;
const CLINICAL_FIELD = /^(chei?f_complaints?|(pre|provisional|final|admission)?_?diagnosis(_code)?|(pre_)?daia?gnosis|pre_daignosis|observation|history_of_present_illness|past_medical_history|medications|nursing_notes|medical_notes|admission_reason|discharge_condition|icd(10|11)?_codes?|nurse_notes|doctor_notes|clinical_notes|examination(_\w+)?|past_history|medical_history)$/i;
export const hideClinicalFields = (user, path, res) => {
  if (!MIXED.test(path) || may(user, "lab", "pharmacy")) return;
  const send = res.json.bind(res);
  res.json = (body) => send(body === undefined ? body : JSON.parse(JSON.stringify(body, (k, v) => (CLINICAL_FIELD.test(k) ? undefined : v))));
};
