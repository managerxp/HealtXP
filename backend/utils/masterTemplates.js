// Built-in default master templates. Pure data, no database.
// A template = { key, name, facility ('clinic'|'hospital'), description, items, permissions }.
// items: one list per master the project really has: roles, designations, departments, specializations,
// qualifications, leave_types, uoms. An item is { name, code?, module? }; "module" ties it to a licensed area
// (pharmacy, lab, radiology, ipd, ot, icu, emergency, hr, inventory, finance) so it is only added when that area is on.
// permissions: { roleName: [tab codes] }, only tabs that exist in tab_master; the roles are RBAC role keys (lower case).
export const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
const n = (name, module) => (module ? { name, module } : { name });

const R = { // role masters
  core: ["Doctor", "Consultant Doctor", "Visiting Doctor", "Nurse", "Receptionist", "Billing Executive", "Cashier"],
  pharmacy: ["Pharmacist", "Pharmacy Manager"], lab: ["Laboratory Technician", "Laboratory Manager"], radiology: ["Radiologist", "Radiology Technician"],
  hospital: ["Nursing Supervisor", "Front Office Executive", "Accountant", "Medical Records Officer", "Hospital Manager", "Ward Manager"],
  ot: ["OT Technician", "Anesthesiologist", "Surgeon"], hr: ["HR Manager"], inventory: ["Inventory Manager", "Store Keeper"], housekeeping: ["Housekeeping Staff"],
};
const withModule = (names, module) => names.map((x) => n(x, module));
const plain = (names) => names.map((x) => n(x));

const DEPT_CLINIC = ["General Medicine", "Reception", "Nursing", "Billing", "Administration"];
const DEPT_SPECIALITY = ["Pediatrics", "Cardiology", "Neurology", "Orthopedics", "Obstetrics and Gynecology", "Dermatology", "Ophthalmology", "ENT", "Dentistry", "Psychiatry", "Pulmonology", "Gastroenterology", "Nephrology", "Urology", "Oncology", "Endocrinology"];
const DEPT_HOSPITAL_BASE = ["General Medicine", "General Surgery", "Pediatrics", "Obstetrics and Gynecology", "Orthopedics", "Emergency Medicine", "Nursing", "Reception", "Administration", "Billing"];
const SPEC_ALL = ["General Physician", "Pediatrician", "Cardiologist", "Neurologist", "Orthopedic Surgeon", "General Surgeon", "Gynecologist", "Obstetrician", "Dermatologist", "Ophthalmologist", "ENT Specialist", "Dentist", "Psychiatrist", "Pulmonologist", "Gastroenterologist", "Nephrologist", "Urologist", "Oncologist", "Endocrinologist", "Anesthesiologist", "Radiologist", "Pathologist", "Emergency Medicine Specialist", "Physiotherapist", "Neonatologist", "Neurosurgeon", "Pediatric Surgeon"];
const DESIG_CLINIC = ["Consultant", "Junior Consultant", "Duty Doctor", "Staff Nurse", "Receptionist", "Billing Executive", "Cashier", "Hospital Administrator"];
const DESIG_HOSPITAL = ["Medical Director", "Medical Superintendent", "Chief Medical Officer", "Senior Consultant", "Consultant", "Junior Consultant", "Resident Medical Officer", "Duty Doctor", "Surgeon", "Anesthesiologist", "Staff Nurse", "Head Nurse", "Nursing Superintendent", "Receptionist", "Billing Executive", "Cashier", "Accountant", "Hospital Administrator", "Branch Manager", "Physiotherapist", "Ward Boy", "Housekeeping Executive"];
const QUAL = ["MBBS", "MD", "MS", "DNB", "BDS", "MDS", "BAMS", "BHMS", "B.Sc Nursing", "GNM", "DMLT", "B.Pharm", "D.Pharm", "MBA", "Diploma"];
const LEAVES = [{ name: "Casual Leave", code: "CL", days: 12 }, { name: "Sick Leave", code: "SL", days: 12 }, { name: "Earned Leave", code: "EL", days: 15, carry: true }, { name: "Maternity Leave", code: "ML", days: 182 }, { name: "Loss of Pay", code: "LOP", days: 0 }];
const UOMS = ["Tablet", "Capsule", "Strip", "Bottle", "Vial", "Ampoule", "Tube", "Box", "Piece", "Pack", "Milliliter", "Gram"].map((x) => ({ name: x, unit: x }));

