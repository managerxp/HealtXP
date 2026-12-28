// Video visits (Jitsi link, join window, consent) and refill requests, through the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { windowState, validateVisit, validateRefill, validateDecision, newRoom, linkFor } from "../../utils/teleconsult.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("TC-01 rules", () => {
  const at = new Date("2026-12-25T10:00:00Z"), t = (m) => new Date(at.getTime() + m * 60000);
  assert.equal(windowState(at, t(-11)), "not_yet"); assert.equal(windowState(at, t(-10)), "open"); assert.equal(windowState(at, t(179)), "open"); assert.equal(windowState(at, t(181)), "closed");
  assert.match(validateVisit({ patient_id: 1 }).error, /patient and the doctor/); assert.match(validateVisit({ patient_id: 1, doctor_id: 2, scheduled_at: "x" }).error, /date and time/);
  assert.match(validateVisit({ patient_id: 1, doctor_id: 2, scheduled_at: "2020-01-01T10:00:00Z" }, at).error, /past/); assert.equal(validateVisit({ patient_id: "1", doctor_id: 2, scheduled_at: t(60) }, at).value.patient_id, 1);
  assert.notEqual(newRoom(2), newRoom(2)); assert.ok(linkFor("abc").endsWith("/abc") && linkFor("abc").startsWith("https://"));
  assert.match(validateRefill({}).error, /Choose the prescription/); assert.equal(validateRefill({ prescription_id: " P1 " }).value.prescription_id, "P1");
  assert.match(validateDecision({ decision: "decline" }).error, /reason/); assert.equal(validateDecision({ decision: "approve" }).value.status, "approved"); assert.match(validateDecision({}).error, /approve or decline/);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function clinic(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Te", admin_last_name: "Le" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [h])).rows[0].employee_id;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500099" } });
  const patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  await sql("INSERT INTO opd_visits (visit_id, hospital_id, patient_id) VALUES ($1,$2,$3)", [`V-${h}`, h, patient]);
  await sql("INSERT INTO prescriptions (prescription_id, hospital_id, visit_id, prescribed_by, medicine, instructions) VALUES ($1,$2,$3,$4,$5,'After food')", [`RX-${h}`, h, `V-${h}`, emp, JSON.stringify([{ drug_name: "Metformin", dosage: "500mg" }])]);
  return { h, token, emp, patient, rx: `RX-${h}`, pt: jwt.sign({ id: patient, hospital_id: h, role: "patient", name: "Meena" }, env.JWT_SECRET, { expiresIn: "1h" }) };
}
const A = await clinic("Tele Clinic A", "ta@example.test"), B = await clinic("Tele Clinic B", "tb@example.test");
const doc = jwt.sign({ id: A.emp, hospital_id: A.h, role: "doctor", name: "Dr Rao" }, env.JWT_SECRET, { expiresIn: "1h" });
const desk = jwt.sign({ id: 10, hospital_id: A.h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
const V = "/api/video-visits", P = "/api/portal";
const soon = (m) => new Date(Date.now() + m * 60000).toISOString();

test("TC-02 server: book, join window, consent, status, other clinic", async () => {
  assert.equal((await api("GET", V)).status, 401); assert.equal((await api("GET", V, { token: desk })).status, 403);
  assert.equal((await api("POST", V, { token: A.token, body: { patient_id: A.patient, doctor_id: A.emp } })).status, 400);
  assert.equal((await api("POST", V, { token: A.token, body: { patient_id: B.patient, doctor_id: A.emp, scheduled_at: soon(60) } })).status, 404, "other clinic's patient");
  const later = (await api("POST", V, { token: A.token, body: { patient_id: A.patient, doctor_id: A.emp, scheduled_at: soon(120), reason: "Sugar review" } })).data.data.visit_id;
  const now = (await api("POST", V, { token: A.token, body: { patient_id: A.patient, doctor_id: A.emp, scheduled_at: soon(5) } })).data.data.visit_id;
  const list = (await api("GET", `${V}?all=1`, { token: A.token })).data.data; assert.equal(list.length, 2); assert.ok(!("room" in list[0]), "room never listed"); assert.equal(list.find((x) => x.visit_id === later).window, "not_yet");
  assert.equal((await api("GET", V, { token: B.token })).data.data.length, 0, "other clinic sees none");

  assert.equal((await api("POST", `${V}/${later}/join`, { token: doc })).status, 409, "too early");
  const dj = await api("POST", `${V}/${now}/join`, { token: doc }); assert.equal(dj.status, 200); assert.match(dj.data.link, /^https:\/\/.+\/hxp-\d+-[0-9a-f]{18}$/);

  const pv = (await api("GET", `${P}/video-visits`, { token: A.pt })).data.visits; assert.equal(pv.length, 2); assert.equal(pv.find((x) => x.visit_id === now).window, "open"); assert.ok(!JSON.stringify(pv).includes("hxp-"), "no link before joining");
  assert.equal((await api("POST", `${P}/video-visits/${now}/join`, { token: A.pt, body: {} })).status, 400, "consent needed");
  assert.equal((await api("POST", `${P}/video-visits/${later}/join`, { token: A.pt, body: { consent: true } })).status, 409, "too early");
  assert.equal((await api("POST", `${P}/video-visits/${now}/join`, { token: B.pt, body: { consent: true } })).status, 404, "not their visit");
  const pj = await api("POST", `${P}/video-visits/${now}/join`, { token: A.pt, body: { consent: true } }); assert.equal(pj.status, 200); assert.equal(pj.data.link, dj.data.link, "same room");
  const row = (await sql("SELECT consent_at, patient_joined_at, doctor_joined_at FROM video_visits WHERE visit_id = $1", [now])).rows[0]; assert.ok(row.consent_at && row.patient_joined_at && row.doctor_joined_at);
  assert.equal((await api("PUT", `${V}/${now}/status`, { token: doc, body: { status: "scheduled" } })).status, 400);
  assert.equal((await api("PUT", `${V}/${now}/status`, { token: doc, body: { status: "completed" } })).status, 200);
  assert.equal((await api("PUT", `${V}/${now}/status`, { token: doc, body: { status: "no_show" } })).status, 404, "already closed");
  assert.equal((await api("POST", `${V}/${now}/join`, { token: doc })).status, 409);
  assert.equal((await api("PUT", `${V}/${later}/status`, { token: B.token, body: { status: "cancelled" } })).status, 404, "other clinic");
});

test("TC-03 server: refill request, decide, new prescription", async () => {
  const rq = (t, body) => api("POST", `${P}/refills`, { token: t, body });
  assert.equal((await rq(A.pt, {})).status, 400); assert.equal((await rq(B.pt, { prescription_id: A.rx })).status, 404, "not their prescription");
  assert.equal((await rq(A.pt, { prescription_id: A.rx, note: "Running low" })).status, 201); assert.equal((await rq(A.pt, { prescription_id: A.rx })).status, 409, "one pending at a time");
  assert.equal((await api("POST", `${P}/refills`, { token: A.token, body: { prescription_id: A.rx } })).status, 403, "staff token is not a patient");
  const q = (await api("GET", `${V}/refills/list`, { token: A.token })).data.data; assert.equal(q.length, 1); assert.equal(q[0].patient, "Meena Rao"); assert.equal(q[0].medicine[0].drug_name, "Metformin");
  assert.equal((await api("GET", `${V}/refills/list`, { token: B.token })).data.data.length, 0);
  const id = q[0].request_id, dec = (t, body) => api("POST", `${V}/refills/${id}/decide`, { token: t, body });
  assert.equal((await dec(jwt.sign({ id: 11, hospital_id: A.h, role: "receptionist" }, env.JWT_SECRET), { decision: "approve" })).status, 403, "only a doctor decides");
  assert.equal((await dec(doc, { decision: "decline" })).status, 400); assert.equal((await dec(B.token, { decision: "approve" })).status, 404);
  const ok = await dec(doc, { decision: "approve" }); assert.equal(ok.status, 200, JSON.stringify(ok.data)); assert.match(ok.data.new_prescription_id, /^RF-/);
  const copy = (await sql("SELECT medicine, visit_id, instructions FROM prescriptions WHERE prescription_id = $1", [ok.data.new_prescription_id])).rows[0]; assert.equal(copy.medicine[0].drug_name, "Metformin"); assert.equal(copy.visit_id, `V-${A.h}`); assert.match(copy.instructions, /Refill of/);
  assert.equal((await dec(doc, { decision: "approve" })).status, 409);
  assert.equal((await api("GET", `${P}/prescriptions`, { token: A.pt })).data.prescriptions.length, 2, "patient sees the new prescription");
  assert.equal((await api("GET", `${P}/refills`, { token: A.pt })).data.requests[0].status, "approved");
  assert.equal((await rq(A.pt, { prescription_id: A.rx })).status, 201, "can ask again after a decision");
  const id2 = (await api("GET", `${V}/refills/list`, { token: A.token })).data.data[0].request_id;
  assert.equal((await api("POST", `${V}/refills/${id2}/decide`, { token: doc, body: { decision: "decline", reason: "Needs a check-up first" } })).status, 200);
  assert.equal((await api("GET", `${P}/refills`, { token: A.pt })).data.requests[0].reason, "Needs a check-up first");
});
