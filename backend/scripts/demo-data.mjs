// Fills one hospital with demo data through the app's own API, so every entry behaves like a real one.
// Safe to run again: what is already there is skipped. All people are made up.
//   DEMO_EMAIL=admin@hospital DEMO_PASSWORD=... node scripts/demo-data.mjs      (DEMO_API defaults to http://localhost:6100)
import zlib from "node:zlib";

const API = (process.env.DEMO_API || "http://localhost:6100") + "/api";
let token, h;
const call = async (method, path, body) => {
  const form = body instanceof FormData;
  const r = await fetch(API + path, { method, headers: { ...(token && { authorization: `Bearer ${token}` }), ...(body && !form && { "content-type": "application/json" }) }, body: form ? body : body && JSON.stringify(body) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) console.log(`  skipped ${method} ${path.split("?")[0]}: ${r.status} ${data.message || data.error || ""}`);
  return { ok: r.ok, data };
};
const list = (d) => (Array.isArray(d) ? d : Array.isArray(d?.data) ? d.data : d?.data?.data || d?.data?.employees || d?.employees || d?.patients || []);

// a simple drawn avatar (no real person's photo)
const avatar = ([r, g, b]) => {
  const W = 160, raw = [];
  for (let y = 0; y < W; y++) { raw.push(0); for (let x = 0; x < W; x++) raw.push(...((x - 80) ** 2 + (y - 62) ** 2 <= 900 || (x - 80) ** 2 + (y - 160) ** 2 <= 3364 ? [255, 255, 255] : [r, g, b])); }
  const chunk = (t, d) => { const len = Buffer.alloc(4), crc = Buffer.alloc(4), body = Buffer.concat([Buffer.from(t), d]); len.writeUInt32BE(d.length); crc.writeUInt32BE(zlib.crc32(body)); return Buffer.concat([len, body, crc]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(W, 0); head.writeUInt32BE(W, 4); head[8] = 8; head[9] = 2;
  return new Blob([Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), chunk("IHDR", head), chunk("IDAT", zlib.deflateSync(Buffer.from(raw))), chunk("IEND", Buffer.alloc(0))])], { type: "image/png" });
};

const DEPARTMENTS = ["General Medicine", "Cardiology", "Paediatrics", "Orthopaedics", "Gynaecology", "ENT", "Dental"];
// name, department, fee, colour, timings
const DOCTORS = [
  ["Arjun", "Mehta", "General Medicine", 300, [15, 118, 110], ["09:00", "17:00"]],
  ["Kavya", "Iyer", "Cardiology", 600, [190, 60, 90], ["10:00", "14:00"]],
  ["Rohan", "Das", "Paediatrics", 400, [60, 90, 190], ["09:00", "13:00"]],
  ["Farah", "Khan", "Orthopaedics", 500, [150, 100, 40], ["14:00", "20:00"]],
  ["Neha", "Reddy", "Gynaecology", 500, [130, 70, 160], ["11:00", "18:00"]],
  ["Vikram", "Shetty", "ENT", 400, [40, 130, 70], ["16:00", "21:00"]],
  ["Meera", "Pillai", "Dental", 350, [30, 120, 170], ["09:00", "19:00"]],
];
const STAFF = [["Priya", "Nair", "receptionist"], ["Sunita", "Joseph", "nurse"], ["Imran", "Ali", "lab technician"], ["Deepa", "Menon", "pharmacist"]];
const PATIENTS = [["Ramesh", "Kumar", "Male", "1972-04-11"], ["Lakshmi", "Devi", "Female", "1965-09-02"], ["Suresh", "Babu", "Male", "1988-01-23"], ["Anjali", "Verma", "Female", "1995-07-30"], ["Mohammed", "Faiz", "Male", "1980-12-05"],
  ["Divya", "Krishnan", "Female", "2001-03-18"], ["Harish", "Gowda", "Male", "1958-06-27"], ["Sneha", "Rao", "Female", "1990-10-14"], ["Aadhya", "Sharma", "Female", "2019-02-09"], ["Joseph", "Mathew", "Male", "1977-08-21"]];
