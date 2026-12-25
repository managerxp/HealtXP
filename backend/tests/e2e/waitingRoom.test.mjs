// Waiting-room TV feed and the staff call button, through the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
await resetDb();
const server = await startServer();
after(() => server.stop());
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Queue Clinic", email: "q@example.test", password: "E2e-Passw0rd!", admin_first_name: "Asha", admin_last_name: "Rao" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const { rows: [emp] } = await sql("SELECT employee_id, hospital_id FROM employees ORDER BY employee_id LIMIT 1");
const H = emp.hospital_id;
const token = (await api("POST", "/api/auth/login", { body: { email: "q@example.test", password: "E2e-Passw0rd!", hospital_id: H } })).data.token;
const ad = (await sql("INSERT INTO address (hospital_id) VALUES ($1) RETURNING address_id", [H])).rows[0].address_id;
const co = (await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9333344446') RETURNING contact_id", [H])).rows[0].contact_id;
const pt = async (n) => (await sql("INSERT INTO patients (hospital_id, first_name, last_name, gender, address_id, contact_id) VALUES ($1,$2,'Kumar','male',$3,$4) RETURNING patient_id", [H, n, ad, co])).rows[0].patient_id;
const visit = async (id, stage, nq, dq) => { const p = await pt("P" + id); await sql("INSERT INTO opd_visits (visit_id, hospital_id, patient_id, visit_date, queue_stage, nurse_queue_no, doctor_queue_no) VALUES ($1,$2,$3,NOW(),$4,$5,$6)", [id, H, p, stage, nq, dq]); await sql("INSERT INTO preferred_departments (hospital_id, visit_id, patient_id, employee_id, department_name) VALUES ($1,$2,$3,$4,'General')", [H, id, p, emp.employee_id]); };
await visit("V1", "nurse_queue", 1, null);
await visit("V2", "doctor_queue", 2, 1);
await visit("V3", "doctor_queue", 3, 2);
await visit("V4", "completed", 4, 3);
const feed = () => api("GET", `/api/public-waiting/${H}`);

test("the TV feed needs no login and shows token numbers only, grouped by doctor", async () => {
  const r = await feed(); assert.equal(r.status, 200);
  assert.equal(r.data.hospital, "Queue Clinic");
  const names = r.data.waiting.map((g) => g.name).sort(); assert.deepEqual(names, ["Asha Rao", "Nurse (vitals)"]);
  assert.deepEqual(r.data.waiting.find((g) => g.name === "Asha Rao").tokens, [1, 2]);
  assert.deepEqual(r.data.waiting.find((g) => g.name === "Nurse (vitals)").tokens, [1]);
  const text = JSON.stringify(r.data); assert.ok(!/Kumar|P2|V2|9333344446/.test(text), "no patient names, ids or phones");
  assert.deepEqual(r.data.calling, []);
  assert.equal((await api("GET", "/api/public-waiting/9999999")).status, 404);
});

test("calling a token moves it to Now calling; only staff can call; finished visits are never called", async () => {
  assert.equal((await api("POST", "/api/waiting-room/call", { body: { visitId: "V2" } })).status, 401);
  const list = await api("GET", "/api/waiting-room/today", { token });
  assert.equal(list.data.data.length, 3); assert.equal(list.data.data[0].patient, "PV1 K");
  assert.equal((await api("POST", "/api/waiting-room/call", { token, body: { visitId: "V4" } })).status, 404, "completed visit");
  assert.equal((await api("POST", "/api/waiting-room/call", { token, body: { visitId: "nope" } })).status, 404);
  assert.equal((await api("POST", "/api/waiting-room/call", { token, body: { visitId: "V2" } })).status, 200);
  const r = (await feed()).data;
  assert.deepEqual(r.calling.map((c) => [c.token, c.to]), [[1, "Asha Rao"]]);
  assert.deepEqual(r.waiting.find((g) => g.name === "Asha Rao").tokens, [2], "a called token leaves the waiting list");
  await api("POST", "/api/waiting-room/call", { token, body: { visitId: "V1" } });
  assert.deepEqual((await feed()).data.calling.map((c) => c.to), ["Nurse", "Asha Rao"], "newest call first");
});
