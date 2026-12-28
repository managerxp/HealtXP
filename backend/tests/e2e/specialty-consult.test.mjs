// Specialty consultation: doctor specialization -> screen key, context API, draft/final data, growth history, hospital separation.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";
import { keyFor, validateSpecialty, canAccess, summaryLines } from "../../utils/specialty.js";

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
  assert.equal(r.data.active.key, "paediatrics"); assert.equal(r.data.specialties[1].panel, true);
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

test("SC-03 diabetology: rules and finalised readings reach the diabetes record", async () => {
  assert.ok(validateSpecialty("diabetology", { glucose: { value: 5, context: "fasting" } }).error);
  assert.ok(validateSpecialty("diabetology", { glucose: { value: 120, context: "never" } }).error);
  assert.ok(validateSpecialty("diabetology", { hba1c: 40 }).error);
  assert.equal(keyFor("Diabetologist"), "diabetology");
  await visit(A, "V-SC-2");
  const url = "/V-SC-2/specialty/diabetology";
  const x = await C(A, "PUT", url, { status: "final", data: { glucose: { value: 142, context: "fasting" }, hba1c: 7.4, notes: "Review diet" } });
  assert.equal(x.status, 200, JSON.stringify(x.data));
  const r = await sql("SELECT kind, value, context FROM diabetes_records WHERE patient_id=$1 ORDER BY kind", [A.patient_id]);
  assert.deepEqual(r.rows.map((y) => [y.kind, Number(y.value), y.context]), [["glucose", 142, "fasting"], ["hba1c", 7.4, null]]);
  assert.equal((await C(A, "PUT", url, { data: {} })).status, 409);
  // paediatric hook still works after the refactor
  await visit(A, "V-SC-3");
  assert.equal((await C(A, "PUT", "/V-SC-3/specialty/paediatrics", { status: "final", data: { growth: { weight: 10 } } })).status, 200);
  assert.equal((await sql("SELECT 1 FROM paeds_records WHERE patient_id=$1 AND kind='growth' AND details->>'weight'='10'", [A.patient_id])).rows.length, 1);
});

test("SC-04 psychiatry: partial scales refused, complete ones scored, level kept, nurses locked out", async () => {
  assert.equal(keyFor("Psychiatrist"), "psychiatry");
  assert.equal(canAccess("psychiatry", { role: "nurse" }), false); assert.equal(canAccess("psychiatry", { role: "Doctor" }), true); assert.equal(canAccess("paediatrics", { role: "nurse" }), true);
  assert.ok(validateSpecialty("psychiatry", { phq9: [1, 2, 3] }).error);
  assert.ok(validateSpecialty("psychiatry", { risk: { suicidal_ideation: "active" } }).error);
  await visit(A, "V-SC-4");
  const url = "/V-SC-4/specialty/psychiatry", phq = [2, 2, 2, 2, 2, 2, 2, 2, 1];
  const risk = { suicidal_ideation: "active", plan: "yes", intent: "no", means_access: "no", previous_attempt: "no", homicidal_ideation: "no", substance_use: "no", hopelessness: "yes", support: "limited" };
  const x = await C(A, "PUT", url, { status: "final", data: { phq9: phq, gad7: ["", "", "", "", "", "", ""], risk, notes: "Review in 1 week" } });
  assert.equal(x.status, 200, JSON.stringify(x.data));
  const r = await sql("SELECT kind, score, details FROM psychiatry_records WHERE patient_id=$1 ORDER BY kind", [A.patient_id]);
  assert.deepEqual(r.rows.map((y) => y.kind), ["phq9", "risk"]);
  assert.equal(Number(r.rows[0].score), 17); assert.equal(r.rows[0].details.severity, "moderately severe"); assert.equal(r.rows[0].details.item9, 1);
  assert.equal(r.rows[1].details.level, "high");
  // a draft that comes back as { answers, score } can be saved again without losing the scale
  await visit(A, "V-SC-5");
  await C(A, "PUT", "/V-SC-5/specialty/psychiatry", { data: { phq9: phq } });
  const back = (await C(A, "GET", "/V-SC-5/specialty/psychiatry")).data.data.data;
  assert.equal((await C(A, "PUT", "/V-SC-5/specialty/psychiatry", { data: back })).status, 200);
  assert.equal((await C(A, "GET", "/V-SC-5/specialty/psychiatry")).data.data.data.phq9.score, 17);
});

