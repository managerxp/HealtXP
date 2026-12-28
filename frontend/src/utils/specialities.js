// The "Speciality" choices at onboarding. Each key is a built-in starting set (backend/utils/masterTemplates.js).
export const SPECIALITIES = {
  clinic: [
    ["general-clinic", "General practice"], ["multi-speciality-clinic", "Multi-speciality"], ["dental-clinic", "Dental"], ["orthopaedic-clinic", "Orthopaedic"],
    ["paediatric-clinic", "Children (paediatric)"], ["gynaecology-clinic", "Gynaecology and pregnancy"], ["eye-clinic", "Eye"], ["ent-clinic", "ENT"], ["skin-clinic", "Skin"],
    ["cardiology-clinic", "Heart (cardiology)"], ["neurology-clinic", "Neurology"], ["psychiatry-clinic", "Psychiatry"], ["diabetology-clinic", "Diabetes"],
    ["physiotherapy-clinic", "Physiotherapy"], ["fertility-clinic", "Fertility (IVF)"], ["ayurveda-clinic", "Ayurveda"],
  ],
  hospital: [["general-hospital", "General hospital"], ["multi-speciality-hospital", "Multi-speciality hospital"]],
};
export const specialitiesFor = (facility) => SPECIALITIES[facility === "clinic" ? "clinic" : "hospital"];
