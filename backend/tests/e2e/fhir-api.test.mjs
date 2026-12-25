// FHIR API: resource shapes, access keys, and that a key only ever sees its own hospital.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { patientRes, vitalObservations, labObservations, medicationRequests, conditionRes, searchset } from "../../utils/fhirApi.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("FH-01 resource shapes", () => {
  const p = patientRes({ patient_id: 7, umr_no: "U1", first_name: "Meena", last_name: "Rao", gender: "Female", date_of_birth: "1990-05-05", phone: "9876500044" });
  assert.deepEqual([p.resourceType, p.id, p.gender, p.birthDate, p.name[0].text], ["Patient", "7", "female", "1990-05-05", "Meena Rao"]);
  const v = vitalObservations({ vital_id: 3, patient_id: 7, visit_id: 9, blood_pressure_systolic: 120, blood_pressure_diastolic: 80, heart_rate: 72, temperature: 98.6, created_at: "2026-12-01T10:00:00Z" });
  assert.deepEqual(v.map((o) => o.id), ["v3-bp", "v3-hr", "v3-temp"]); assert.equal(v[0].component.length, 2); assert.equal(v[2].valueQuantity.code, "[degF]");
  const l = labObservations({ result_id: 5, patient_id: 7, result_data: { Hb: { value: "12.5", unit: "g/dL" }, Note: "ok" }, ranges_data: { Hb: "12-16" }, test_name: "CBC" });
  assert.equal(l[0].valueQuantity.value, 12.5); assert.equal(l[1].valueString, "ok"); assert.equal(l[0].referenceRange[0].text, "12-16");
  const m = medicationRequests({ prescription_id: 4, patient_id: 7, medicine: [{ drug_name: "Paracetamol", dosage: "500mg", frequency: "BD" }, { dosage: "x" }] });
  assert.equal(m.length, 1); assert.equal(m[0].dosageInstruction[0].text, "500mg, BD");
  assert.equal(conditionRes({ visit_id: 9, patient_id: 7, diagnosis: "Fever", icd_code: "R50.9" }).code.coding[0].code, "R50.9");
  assert.equal(searchset("http://x/fhir", [p]).total, 1);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(q, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function hosp(name, email, first) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ad", admin_last_name: "Min" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: h, FirstName: first, LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: first === "Meena" ? "9876500044" : "9876500055" } });
  const pid = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  return { h, token, pid };
}
const A = await hosp("Fhir Hospital A", "fa@example.test", "Meena"), B = await hosp("Fhir Hospital B", "fb@example.test", "Zoya");
const get = (path, key) => api("GET", `/fhir${path}`, { token: key });

test("FH-02 keys: admin issues them, the key shows once, revoke works, others cannot", async () => {
  assert.equal((await api("POST", "/api/fhir-keys", { token: A.token, body: { name: "x" } })).status, 400);
  const made = await api("POST", "/api/fhir-keys", { token: A.token, body: { name: "Partner lab" } });
  assert.equal(made.status, 201); assert.match(made.data.data.key, /^fxp_[0-9a-f]{48}$/);
  const list = await api("GET", "/api/fhir-keys", { token: A.token });
  assert.equal(list.data.data.length, 1); assert.equal(JSON.stringify(list.data).includes(made.data.data.key), false, "key is never listed again");
  assert.equal((await api("GET", "/api/fhir-keys", { token: B.token })).data.data.length, 0, "another hospital sees none");
  { const r = await get("/Patient", made.data.data.key); assert.equal(r.status, 200, JSON.stringify(r.data) + server.log.slice(-600)); }
  assert.equal((await api("DELETE", `/api/fhir-keys/${made.data.data.key_id}`, { token: B.token })).status, 404, "another hospital cannot revoke it");
  assert.equal((await api("DELETE", `/api/fhir-keys/${made.data.data.key_id}`, { token: A.token })).status, 200);
  assert.equal((await get("/Patient", made.data.data.key)).status, 401, "revoked key stops working");
});

