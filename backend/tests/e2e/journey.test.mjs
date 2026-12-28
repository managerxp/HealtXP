// One patient from registration to discharge, each step done with the login of the staff member who does it.
// WhatsApp goes to a stand-in on this computer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import jwt from "jsonwebtoken";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, a) => { const c = new pg.Client({ connectionString: url }); await c.connect(); try { return (await c.query(q, a)).rows; } finally { await c.end(); } };
const short = (d) => JSON.stringify(d)?.slice(0, 260);
const failed = [];
const step = async (who, name, p) => { const r = await p; if (r.status >= 300) failed.push(`${who} ${name} ${r.status}`); console.log(`${r.status < 300 ? "ok  " : "FAIL"} ${who.padEnd(6)} ${name} ${r.status}${r.status < 300 ? "" : " " + short(r.data)}`); return r; };
const find = (o, k) => o && typeof o === "object" ? (o[k] ?? Object.values(o).map((v) => find(v, k)).find((v) => v != null)) : undefined;

test("journey", async () => {
  const sent = [];
  const wa = createServer((q, s) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { sent.push(JSON.parse(b)); s.setHeader("content-type", "application/json"); s.end('{"messages":[{"id":"w1"}]}'); }); }).listen(6193);
  await resetDb();
  const server = await startServer({ extraEnv: { WHATSAPP_GRAPH_URL: "http://localhost:6193", WHATSAPP_TOKEN: "t", WHATSAPP_PHONE_ID: "1", FRONTEND_URLS: "http://localhost:5180" } });
  const messages = async (label) => { await new Promise((r) => setTimeout(r, 1500)); const names = sent.splice(0).map((m) => m.template?.name ?? m.type); console.log(`     WhatsApp after ${label}: ${names.join(", ") || "nothing"}`); return names; };
  try {
    const email = "journey.admin@example.test", password = "E2e-Passw0rd!";
    const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Journey Hospital", email, password, contact_number: "9000000700", admin_first_name: "Ad", admin_last_name: "Min", address: "1 Road" } });
    const h = made.data.data.hospital.id;
    const admin = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
    const staff = {}, ids = {};
    let n = 0;
    for (const [k, role] of [["front", "receptionist"], ["nurse", "nurse"], ["doctor", "doctor"], ["lab", "lab technician"], ["bill", "accountant"]]) {
      const r = await step("admin", `add ${role}`, api("POST", "/api/employees", { token: admin, body: { hospital_id: h, firstName: k, lastName: "Staff", gender: "Female", dob: "1990-01-01", role, emailId: `j.${k}@example.test`, phoneNumber: `900000071${n++}`, joiningDate: "2026-01-01", employmentType: "full-time" } }));
      ids[k] = find(r.data, "employee_id");
      staff[k] = jwt.sign({ id: ids[k], employee_id: ids[k], hospital_id: h, role }, env.JWT_SECRET, { expiresIn: "1h" });
    }
    const call = (who, name, method, path, body) => step(who, name, api(method, `/api/${path}`, { token: who === "admin" ? admin : staff[who], body }));

    // beds, set up by the admin
    await call("admin", "building", "POST", "building-master/add-building", { hospital_id: h, building_code: "JB", building_name: "Block", number_of_floors: 1, status: "active" });
    await call("admin", "floor", "POST", "floor-master", { hospital_id: h, building_id: (await sql("select building_id from buildings where hospital_id=$1", [h]).catch(() => [{}]))[0]?.building_id ?? 1, floor_code: "JF", floor_name: "Ground", status: "active" });
    await call("admin", "ward", "POST", "wards-master", { hospital_id: h, ward_name: "Ward", ward_code: "JW", floor_id: (await sql("select floor_id from floors where hospital_id=$1", [h]).catch(() => [{}]))[0]?.floor_id ?? 1, capacity: 5, status: "active" });
    await call("admin", "room", "POST", "rooms-master", { hospital_id: h, room_name: "Room", room_code: "JR", floor_code: "JF", ward_code: "JW", room_type: "General", capacity: 2 });
    const bed = await call("admin", "bed", "POST", "beds-master", { hospital_id: h, bed_number: "J-1", ward_code: "JW", room_code: "JR", bed_type: "General", status: "Available", asset_id: 1, asset_code: "J-BED-1" });
    ids.bed = find(bed.data, "bed_id");
    assert.ok((await sql("select 1 from master_lab_tests where hospital_id=$1", [h])).length > 0, "a new clinic has no lab tests");
    ids.test = (await sql("select * from master_lab_tests where hospital_id=$1 order by 1 limit 1", [h]).then((r) => Object.values(r[0] ?? {})[0]));

    // 1. front desk
    const p = await call("front", "register patient", "POST", "patients", { hospital_id: h, FirstName: "Meena", LastName: "Journey", Gender: "Female", DateOfBirth: "1980-05-05", PhoneNumber: "9000000733", PrivacyConsent: "true", WhatsAppOptIn: "true" });
    ids.patient = find(p.data, "patient_id");
    ids.umr = (await sql("select umr_no from patients where patient_id=$1", [ids.patient]))[0].umr_no;
    console.log("     whatsapp consent stored: " + short(await sql("select c.whatsapp_opt_in from patients p join communication c using (contact_id) where patient_id=$1", [ids.patient])));
    await messages("registration");
    const c = await call("front", "OPD check-in with fee", "POST", "checkins/opd", { hospital_id: h, patient_id: ids.patient, chief_complaint: "Fever", employee_id: ids.doctor, total_amount: 300, is_paid: true, payment_mode: "Cash", currency: "INR", invoice_items: [{ service_name: "Consultation", quantity: 1, unit_price: 300 }] });
    ids.visit = find(c.data, "visit_id");
    await messages("check-in");

    // 2. nurse
    await call("nurse", "open the visit", "GET", `OPD-visits/${ids.visit}?hospital_id=${h}`);
    await call("nurse", "record vitals", "PUT", `OPD-visits/vitals-notes/${ids.visit}`, { hospital_id: h, patient_id: ids.patient, blood_pressure_systolic: 130, blood_pressure_diastolic: 85, heart_rate: 96, temperature: 101 });
    await call("nurse", "send to doctor", "PUT", `OPD-visits/${ids.visit}/send-to-doctor`, { hospital_id: h });

    // 3. doctor
    await call("doctor", "waiting list", "GET", `OPD-visits/today?hospital_id=${h}`);
    await call("doctor", "open the visit", "GET", `OPD-visits/${ids.visit}?hospital_id=${h}`);
    await call("doctor", "complaint and diagnosis", "PUT", `OPD-visits/medical-details/${ids.visit}`, { hospital_id: h, cheif_complaint: "Fever 3 days", diagnosis: "Viral fever", doctor_notes: "Hydrate" });
    await call("doctor", "prescription", "POST", "prescriptions", { hospital_id: h, visit_id: ids.visit, patient_id: ids.patient, prescribed_by: ids.doctor, medicine: [{ drug_name: "Paracetamol", type: "Tablet", dosage: "500mg", quantity: "10", frequency: "1-0-1", duration: "5", food_timing: "After food" }], investigations: [] });
    await messages("prescription");
    const typed = await call("doctor", "type a test that is not listed", "POST", "prescriptions", { hospital_id: h, visit_id: ids.visit, patient_id: ids.patient, prescribed_by: ids.doctor, medicine: [], investigations: [{ order_type: "Lab Test", order_name: "Unlisted Test" }] });
    assert.deepEqual(typed.data.not_sent_to_lab, ["Unlisted Test"], short(typed.data));
    const map = await call("admin", "price the blood test", "POST", "revised-service-map", { hospital_id: h, service_type: "labtest", service_ref_id: ids.test, service_name: "Haemoglobin", price: 100, currency: "INR", is_active: true, status: "active", valid_from: "2026-01-01" });
    const o = await call("doctor", "order blood test", "POST", "investigations/create", { hospital_id: h, visit_id: ids.visit, patient_id: ids.patient, test_type: "lab", test_name: "Haemoglobin", test_id: ids.test, priority: "routine", ordered_by: ids.doctor });
    ids.order = find(o.data, "order_id");

    // 4. lab
    await call("lab", "see the orders", "GET", `investigations/filter/type-status?hospital_id=${h}&test_type=lab&status=ordered`);
    const s = await call("lab", "collect sample", "POST", "lab-test-sample-collections", { hospital_id: h, test_order_id: ids.order, test_id: ids.test, patient_id: ids.patient, visit_id: ids.visit, sample_type: "Blood", status: "Collected", umr_no: ids.umr });
    ids.collection = find(s.data, "collection_id");
    await call("lab", "verify sample", "PATCH", `lab-test-sample-collections/${ids.collection}/verify`, { hospital_id: h, status: "Verified", verified_by: ids.lab });
    await call("lab", "enter result", "POST", "lab-test-results", { hospital_id: h, test_order_id: ids.order, test_id: ids.test, patient_id: ids.patient, visit_id: ids.visit, umr_no: ids.umr, result_data: { haemoglobin: "12.1 g/dL" }, result_entered_by: ids.lab });
    const form = new FormData();
    form.set("hospital_id", h); form.set("generated_by", ids.lab); form.set("pdfFile", new Blob(["%PDF-1.4\n%%EOF"], { type: "application/pdf" }), "r.pdf");
    const up = await fetch(`${BASE}/api/lab-reports/store-pdf/${ids.order}`, { method: "POST", headers: { authorization: `Bearer ${staff.lab}` }, body: form });
    await step("lab", "save report PDF", Promise.resolve({ status: up.status, data: await up.text() }));
    assert.ok((await messages("report")).includes("healthxp_report_ready_v1"), "the report-ready WhatsApp message was not sent");
    await call("doctor", "read the report", "GET", `lab-reports/order/${ids.order}?hospital_id=${h}`);
    staff.patient = jwt.sign({ id: ids.patient, patientId: ids.patient, hospital_id: h, role: "patient" }, env.JWT_SECRET, { expiresIn: "1h" });
    const mine = await call("patient", "my reports", "GET", "portal/reports");
    const report = find(mine.data, "report_id");
    assert.ok(report, "the patient cannot see the report");
    await call("patient", "open the report file", "GET", `portal/reports/${report}/file`);
    await call("doctor", "read the results", "GET", `lab-test-results?hospital_id=${h}`);

    // 5. admission
    const a = await call("front", "admit to a bed", "POST", "ipd/admission", { hospital_id: h, patient_id: ids.patient, doctor_id: ids.doctor, bed_id: ids.bed, admission_reason: "Observation", diagnosis: "Viral fever", admitted_by: ids.front });
    ids.admission = find(a.data, "admission_id"); ids.casesheet = find(a.data, "casesheet_id") ?? find(a.data, "case_sheet_id");
    await messages("admission");
    await call("front", "bed chart", "GET", `ipd/bed-chart?hospital_id=${h}`);
    await call("nurse", "admitted patients", "GET", `ipd/patients?hospital_id=${h}`);
    await call("nurse", "ward vitals", "POST", "ipd/vitals", { hospital_id: h, admission_id: ids.admission, patient_id: ids.patient, casesheet_id: ids.casesheet, temperature: 99, pulse: 88, bp_systolic: 120, bp_diastolic: 80, recorded_by: ids.nurse });
    await call("doctor", "doctor round", "POST", "ipd/doctor-rounds", { hospital_id: h, admission_id: ids.admission, patient_id: ids.patient, casesheet_id: ids.casesheet, doctor_id: ids.doctor, subjective: "Better", plan: "Discharge today", notes: "Better" });

    // 6. discharge
    await call("doctor", "discharge summary", "POST", "ipd/discharge-summary", { hospital_id: h, admission_id: ids.admission, patient_id: ids.patient, casesheet_id: ids.casesheet, final_diagnosis_text: "Viral fever", treatment_summary: "Fluids", condition_at_discharge: "Stable", created_by: ids.doctor });
    await call("front", "bed charges bill", "POST", `ipd/generate-bed-bill/${ids.admission}`, { hospital_id: h });
    const cl = await call("front", "clearance list", "GET", `ipd/clearances/${ids.admission}?hospital_id=${h}`);
    const depts = [...new Set([...JSON.stringify(cl.data).matchAll(/"department":"([^"]+)"/g)].map((m) => m[1]))];
    console.log("     departments to clear: " + depts.join(", "));
    const refused = await api("PUT", `/api/ipd/clearance/${ids.admission}/Doctor`, { token: staff.front, body: { hospital_id: h, is_cleared: true } });
    assert.equal(refused.status, 403, "the front desk could clear the doctor approval");
    for (const d of depts) await call(d === "Doctor" ? "doctor" : d.toLowerCase().includes("nurs") ? "nurse" : "front", `clear ${d}`, "PUT", `ipd/clearance/${ids.admission}/${encodeURIComponent(d)}`, { hospital_id: h, is_cleared: true, cleared_by: ids.front });
    await call("front", "final discharge", "POST", "ipd/final-discharge", { hospital_id: h, admission_id: ids.admission, discharge_condition: "Stable" });
    console.log("     bed after discharge: " + short(await sql("select status from beds where bed_id=$1", [ids.bed]).catch((e) => e.message)));
    console.log("     ids " + short(ids));
    assert.deepEqual(failed, []);
  } finally {
    server.stop(); wa.closeAllConnections(); wa.close();
    const errs = server.log.split("\n").filter((l) => /(ERROR|Error:|violates|does not exist|syntax error)/.test(l));
    console.log("--- server errors ---\n" + [...new Set(errs)].slice(0, 15).map((l) => l.slice(0, 220)).join("\n"));
  }
});
