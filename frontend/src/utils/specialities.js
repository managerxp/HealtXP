// The "Speciality" choices at onboarding. Each key is a built-in starting set (backend/utils/masterTemplates.js).
const SINGLE = [
  ["dental-clinic", "Dental"], ["orthopaedic-clinic", "Orthopaedic"], ["paediatric-clinic", "Children (paediatric)"],
  ["gynaecology-clinic", "Gynaecology and pregnancy"], ["eye-clinic", "Eye"], ["ent-clinic", "ENT"], ["skin-clinic", "Skin"],
  ["cardiology-clinic", "Heart (cardiology)"], ["neurology-clinic", "Neurology"], ["psychiatry-clinic", "Psychiatry"], ["diabetology-clinic", "Diabetes"],
  ["physiotherapy-clinic", "Physiotherapy"], ["fertility-clinic", "Fertility (IVF)"], ["ayurveda-clinic", "Ayurveda"],
];
const type = (facility) => (facility === "clinic" ? "clinic" : "hospital");
// everyone sees the same list; only the two general sets differ inside
export const specialitiesFor = (facility) => [[`general-${type(facility)}`, "General"], [`multi-speciality-${type(facility)}`, "Multi-speciality"], ...SINGLE];
// the same choice after the number of doctors changed
export const sameSpeciality = (key, facility) => String(key || "").replace(/^(general|multi-speciality)-(clinic|hospital)$/, `$1-${type(facility)}`);

// Up to 5 doctors and nobody stays overnight: the short menu. Same rule as backend/utils/teamPrice.js; the words are never shown.
export const viewFor = (doctors, overnight) => (!overnight && Number(doctors) <= 5 ? "clinic" : "hospital");