const MEDICINES = [["Paracetamol", "500mg"], ["Paracetamol", "650mg"], ["Amoxicillin", "500mg"], ["Azithromycin", "500mg"], ["Pantoprazole", "40mg"], ["Cetirizine", "10mg"], ["Ibuprofen", "400mg"], ["Metformin", "500mg"], ["Amlodipine", "5mg"], ["ORS", "21g sachet"]];
const PRICES = { "Complete Blood Count (CBC)": 300, ESR: 150, "Fasting Blood Sugar": 100, HbA1c: 450, "Lipid Profile": 600, "Liver Function Test (LFT)": 700, "Kidney Function Test (KFT)": 700, "Thyroid Profile (T3, T4, TSH)": 550 };

const login = await call("POST", "/auth/login", { email: process.env.DEMO_EMAIL, password: process.env.DEMO_PASSWORD });
if (!login.data.token) throw new Error("Sign-in failed. Set DEMO_EMAIL and DEMO_PASSWORD (a hospital admin without two-step login).");
token = login.data.token; h = login.data.user.hospital_id;

const found = (await call("GET", `/departments?hospital_id=${h}`)).data;
const have = (Array.isArray(found) ? found : found.departments || found.data || []).map((d) => d.department);
for (const department of DEPARTMENTS) if (!have.includes(department)) await call("POST", "/departments", { hospital_id: h, department });

const employees = async () => list((await call("GET", `/employees?hospital_id=${h}&limit=200`)).data);
let people = await employees();
const find = (first, last) => people.find((e) => e.first_name === first && e.last_name === last);
let n = 0;
const addPerson = async (first, last, role, extra, photo) => {
  n++;
  if (find(first, last)) return;
  const form = new FormData();
  for (const [k, v] of Object.entries({ hospital_id: h, firstName: first, lastName: last, role, gender: "Female", dob: "1990-01-01", emailId: `demo.${first}.${h}@example.test`.toLowerCase(), phoneNumber: `90000030${String(n).padStart(2, "0")}`, joiningDate: "2026-01-01", employmentType: "full-time", ...extra })) form.set(k, v);
  if (photo) form.set("photo", photo, `${first}.png`);
  await call("POST", "/employees", form);
};
for (const [first, last, department, , colour] of DOCTORS) await addPerson(first, last, "doctor", { department, specialization: department, qualification: department === "Dental" ? "BDS" : "MBBS", gender: ["Kavya", "Farah", "Neha", "Meera"].includes(first) ? "Female" : "Male" }, avatar(colour));
for (const [first, last, role] of STAFF) await addPerson(first, last, role, {});
people = await employees();