test("FH-03 API: metadata open, key required, data is the hospital's own", async () => {
  const meta = await get("/metadata"); assert.equal(meta.status, 200); assert.equal(meta.data.resourceType, "CapabilityStatement");
  assert.equal((await get("/Patient")).status, 401); assert.equal((await get("/Patient", "fxp_nope")).status, 401);
  const mk = await api("POST", "/api/fhir-keys", { token: A.token, body: { name: "Key A" } }); assert.equal(mk.status, 201, JSON.stringify(mk.data)); const kA = mk.data.data.key;
  const kB = (await api("POST", "/api/fhir-keys", { token: B.token, body: { name: "Key B" } })).data.data.key;
  const pa = await get(`/Patient/${A.pid}`, kA); assert.equal(pa.status, 200); assert.equal(pa.data.name[0].text, "Meena Rao");
  const umr = pa.data.identifier[0].value;
  assert.equal((await get(`/Patient/${A.pid}`, kB)).status, 404, "B's key cannot read A's patient");
  assert.equal((await get(`/Patient?name=Meena`, kA)).data.total, 1); assert.equal((await get(`/Patient?name=Meena`, kB)).data.total, 0);
  assert.equal((await get(`/Patient?identifier=urn:healthxp:umr|${umr}`, kA)).data.total, 1);
  assert.equal((await get(`/Patient?phone=%2B91-98765-00044`, kA)).data.total, 1);
  assert.equal((await get("/Encounter", kA)).status, 400, "patient is required");
  assert.equal((await get("/Fish", kA)).status, 404);

  const v = (await sql("INSERT INTO opd_visits (patient_id, hospital_id, umr_no, visit_date, cheif_complaint, diagnosis, icd_code, created_by) VALUES ($1,$2,$3,NOW(),'Fever','Viral fever','B34.9',1) RETURNING visit_id", [A.pid, A.h, umr])).rows[0].visit_id;
  await sql("INSERT INTO opd_vitals (hospital_id, patient_id, visit_id, blood_pressure_systolic, blood_pressure_diastolic, heart_rate, temperature) VALUES ($1,$2,$3,118,76,80,37.2)", [A.h, A.pid, v]);
  await sql("INSERT INTO prescriptions (prescription_id, prescribed_by, hospital_id, visit_id, umr_no, medicine) VALUES (1,1,$1,$2,$3,$4)", [A.h, v, umr, JSON.stringify([{ drug_name: "Paracetamol", dosage: "500mg", frequency: "TDS", no_of_days: 3 }])]);
  await sql("INSERT INTO lab_test_result_entry (result_id, hospital_id, test_order_id, test_id, patient_id, visit_id, umr_no, result_data, ranges_data) VALUES (1,$1,1,1,$2,$3,$4,$5,$6)", [A.h, A.pid, v, umr, JSON.stringify({ Hb: { value: "13.1", unit: "g/dL" } }), JSON.stringify({ Hb: "12-16" })]);
  const enc = await get(`/Encounter?patient=${A.pid}`, kA); assert.equal(enc.data.total, 1); assert.equal(enc.data.entry[0].resource.reasonCode[0].text, "Fever");
  { const r = await get(`/Encounter/${v}`, kA); assert.equal(r.status, 200, `${v} ${JSON.stringify(enc.data.entry[0].resource.id)} ${JSON.stringify(r.data)}`); } assert.equal((await get(`/Encounter/${v}`, kB)).status, 404);
  assert.equal((await get(`/Condition?patient=Patient/${A.pid}`, kA)).data.entry[0].resource.code.coding[0].code, "B34.9");
  assert.equal((await get(`/MedicationRequest?patient=${A.pid}`, kA)).data.entry[0].resource.dosageInstruction[0].text, "500mg, TDS, for 3 days");
  assert.equal((await get(`/Observation?patient=${A.pid}&category=vital-signs`, kA)).data.total, 3);
  const labs = await get(`/Observation?patient=${A.pid}&category=laboratory`, kA); assert.equal(labs.data.total, 1); assert.equal(labs.data.entry[0].resource.valueQuantity.value, 13.1);
  assert.equal((await get(`/Observation?patient=${A.pid}&category=imaging`, kA)).status, 400);
  for (const r of ["Encounter", "Condition", "MedicationRequest", "Observation"]) assert.equal((await get(`/${r}?patient=${A.pid}`, kB)).data.total, 0, `${r}: B sees nothing of A's patient`);
  const raw = await fetch(`${BASE}/fhir/Patient/${A.pid}`, { headers: { Authorization: `Bearer ${kA}` } });
  assert.match(raw.headers.get("content-type"), /application\/fhir\+json/);
});
