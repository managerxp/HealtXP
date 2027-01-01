// The "Speciality" choices at onboarding. Each key is a built-in starting set (backend/utils/masterTemplates.js).
const SINGLE = [
  ["dental-clinic", "Dental"], ["eye-clinic", "Ophthalmology (Eye)"], ["gynaecology-clinic", "Gynaecology & Obstetrics"], ["paediatric-clinic", "Paediatrics"],
  ["fertility-clinic", "Fertility & IVF"], ["diabetology-clinic", "Diabetology"], ["psychiatry-clinic", "Psychiatry"], ["ayurveda-clinic", "Ayurveda"],
  ["orthopaedic-clinic", "Orthopaedics"], ["skin-clinic", "Dermatology (Skin)"], ["cardiology-clinic", "Cardiology (Heart)"], ["neurology-clinic", "Neurology"],
  ["ent-clinic", "ENT"], ["gastroenterology-clinic", "Gastroenterology"], ["pulmonology-clinic", "Pulmonology (Lungs)"], ["urology-clinic", "Urology"],
  ["oncology-clinic", "Oncology (Cancer)"], ["physiotherapy-clinic", "Physiotherapy"],
];
const type = (facility) => (facility === "clinic" ? "clinic" : "hospital");
// everyone sees the same list; only the two general sets differ inside
export const specialitiesFor = (facility) => [[`general-${type(facility)}`, type(facility) === "clinic" ? "General Medicine" : "General"], [`multi-speciality-${type(facility)}`, "Multi-speciality"], ...SINGLE];
// the same choice after the number of doctors changed
export const sameSpeciality = (key, facility) => String(key || "").replace(/^(general|multi-speciality)-(clinic|hospital)$/, `$1-${type(facility)}`);

// Up to 5 doctors and nobody stays overnight: the short menu. Same rule as backend/utils/teamPrice.js; the words are never shown.
export const viewFor = (doctors, overnight) => (!overnight && Number(doctors) <= 5 ? "clinic" : "hospital");
