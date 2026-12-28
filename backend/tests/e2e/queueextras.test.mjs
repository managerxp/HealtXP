// Queue extras: priority order, waiting-time estimate, counters, through the rules and the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { sortQueue, estimateMinutes, validatePriority, validateSettings, validateCounter } from "../../utils/queue.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("QX-01 rules", () => {
  const order = sortQueue([{ priority: "normal", token: 1, visitId: "a" }, { priority: "priority", token: 5, visitId: "b" }, { priority: "emergency", token: 9, visitId: "c" }, { priority: "priority", token: 3, visitId: "d" }, { priority: "normal", token: 2, visitId: "e" }]).map((r) => r.visitId);
  assert.deepEqual(order, ["c", "d", "b", "a", "e"]);
  assert.equal(estimateMinutes(3, 10), 30); assert.equal(estimateMinutes(0, 10), 0);
  assert.equal(validatePriority({ priority: "normal" }).value.reason, null); assert.match(validatePriority({ priority: "priority" }).error, /reason/);
  assert.equal(validatePriority({ priority: "emergency", reason: " chest pain " }).value.reason, "chest pain"); assert.match(validatePriority({ priority: "vip", reason: "x" }).error, /normal, priority/);
  assert.match(validateSettings({ minutes: 0 }).error, /1 to 120/); assert.match(validateSettings({ minutes: 7.5 }).error, /whole/);
  assert.deepEqual(validateSettings({ minutes: 8, counters: [" Room 1 ", "Room 1", "", "Room 2"] }).value, { minutes: 8, counters: ["Room 1", "Room 2"] });
  assert.equal(validateCounter("", ["Room 1"]).value, null); assert.equal(validateCounter("Room 1", ["Room 1"]).value, "Room 1");
  assert.match(validateCounter("Room 9", ["Room 1"]).error, /Choose one/); assert.equal(validateCounter("Anywhere", []).value, "Anywhere");
});

const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
await resetDb();
const server = await startServer();
after(() => server.stop());
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Queue Extras Clinic", email: "qx@example.test", password: "E2e-Passw0rd!", admin_first_name: "Asha", admin_last_name: "Rao" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const { rows: [emp] } = await sql("SELECT employee_id, hospital_id FROM employees ORDER BY employee_id LIMIT 1");
const H = emp.hospital_id;
const token = (await api("POST", "/api/auth/login", { body: { email: "qx@example.test", password: "E2e-Passw0rd!", hospital_id: H } })).data.token;
const ad = (await sql("INSERT INTO address (hospital_id) VALUES ($1) RETURNING address_id", [H])).rows[0].address_id;
const co = (await sql("INSERT INTO communication (hospital_id, phone_number) VALUES ($1,'9333344446') RETURNING contact_id", [H])).rows[0].contact_id;
const pt = async (n) => (await sql("INSERT INTO patients (hospital_id, first_name, last_name, gender, address_id, contact_id) VALUES ($1,$2,'Kumar','male',$3,$4) RETURNING patient_id", [H, n, ad, co])).rows[0].patient_id;
const visit = async (id, stage, nq, dq) => { const p = await pt("P" + id); await sql("INSERT INTO opd_visits (visit_id, hospital_id, patient_id, visit_date, queue_stage, nurse_queue_no, doctor_queue_no) VALUES ($1,$2,$3,NOW(),$4,$5,$6)", [id, H, p, stage, nq, dq]); await sql("INSERT INTO preferred_departments (hospital_id, visit_id, patient_id, employee_id, department_name) VALUES ($1,$2,$3,$4,'General')", [H, id, p, emp.employee_id]); };
await visit("V1", "nurse_queue", 1, null);
await visit("V2", "doctor_queue", 2, 1);
await visit("V3", "doctor_queue", 3, 2);
const doc = jwt.sign({ id: 3, hospital_id: H, role: "doctor", name: "Dr Rao" }, env.JWT_SECRET, { expiresIn: "1h" });
const lab = jwt.sign({ id: 4, hospital_id: H, role: "pharmacist" }, env.JWT_SECRET, { expiresIn: "1h" });
const today = () => api("GET", "/api/waiting-room/today", { token });