// least-privilege starting access: only tabs that exist and clearly belong to the role's work. Anything else is left for the admin.
const PERMS = {
  doctor: ["1", "2", "8", "8.2", "8.3", "8.4", "8.5", "8.7", "9", "9.1", "9.3", "9.5", "9.7"],
  nurse: ["1", "2", "3", "8", "8.1", "8.2", "8.6", "8.7", "9", "9.1", "9.3", "9.4", "9.6"],
  receptionist: ["1", "2", "3", "8", "8.1", "8.7"],
  pharmacist: ["1", "40", "40.1", "40.2", "40.3", "40.5", "40.6", "40.7"],
  "laboratory technician": ["1", "18", "18.1", "18.2", "18.3", "18.4", "18.6"],
  "billing executive": ["1", "23", "23.2", "23.3", "23.5"],
};
const clinicPerms = { doctor: PERMS.doctor.filter((c) => !c.startsWith("9")), nurse: PERMS.nurse.filter((c) => !c.startsWith("9")), receptionist: PERMS.receptionist, "billing executive": PERMS["billing executive"] };

function make(key, name, facility, description, parts, perms) {
  const modules = parts.modules || [];
  return { key, name, facility, description, modules, items: {
    roles: parts.roles, designations: parts.designations, departments: parts.departments, specializations: parts.specializations,
    qualifications: plain(parts.qualifications || QUAL), leave_types: parts.leave_types ?? LEAVES.map((l) => ({ name: l.name, code: l.code, days: l.days, carry: !!l.carry })), uoms: parts.uoms ?? [],
  }, permissions: perms };
}
const specs = (names) => plain(names);
const pick = (all, names) => all.filter((x) => names.includes(x));

