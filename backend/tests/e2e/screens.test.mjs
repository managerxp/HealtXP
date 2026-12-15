// Screens that had no tables or wrong column names: create real records and read them back, as a hospital admin.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, token, hospital, patient, employee;
const password = "E2e-Passw0rd!";

const ok = async (method, url, body) => {
  const r = await api(method, url, { token, body });
  assert.ok(r.status < 300, `${method} ${url} -> ${r.status} ${JSON.stringify(r.data).slice(0, 300)}`);
  return r.data;
};

before(async () => {
  await resetDb();
  server = await startServer();
  const superToken = await adminToken();
  const email = "screens.admin@example.test";
  const made = await api("POST", "/api/hospital-info", { token: superToken, body: { country_id: 1, hospital_name: "Screens", email, password, admin_first_name: "S", admin_last_name: "Admin" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  hospital = made.data.data.hospital.id;
  token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  const p = await ok("POST", "/api/patients", { hospital_id: hospital, FirstName: "Test", LastName: "Patient", Gender: "Male", DateOfBirth: "1990-01-01", PhoneNumber: "9000000001" });
  patient = p.patient_id ?? p.data?.patient_id ?? p.patient?.patient_id ?? p.data?.patient?.patient_id;
  assert.ok(patient, JSON.stringify(p));
  const d = await ok("POST", "/api/employees", { hospital_id: hospital, firstName: "Doc", lastName: "Tester", gender: "Female", dob: "1985-01-01", role: "doctor", emailId: "screens.doc@example.test", phoneNumber: "9000000003", joiningDate: "2026-01-01", employmentType: "full-time" });
  employee = d.employee_id ?? d.data?.employee_id ?? d.employee?.employee_id ?? d.data?.employee?.employee_id;
  assert.ok(employee, JSON.stringify(d));
}, { timeout: 600000 });
after(() => server?.stop());

test("SC-01 category, manufacturer, equipment name, purchase entry", async () => {
  const category = await ok("POST", "/api/category-master", { name: "Imaging", status: "Active", category_code: "IMG" });
  await ok("GET", `/api/category-master/${category.category_id}`);
  await ok("POST", "/api/manufacturer-master", { name: "Acme", country: "India", status: "Active" });
  const name = await ok("POST", "/api/equipmentname-master", { equipment_name: "X-Ray", prefix: "XR", category_id: category.category_id });
  const id = name.equipmentName.equipment_name_id;
  await ok("GET", `/api/equipmentname-master/${id}`);
  await ok("POST", "/api/equipment-master", { equipmentId: "XR-1", name: "X-Ray 1", category: category.category_id, equipmentNameId: id, currentStatus: "Active" });
  await ok("GET", "/api/equipment-master");
  await ok("POST", "/api/purchase-entry", { invoice_no: "P-1", invoice_date: "2026-01-05", quantity: 2, unit_price: 10, total_amount: 20, grand_total: 20 });
  await ok("GET", "/api/purchase-entry");
});

test("SC-02 medicine categories and medicines", async () => {
  const c = await ok("POST", "/api/medicine-categories/create", { category_name: "Antibiotic" });
  const id = c.category_id ?? c.data?.category_id;
  await ok("POST", "/api/medicines/create", { medicine_name: "Amoxicillin", category_id: id, batch_no: "B1" });
  await ok("GET", "/api/medicines");
});

test("SC-03 insurance policy and appointment slots", async () => {
  await ok("POST", "/api/insurance/create", { patient_id: patient, provider_name: "Insurer", policy_number: "POL-1" });
  await ok("GET", `/api/insurance/patient/${patient}`);
  await ok("POST", "/api/slots/slots", { emp_id: employee, date: "2027-01-05", start_time: "09:00", end_time: "10:00", total_slots: 4 });
  await ok("GET", "/api/slots");
});

test("SC-04 OPD check-in creates a visit with an ID", async () => {
  const r = await ok("POST", "/api/check-in/create", { patient_id: patient, hospital_id: hospital });
  const id = r.check_in?.check_in_id ?? r.check_in_id ?? r.data?.check_in?.check_in_id ?? r.data?.check_in_id;
  assert.ok(id, JSON.stringify(r));
  await ok("GET", `/api/check-in/${id}`);
  await ok("GET", "/api/checkins/opd");
});

test("SC-05 input the database refuses gets a message, not a server error", async () => {
  const r = await api("POST", "/api/category-master", { token, body: {} });
  assert.equal(r.status, 400, JSON.stringify(r.data));
  assert.match(r.data.message, /Missing required value/);
});

test("SC-06 follow-up visit and the visit lists", async () => {
  await ok("POST", "/api/opd-visits/opd/follow-up", { patient_id: patient, visit_date: "2026-12-12", symptoms: "cough" });
  for (const url of ["/api/opd-visits", "/api/opd-visits/today", "/api/opd-visits/date?date=2026-12-12"]) await ok("GET", url);
});

test("SC-07 drug item, emergency triage, asset category", async () => {
  await ok("POST", "/api/drugs-items/create", { item_id: 1, generic_name: "Paracetamol", brand_name: "P" });
  await ok("GET", "/api/drugs-items");
  await ok("POST", "/api/emergency-triage/create", { first_name: "Walk", last_name: "In", gender: "male", reason_for_visit: "fall", triage_level: "urgent" });
  await ok("GET", "/api/emergency-triage");
  await ok("POST", "/api/asset-master", { category_name: "Monitors", category_code: "MON" });
  await ok("GET", "/api/asset-master");
});