test("QX-02 server: priority order, estimate, counters, settings", async () => {
  const l0 = (await today()).data; assert.deepEqual(l0.data.map((r) => r.visitId), ["V1", "V2", "V3"]); assert.deepEqual(l0.settings, { minutes: 10, counters: [] });
  assert.deepEqual(l0.data.filter((r) => r.stage === "doctor_queue").map((r) => r.estimateMinutes), [0, 10], "first doctor patient 0, second 10");

  const pr = (t, body) => api("POST", "/api/waiting-room/priority", { token: t, body });
  assert.equal((await pr(undefined, { visitId: "V3", priority: "priority", reason: "x" })).status, 401); assert.equal((await pr(lab, { visitId: "V3", priority: "priority", reason: "x" })).status, 403);
  assert.equal((await pr(token, { visitId: "V3", priority: "priority" })).status, 400, "reason needed");
  assert.equal((await pr(token, { visitId: "V4", priority: "priority", reason: "x" })).status, 404, "completed");
  assert.equal((await pr(doc, { visitId: "V3", priority: "priority", reason: "Pregnant" })).status, 200);
  const l1 = (await today()).data.data; assert.deepEqual(l1.filter((r) => r.stage === "doctor_queue").map((r) => [r.visitId, r.estimateMinutes]), [["V3", 0], ["V2", 10]]);
  assert.equal(l1.find((r) => r.visitId === "V3").reason, "Pregnant");
  const feed = (await api("GET", `/api/public-waiting/${H}`)).data;
  assert.deepEqual(feed.waiting.find((g) => g.name === "Asha Rao").tokens, [2, 1], "priority token first on the TV"); assert.ok(!JSON.stringify(feed).includes("Pregnant"), "reason never public");
  assert.equal(feed.waiting.find((g) => g.name === "Asha Rao").waitMinutes, 20);
  assert.equal((await pr(token, { visitId: "V3", priority: "normal" })).status, 200);
  assert.deepEqual((await today()).data.data.filter((r) => r.stage === "doctor_queue").map((r) => r.visitId), ["V2", "V3"]);

  assert.equal((await api("PUT", "/api/waiting-room/settings", { token: doc, body: { minutes: 5, counters: ["Room 1"] } })).status, 403, "admin only");
  assert.equal((await api("PUT", "/api/waiting-room/settings", { token, body: { minutes: 0 } })).status, 400);
  assert.equal((await api("PUT", "/api/waiting-room/settings", { token, body: { minutes: 5, counters: ["Room 1", "Room 2"] } })).status, 200);
  assert.deepEqual((await api("GET", "/api/waiting-room/settings", { token: doc })).data.data, { minutes: 5, counters: ["Room 1", "Room 2"] });
  assert.equal((await api("PUT", "/api/waiting-room/settings", { token, body: { minutes: 6, counters: ["Room 1", "Room 2"] } })).status, 200, "saving twice works");
  assert.equal((await today()).data.data.find((r) => r.visitId === "V3").estimateMinutes, 6);

  assert.equal((await api("POST", "/api/waiting-room/call", { token, body: { visitId: "V2", counter: "Room 9" } })).status, 400);
  assert.equal((await api("POST", "/api/waiting-room/call", { token, body: { visitId: "V2", counter: "Room 2" } })).status, 200);
  const f2 = (await api("GET", `/api/public-waiting/${H}`)).data; assert.deepEqual(f2.calling.map((c) => [c.token, c.to]), [[1, "Room 2"]]);
  assert.equal((await today()).data.data.find((r) => r.visitId === "V2").counter, "Room 2");
});