export const BUILTIN = [
  make("general-clinic", "General Clinic", "clinic", "A single-doctor or small clinic: consultation, nursing, reception and billing.", {
    roles: plain(R.core), designations: plain(DESIG_CLINIC), departments: plain(DEPT_CLINIC), specializations: specs(["General Physician"]), leave_types: [],
  }, clinicPerms),
  make("multi-speciality-clinic", "Multi-Speciality Clinic", "clinic", "A clinic with several consulting specialities. Pharmacy and laboratory are added when those modules are on.", {
    modules: ["pharmacy", "lab"],
    roles: [...plain(R.core), ...withModule(R.pharmacy, "pharmacy"), ...withModule(R.lab, "lab")], designations: [...plain(DESIG_CLINIC), ...withModule(["Pharmacist", "Lab Technician"], "pharmacy")],
    departments: [...plain([...DEPT_CLINIC, ...DEPT_SPECIALITY.slice(0, 8)]), n("Pharmacy", "pharmacy"), n("Laboratory", "lab")], specializations: specs(pick(SPEC_ALL, ["General Physician", "Pediatrician", "Cardiologist", "Neurologist", "Orthopedic Surgeon", "Gynecologist", "Dermatologist", "Ophthalmologist", "ENT Specialist", "Dentist", "Psychiatrist", "Endocrinologist"])),
    uoms: UOMS, leave_types: [],
  }, { ...clinicPerms, pharmacist: PERMS.pharmacist, "laboratory technician": PERMS["laboratory technician"] }),
  make("general-hospital", "General Hospital", "hospital", "Outpatient and inpatient care with emergency, nursing and billing.", {
    modules: ["ipd", "ot", "emergency", "pharmacy", "lab", "radiology", "hr"],
    roles: [...plain(R.core), ...plain(R.hospital), ...withModule(R.pharmacy, "pharmacy"), ...withModule(R.lab, "lab"), ...withModule(R.radiology, "radiology"), ...withModule(R.hr, "hr")],
    designations: plain(DESIG_HOSPITAL), departments: [...plain(DEPT_HOSPITAL_BASE), n("Operation Theatre", "ot"), n("Pharmacy", "pharmacy"), n("Laboratory", "lab"), n("Radiology", "radiology"), n("Human Resources", "hr"), n("Medical Records", "ipd")],
    specializations: specs(pick(SPEC_ALL, ["General Physician", "Pediatrician", "General Surgeon", "Gynecologist", "Obstetrician", "Orthopedic Surgeon", "Anesthesiologist", "Radiologist", "Pathologist", "Emergency Medicine Specialist"])), uoms: UOMS,
  }, PERMS),
  make("multi-speciality-hospital", "Multi-Speciality Hospital", "hospital", "Comprehensive clinical departments with ICU, OT, emergency, support services and administration.", {
    modules: ["ipd", "icu", "ot", "emergency", "pharmacy", "lab", "radiology", "hr", "inventory", "finance"],
    roles: [...plain(R.core), ...plain(R.hospital), ...withModule(R.pharmacy, "pharmacy"), ...withModule(R.lab, "lab"), ...withModule(R.radiology, "radiology"), ...withModule(R.ot, "ot"), ...withModule(R.hr, "hr"), ...withModule(R.inventory, "inventory"), ...plain(R.housekeeping)],
    designations: [...plain(DESIG_HOSPITAL), ...withModule(["Store Manager", "Store Keeper"], "inventory"), ...withModule(["HR Executive"], "hr"), ...withModule(["OT Technician"], "ot"), ...withModule(["Radiology Technician"], "radiology"), ...withModule(["Lab Technician"], "lab"), ...withModule(["Pharmacist", "Senior Pharmacist"], "pharmacy")],
    departments: [...plain([...DEPT_HOSPITAL_BASE, ...DEPT_SPECIALITY.filter((d) => !DEPT_HOSPITAL_BASE.includes(d)), "Anesthesiology", "Physiotherapy", "Maintenance", "Housekeeping"]), n("Intensive Care", "icu"), n("Operation Theatre", "ot"), n("Pharmacy", "pharmacy"), n("Laboratory", "lab"), n("Pathology", "lab"), n("Radiology", "radiology"), n("Human Resources", "hr"), n("Inventory", "inventory"), n("Finance and Accounts", "finance"), n("Medical Records", "ipd")],
    specializations: specs(SPEC_ALL), uoms: UOMS,
  }, PERMS),
  make("dental-clinic", "Dental Clinic", "clinic", "General dentistry and dental sub-specialities.", {
    roles: plain([...R.core, "Dental Assistant"]), designations: plain(["Chief Dental Surgeon", "Consultant", "Dental Surgeon", "Dental Assistant", "Receptionist", "Billing Executive", "Cashier", "Hospital Administrator"]),
    departments: plain(["General Dentistry", "Orthodontics", "Endodontics", "Periodontics", "Prosthodontics", "Oral Surgery", "Pediatric Dentistry", "Reception", "Billing", "Administration"]),
    specializations: specs(["Dentist", "Orthodontist", "Endodontist", "Periodontist", "Prosthodontist", "Oral Surgeon", "Pediatric Dentist"]), qualifications: ["BDS", "MDS", "Diploma", "MBA"], leave_types: [],
  }, clinicPerms),
  ...[
    ["paediatric-clinic", "Paediatric Clinic", "Pediatrics", ["Pediatrician", "Neonatologist"]],
    ["eye-clinic", "Eye Clinic", "Ophthalmology", ["Ophthalmologist"]],
    ["skin-clinic", "Skin Clinic", "Dermatology", ["Dermatologist"]],
    ["gynaecology-clinic", "Gynaecology Clinic", "Obstetrics and Gynecology", ["Gynecologist", "Obstetrician"]],
    ["orthopaedic-clinic", "Orthopaedic Clinic", "Orthopedics", ["Orthopedic Surgeon", "Physiotherapist"]],
    ["ent-clinic", "ENT Clinic", "ENT", ["ENT Specialist"]],
    ["cardiology-clinic", "Cardiology Clinic", "Cardiology", ["Cardiologist"]],
    ["neurology-clinic", "Neurology Clinic", "Neurology", ["Neurologist"]],
    ["psychiatry-clinic", "Psychiatry Clinic", "Psychiatry", ["Psychiatrist"]],
    ["diabetology-clinic", "Diabetes Clinic", "Diabetology", ["Diabetologist", "Endocrinologist"]],
    ["physiotherapy-clinic", "Physiotherapy Clinic", "Physiotherapy", ["Physiotherapist"]],
    ["fertility-clinic", "Fertility (IVF) Clinic", "Reproductive Medicine", ["Fertility Specialist", "Gynecologist"]],
    ["ayurveda-clinic", "Ayurveda Clinic", "Ayurveda", ["Ayurveda Physician"]],
    ["gastroenterology-clinic", "Gastroenterology Clinic", "Gastroenterology", ["Gastroenterologist"]],
    ["pulmonology-clinic", "Pulmonology Clinic", "Pulmonology", ["Pulmonologist"]],
    ["urology-clinic", "Urology Clinic", "Urology", ["Urologist"]],
    ["oncology-clinic", "Oncology Clinic", "Oncology", ["Oncologist"]],
  ].map(([key, name, dept, sp]) => make(key, name, "clinic", `A single-speciality clinic: ${dept}.`, {
    roles: plain(R.core), designations: plain(DESIG_CLINIC), departments: plain([dept, "Reception", "Nursing", "Billing", "Administration"]), specializations: specs(sp), leave_types: [],
  }, clinicPerms)),
];

export const defaultTemplateFor = (facility) => (facility === "clinic" ? "general-clinic" : "general-hospital");
// the items of a template that apply with the given licensed areas ("modules" undefined = the template's own list)
export function itemsFor(template, modules) {
  const on = new Set(modules ?? template.modules ?? []), out = {};
  for (const [k, list] of Object.entries(template.items)) out[k] = list.filter((i) => !i.module || on.has(i.module)).map((i) => ({ ...i, code: i.code || slug(i.name) }));
  return out;
}
export const MASTERS = ["roles", "designations", "departments", "specializations", "qualifications", "leave_types", "uoms"];
