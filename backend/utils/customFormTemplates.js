// Starting points for the form builder. Plain history and checklist questions only: no scoring, no cut-off values.
// An admin copies one as a draft, then edits it with the hospital's own doctors before publishing.
const T = (label) => ({ type: "text", label }), L = (label) => ({ type: "longtext", label }), Y = (label, required) => ({ type: "yesno", label, required }),
  H = (label) => ({ type: "heading", label }), S = (label, options) => ({ type: "select", label, options }), M = (label, options) => ({ type: "multiselect", label, options });
const DAYS = ["Less than a week", "1 to 4 weeks", "1 to 6 months", "More than 6 months"];

export const TEMPLATES = {
  "consent-procedure": { name: "Consent for a procedure", description: "Patient or relative agrees to a procedure after it is explained.", fields: [
    T("Procedure"), L("What was explained (benefits, risks, alternatives)"), Y("Explained in a language the patient understands", true), Y("Patient or relative agrees to go ahead", true), T("Name of person giving consent"), S("Relationship to patient", ["Self", "Spouse", "Parent", "Child", "Other"])] },
  "pre-anaesthesia": { name: "Pre-anaesthesia check", description: "Questions asked before an operation.", fields: [
    H("History"), Y("Previous surgery or anaesthesia"), L("Problems with a previous anaesthetic"), Y("Known allergies"), T("Allergy details"), L("Medicines taken now"), Y("Smoker"), Y("Alcohol"), Y("Loose or false teeth"),
    H("Today"), T("Last meal (time)"), Y("Fasting as instructed"), L("Notes for the anaesthetist")] },
  "nursing-admission": { name: "Nursing admission assessment", description: "Basics noted by the nurse when a patient is admitted.", fields: [
    H("Arrival"), S("Came by", ["Walking", "Wheelchair", "Stretcher"]), T("Accompanied by"), Y("Belongings listed and handed over"),
    H("Needs"), M("Needs help with", ["Walking", "Eating", "Bathing", "Toilet", "Hearing", "Vision"]), Y("Pressure sore or skin wound on arrival"), L("Notes")] },
  "history-cardiology": { name: "Cardiology history", description: "Heart-related history taken at the first visit.", fields: [
    H("Symptoms"), M("Symptoms", ["Chest pain", "Breathlessness", "Palpitations", "Swelling of feet", "Fainting", "Tiredness"]), S("Since when", DAYS), L("Describe in the patient's words"),
    H("Background"), M("Known conditions", ["High blood pressure", "Diabetes", "High cholesterol", "Previous heart attack", "Heart operation or stent"]), Y("Family history of heart disease"), Y("Smoker"), L("Heart medicines taken now")] },
  "history-neurology": { name: "Neurology history", description: "Nerve and brain related history taken at the first visit.", fields: [
    H("Symptoms"), M("Symptoms", ["Headache", "Giddiness", "Fits or seizures", "Weakness of a limb", "Numbness", "Speech difficulty", "Memory problems"]), S("Since when", DAYS), S("Onset", ["Sudden", "Gradual"]), L("Describe in the patient's words"),
    H("Background"), M("Known conditions", ["High blood pressure", "Diabetes", "Previous stroke", "Head injury", "Epilepsy"]), Y("Family history of nerve or brain disease"), L("Medicines taken now")] },
  "history-oncology": { name: "Oncology history", description: "Cancer-related history taken at the first visit.", fields: [
    H("Presenting problem"), T("Main complaint"), S("Since when", DAYS), Y("Lump or swelling noticed"), Y("Unexplained weight loss"), Y("Bleeding or discharge"),
    H("Background"), Y("Previous cancer diagnosis"), T("Where and when"), M("Treatment so far", ["Surgery", "Chemotherapy", "Radiotherapy", "Hormone therapy", "None"]), Y("Family history of cancer"), Y("Tobacco use"), L("Medicines taken now")] },
  "history-orthopaedics": { name: "Orthopaedic history", description: "Bone and joint history taken at the first visit.", fields: [
    H("Problem"), M("Area affected", ["Neck", "Shoulder", "Elbow", "Wrist or hand", "Back", "Hip", "Knee", "Ankle or foot"]), S("Side", ["Left", "Right", "Both"]), S("Since when", DAYS), S("Started after", ["An injury", "No injury"]), Y("Swelling"), Y("Difficulty walking"), L("Describe in the patient's words"),
    H("Background"), Y("Previous fracture or joint operation"), Y("Diabetes"), L("Medicines taken now")] },
  "history-paediatrics": { name: "Paediatric history", description: "Child's history taken at the first visit.", fields: [
    H("Problem"), T("Main complaint"), S("Since when", DAYS), Y("Fever"), Y("Eating less than usual"), Y("Playing less than usual"),
    H("Background"), S("Birth", ["Full term", "Premature"]), S("Feeding", ["Breast milk", "Formula", "Breast milk and solids", "Family food"]), Y("Vaccinations up to date"), Y("Known allergies"), L("Medicines taken now")] },
  "history-gastroenterology": { name: "Gastroenterology history", description: "Stomach, bowel and liver related history taken at the first visit.", fields: [
    H("Symptoms"), M("Symptoms", ["Stomach pain", "Heartburn", "Vomiting", "Loose motions", "Constipation", "Difficulty swallowing", "Yellow eyes or skin"]), S("Since when", DAYS), Y("Blood in stool or vomit"), Y("Unexplained weight loss"), L("Describe in the patient's words"),
    H("Background"), M("Known conditions", ["Acidity or ulcer", "Liver disease", "Gallstones", "Diabetes"]), T("Last endoscopy or colonoscopy"), Y("Alcohol"), Y("Family history of stomach or bowel disease"), L("Medicines taken now")] },
  "history-pulmonology": { name: "Pulmonology history", description: "Lung and breathing related history taken at the first visit.", fields: [
    H("Symptoms"), M("Symptoms", ["Cough", "Phlegm", "Breathlessness", "Wheezing", "Chest pain", "Fever"]), S("Since when", DAYS), Y("Blood when coughing"), Y("Wakes at night because of breathing"), L("Describe in the patient's words"),
    H("Background"), M("Known conditions", ["Asthma", "COPD", "Previous tuberculosis", "Allergies", "Sleep apnoea"]), Y("Smoker"), T("Work or home exposure to dust or smoke"), L("Inhalers and medicines taken now")] },
  "history-urology": { name: "Urology history", description: "Kidney, bladder and prostate related history taken at the first visit.", fields: [
    H("Symptoms"), M("Symptoms", ["Burning when passing urine", "Passing urine often", "Getting up at night to pass urine", "Weak stream", "Leaking urine", "Pain in the side or back"]), S("Since when", DAYS), Y("Blood in urine"), L("Describe in the patient's words"),
    H("Background"), M("Known conditions", ["Kidney stones", "Prostate problem", "Repeated urine infections", "Diabetes", "High blood pressure"]), Y("Previous urinary operation or catheter"), L("Medicines taken now")] },
  "history-dermatology": { name: "Dermatology history", description: "Skin, hair and nail history taken at the first visit.", fields: [
    H("Problem"), M("Problem", ["Rash", "Itching", "Pimples", "Patches", "Hair loss", "Nail change", "A mole or lump"]), T("Where on the body"), S("Since when", DAYS), Y("Spreading"), Y("Anyone at home has the same"), L("Describe in the patient's words"),
    H("Background"), Y("Known allergies"), T("Allergy details"), Y("Family history of skin disease"), L("Creams and medicines used so far")] },
  "history-ent": { name: "ENT history", description: "Ear, nose and throat history taken at the first visit.", fields: [
    H("Symptoms"), M("Symptoms", ["Ear pain", "Ear discharge", "Hearing less", "Ringing in the ear", "Giddiness", "Blocked nose", "Nose bleed", "Sore throat", "Voice change"]), S("Side", ["Left", "Right", "Both"]), S("Since when", DAYS), L("Describe in the patient's words"),
    H("Background"), Y("Previous ear, nose or throat operation"), Y("Known allergies"), Y("Loud noise at work"), L("Medicines taken now")] },
};
export const templateDesign = (key) => TEMPLATES[key] && ({ name: TEMPLATES[key].name, description: TEMPLATES[key].description, fields: TEMPLATES[key].fields });
export const templateList = () => Object.entries(TEMPLATES).map(([key, t]) => ({ key, name: t.name, description: t.description, questions: t.fields.filter((f) => f.type !== "heading").length }));