test("SC-05 ophthalmology: both eyes required, finalised findings reach the eye record", async () => {
  assert.equal(keyFor("Ophthalmologist"), "ophthalmology");
  assert.ok(validateSpecialty("ophthalmology", { acuity: { right: { unaided: "6/9" } } }).error, "left eye missing");
  assert.ok(validateSpecialty("ophthalmology", { acuity: { right: { unaided: "6/7" }, left: { unaided: "6/6" } } }).error);
  assert.ok(validateSpecialty("ophthalmology", { followup: { reason: "IOP check" } }).error, "needs a date");
  const acuity = { right: { unaided: "6/18", pinhole: "6/9", iop: "24", sph: "-1.5" }, left: { unaided: "6/6" } };
  assert.equal(validateSpecialty("ophthalmology", { acuity }).data.slitlamp, null);
  await visit(A, "V-SC-6");
  const url = "/V-SC-6/specialty/ophthalmology";
  const x = await C(A, "PUT", url, { status: "final", data: { acuity, followup: { eye: "right", due_date: "2027-02-01", reason: "IOP check" } } });
  assert.equal(x.status, 200, JSON.stringify(x.data));
  const r = await sql("SELECT kind, details FROM eye_records WHERE patient_id=$1 ORDER BY kind", [A.patient_id]);
  assert.deepEqual(r.rows.map((y) => y.kind), ["acuity", "followup"]);
  assert.equal(r.rows[0].details.right.iop, 24); assert.equal(r.rows[0].details.right.refraction.sph, -1.5);
});

test("SC-06 obgyn: antenatal visit needs an active pregnancy and reaches the pregnancy record", async () => {
  assert.equal(keyFor("Obstetrics & Gynaecology"), "obgyn");
  assert.ok(validateSpecialty("obgyn", { visit: { weight: 60 } }).error, "needs blood pressure");
  assert.ok(validateSpecialty("obgyn", { visit: { bp_sys: 80, bp_dia: 120 } }).error);
  assert.equal(validateSpecialty("obgyn", { notes: "Menorrhagia, scan advised" }).data.visit, null);
  await visit(A, "V-SC-7");
  const url = "/V-SC-7/specialty/obgyn", visitData = { bp_sys: 150, bp_dia: 95, weight: 66, fhr: 140, hb: 10.2, urine_protein: "+", presentation: "cephalic", movements: "normal" };
  assert.equal((await C(A, "PUT", url, { data: { visit: visitData } })).status, 409, "no pregnancy yet");
  assert.equal((await C(A, "PUT", url, { data: { notes: "Gynae review only" } })).status, 200, "notes alone are fine");
  const lmp = new Date(Date.now() - 20 * 7 * 864e5).toISOString().slice(0, 10);
  assert.equal((await api("POST", `/api/ob/patient/${A.patient_id}/pregnancy`, { token: A.token, body: { lmp, gravida: 1 } })).status, 201);
  const x = await C(A, "PUT", url, { status: "final", data: { visit: visitData, notes: "BP high, recheck" } });
  assert.equal(x.status, 200, JSON.stringify(x.data));
  const r = await sql("SELECT kind, details FROM ob_records WHERE patient_id=$1", [A.patient_id]);
  assert.equal(r.rows.length, 1); assert.equal(r.rows[0].details.bp_sys, 150); assert.equal(r.rows[0].details.urine_protein, "+");
});

