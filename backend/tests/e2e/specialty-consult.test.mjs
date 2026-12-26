// Specialty consultation: doctor specialization -> screen key, context API, draft/final data, growth history, hospital separation.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";
import { keyFor, validateSpecialty } from "../../utils/specialty.js";

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(q, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function hosp(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ad", admin_last_name: "Min" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const hid = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: hid, FirstName: "Asha", LastName: "Rao", Gender: "Female", DateOfBirth: "1980-01-01", PhoneNumber: "9876543210" } });
  const patient_id = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  assert.ok(patient_id, "patient " + JSON.stringify(p.data).slice(0, 200));
  const emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [hid])).rows[0].employee_id;
  return { token, patient_id, emp };
}
const A = await hosp("Spec A", "xa@example.test"), B = await hosp("Spec B", "xb@example.test");
const C = (T, m, p, body) => api(m, `/api/consultation${p}`, { token: T.token, body });
const visit = async (T, id) => sql("INSERT INTO opd_visits (visit_id, patient_id, hospital_id) VALUES ($1,$2,(SELECT hospital_id FROM patients WHERE patient_id=$2))", [id, T.patient_id]);

test("SC-01 names map to screen keys, unknown falls back to general", () => {
  assert.equal(keyFor("Paediatrics"), "paediatrics"); assert.equal(keyFor("Pediatrician"), "paediatrics");
  assert.equal(keyFor("Cardiology"), "cardiology"); assert.equal(keyFor("General Medicine"), "general"); assert.equal(keyFor(null), "general");
  assert.ok(validateSpecialty("paediatrics", { growth: { weight: 900 } }).error);
  assert.ok(validateSpecialty("paediatrics", { development: { language: "great" } }).error);
  assert.ok(validateSpecialty("general", {}).error);
});

test("SC-02 context, save draft, final, growth history, isolation", async () => {
  await visit(A, "V-SC-1");
  // no specialization: general, no panel
  let r = await C(A, "GET", "/context/V-SC-1"); assert.equal(r.status, 200); assert.equal(r.data.active, null);
  // main + additional specialization
  await sql("UPDATE employees SET specialization='Paediatrics' WHERE employee_id=$1", [A.emp]);
  await sql("INSERT INTO doctor_specializations (hospital_id, employee_id, specialization) SELECT hospital_id, employee_id, 'Diabetology' FROM employees WHERE employee_id=$1", [A.emp]);
  r = await C(A, "GET", "/context/V-SC-1");
  assert.deepEqual(r.data.specialties.map((s) => s.key), ["paediatrics", "diabetology"]);
  assert.equal(r.data.active.key, "paediatrics"); assert.equal(r.data.specialties[1].panel, false);
  // bad data refused, draft saved and editable, final locks
  const url = "/V-SC-1/specialty/paediatrics";
  assert.equal((await C(A, "PUT", url, { data: { growth: { weight: 900 } } })).status, 400);
  { const x = await C(A, "PUT", url, { data: { growth: { weight: 14.2, height: 96 }, development: { language: "concern" } } }); assert.equal(x.status, 200, JSON.stringify(x.data)); }
  assert.equal((await C(A, "GET", url)).data.data.status, "draft");
  { const x = await C(A, "PUT", url, { status: "final", data: { growth: { weight: 14.5, height: 96 } } }); assert.equal(x.status, 200, JSON.stringify(x.data)); }
  assert.equal((await C(A, "PUT", url, { data: {} })).status, 409);
  const g = await sql("SELECT details FROM paeds_records WHERE patient_id=$1 AND kind='growth'", [A.patient_id]);
  assert.equal(g.rows.length, 1); assert.equal(Number(g.rows[0].details.weight), 14.5);
  // another hospital cannot see or write it
  assert.equal((await C(B, "GET", "/context/V-SC-1")).status, 404);
  assert.equal((await C(B, "PUT", url, { data: {} })).status, 404);
  assert.equal((await C(B, "GET", url)).data.data, null);
});