const day = (i) => { const d = new Date(); d.setDate(d.getDate() + i); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const board = list((await call("GET", "/doctor-board")).data);
for (const [first, last, , fee, , [fromTime, toTime]] of DOCTORS) {
  const e = find(first, last); if (!e) continue;
  if (board.find((d) => d.id === e.employee_id)?.fee == null) await call("POST", `/consultations?hospital_id=${h}`, { emp_id: e.employee_id, price: fee, currency: "INR" });
  await call("POST", `/doctor-shifts/create?hospital_id=${h}`, { shifts: Array.from({ length: 30 }, (_, i) => ({ employeeId: e.employee_id, shiftDate: day(i), fromTime, toTime, slotDuration: 15 })) });
}

const tests = list((await call("GET", `/lab-test-master?hospital_id=${h}&limit=200`)).data);
const priced = list((await call("GET", `/revised-service-map?hospital_id=${h}&limit=500`)).data);
for (const t of tests) if (PRICES[t.test_name] && !priced.some((p) => p.service_type === "labtest" && p.service_ref_id === t.test_id))
  await call("POST", "/revised-service-map", { hospital_id: h, service_type: "labtest", service_ref_id: t.test_id, service_name: t.test_name, price: PRICES[t.test_name], currency: "INR", is_active: true, status: "active", valid_from: "2026-01-01" });

const meds = list((await call("GET", `/medicines?hospital_id=${h}&limit=200`)).data);
for (const [medicine_name, strength] of MEDICINES) if (!meds.some((m) => m.medicine_name === medicine_name && m.strength === strength))
  await call("POST", "/medicines/create", { hospital_id: h, medicine_name, strength, batch_no: `DEMO-${h}-${strength}`, exp_date: day(700) });

const known = list((await call("GET", `/patients?hospital_id=${h}&limit=500`)).data);
const ids = [];
let i = 0;
for (const [FirstName, LastName, Gender, DateOfBirth] of PATIENTS) {
  i++;
  const old = known.find((p) => (p.first_name ?? p.FirstName) === FirstName && (p.last_name ?? p.LastName) === LastName);
  if (old) { ids.push(old.patient_id); continue; }
  const made = await call("POST", "/patients", { hospital_id: h, FirstName, LastName, Gender, DateOfBirth, ...(DateOfBirth > "2009" && { GuardianName: `Parent ${LastName}` }), PhoneNumber: `90000040${String(i).padStart(2, "0")}`, PrivacyConsent: "true" });
  ids.push(made.data.patient?.patient_id ?? made.data.data?.patient_id);
}

// today's queue: run this on the morning of a demo. Three wait for the nurse, three are already with their doctor.
if (!(await call("GET", "/clinic-summary")).data.data?.visitsToday) {
  for (let k = 0; k < 6; k++) {
    const patient_id = ids[k], [first, last, , fee] = DOCTORS[k % 3], doctor = find(first, last);
    const visit = await call("POST", "/checkins/opd", { hospital_id: h, patient_id, employee_id: doctor?.employee_id, chief_complaint: ["Fever", "Chest discomfort", "Cough and cold"][k % 3], total_amount: fee, is_paid: true, payment_mode: "Cash", currency: "INR", invoice_items: [{ service_name: "Consultation", quantity: 1, unit_price: fee }] });
    const visit_id = visit.data.data?.visit_id ?? visit.data.data?.visit?.visit_id;
    if (!visit_id || k > 2) continue;
    await call("PUT", `/OPD-visits/vitals-notes/${visit_id}`, { hospital_id: h, patient_id, blood_pressure_systolic: 121 + k * 3, blood_pressure_diastolic: 79 + k, heart_rate: 76 + k * 4, temperature: 98.5 + k / 2 });
    await call("PUT", `/OPD-visits/${visit_id}/send-to-doctor`, { hospital_id: h });
  }
}
// one patient with the dentist, with a tooth chart and an implant to show (made-up details)
const dental = (await call("GET", `/dental/patient/${ids[6]}`)).data.data;
if (dental && !dental.teeth.length) {
  const patient_id = ids[6], doctor = find("Meera", "Pillai"), fee = DOCTORS[6][3];
  const visit = await call("POST", "/checkins/opd", { hospital_id: h, patient_id, employee_id: doctor?.employee_id, chief_complaint: "Tooth pain", total_amount: fee, is_paid: true, payment_mode: "Cash", currency: "INR", invoice_items: [{ service_name: "Consultation", quantity: 1, unit_price: fee }] });
  const visit_id = visit.data.data?.visit_id ?? visit.data.data?.visit?.visit_id;
  if (visit_id) await call("PUT", `/OPD-visits/${visit_id}/send-to-doctor`, { hospital_id: h });
  for (const [tooth, condition] of [[36, "implant"], [46, "caries"], [16, "filled"]]) await call("PUT", `/dental/patient/${patient_id}/teeth`, { tooth, condition });
  await call("POST", `/dental/patient/${patient_id}/implants`, { tooth: 36, maker: "Demo maker", model: "Demo implant", size: "4.0 x 10 mm", lot_no: "DEMO-LOT", serial_no: "DEMO-0001", placed_on: day(0) });
  await call("POST", `/dental/patient/${patient_id}/plan`, { tooth: 46, procedure: "Filling", cost: 1500 });
}
console.log("Demo data is ready.");