test("SC-07 dental: chart, plan and visit note from one consultation, with the chart rules", async () => {
  assert.equal(keyFor("Dentistry"), "dental");
  assert.ok(validateSpecialty("dental", { teeth: [{ tooth: 99, condition: "caries" }] }).error);
  assert.ok(validateSpecialty("dental", { plan: [{ procedure: "Filling", cost: 500 }] }).error, "filling needs a tooth");
  assert.ok(validateSpecialty("dental", { next_visit_on: "2027-01-01" }).error, "a visit date alone says nothing");
  assert.equal(validateSpecialty("dental", { complaint: "x", teeth: [{ tooth: "", condition: "caries" }], plan: [{ procedure: "Filling", tooth: "", cost: "" }] }).data.teeth.length, 0, "untouched rows are ignored");
  await visit(A, "V-SC-8");
  const url = "/V-SC-8/specialty/dental", P = A.patient_id;
  // a plan item accepted earlier and one the dentist now advises; tooth 36 is already extracted so a filling there is refused
  await sql("INSERT INTO dental_teeth (hospital_id, patient_id, tooth, condition) SELECT hospital_id, patient_id, 36, 'extracted' FROM patients WHERE patient_id=$1", [P]);
  await sql("INSERT INTO dental_plan_items (hospital_id, patient_id, tooth, procedure, cost, status) SELECT hospital_id, patient_id, 16, 'Root canal', 4000, 'accepted' FROM patients WHERE patient_id=$1", [P]);
  const item = (await sql("SELECT item_id FROM dental_plan_items WHERE patient_id=$1", [P])).rows[0].item_id;
  assert.equal((await C(A, "PUT", url, { data: { plan: [{ tooth: 36, procedure: "Filling", cost: 800 }] } })).status, 409);
  assert.equal((await C(A, "PUT", url, { data: { done_item_ids: [item + 999], complaint: "pain" } })).status, 409);
  const body = { complaint: "Pain upper right", findings: "Deep caries 16", teeth: [{ tooth: 26, condition: "caries" }], plan: [{ tooth: 26, procedure: "Filling", cost: 800 }], done_item_ids: [item], next_visit_on: "2027-03-01" };
  const x = await C(A, "PUT", url, { status: "final", data: body });
  assert.equal(x.status, 200, JSON.stringify(x.data));
  const q = async (t) => (await sql(t, [P])).rows;
  assert.equal((await q("SELECT condition FROM dental_teeth WHERE patient_id=$1 AND tooth=16"))[0].condition, "root_canal", "done procedure updated the chart");
  assert.equal((await q("SELECT condition FROM dental_teeth WHERE patient_id=$1 AND tooth=26"))[0].condition, "caries");
  assert.deepEqual((await q("SELECT procedure, status FROM dental_plan_items WHERE patient_id=$1 ORDER BY item_id")).map((r) => [r.procedure, r.status]), [["Root canal", "done"], ["Filling", "planned"]]);
  assert.equal((await q("SELECT complaint FROM dental_visits WHERE patient_id=$1"))[0].complaint, "Pain upper right");
});

test("SC-08 printed slip lines: short, readable, and psychiatry shows scores only", async () => {
  const L = (k, d) => summaryLines(k, validateSpecialty(k, d).data);
  assert.deepEqual(L("paediatrics", { growth: { weight: 14.2, height: 96 }, development: { language: "concern", social: "on track" }, feeding: "Breast and solids" }),
    ["Growth: weight 14.2 kg, height 96 cm", "Development concerns: language", "Feeding: Breast and solids"]);
  assert.deepEqual(L("diabetology", { glucose: { value: 142, context: "post_meal" }, hba1c: 7.4 }), ["Blood sugar: 142 mg/dL (post meal)", "HbA1c: 7.4%"]);
  const risk = { suicidal_ideation: "none", plan: "no", intent: "no", means_access: "no", previous_attempt: "no", homicidal_ideation: "no", substance_use: "no", hopelessness: "no", support: "good" };
  const psy = L("psychiatry", { phq9: [1, 1, 1, 1, 1, 1, 1, 1, 1], risk, notes: "private" });
  assert.deepEqual(psy, ["PHQ-9: 9 (mild)"]);
  const eye = L("ophthalmology", { acuity: { right: { unaided: "6/18", pinhole: "6/9", iop: "24" }, left: { unaided: "6/6" } } });
  assert.equal(eye[0], "Vision: right 6/9, pressure 24; left 6/6");
  assert.deepEqual(L("obgyn", { visit: { bp_sys: 150, bp_dia: 95, urine_protein: "+", oedema: true } }), ["Antenatal visit: BP 150/95, urine protein +, swelling"]);
  assert.deepEqual(L("general", {}), []);
  await visit(A, "V-SC-9");
  await C(A, "PUT", "/V-SC-9/specialty/diabetology", { data: { hba1c: 8.1 } });
  const r = await C(A, "GET", "/V-SC-9/summary");
  assert.deepEqual(r.data.sections.map((x) => [x.title, x.status, x.lines]), [["Diabetes findings", "draft", ["HbA1c: 8.1%"]]]);
  assert.deepEqual((await C(B, "GET", "/V-SC-9/summary")).data.sections, []);
});
