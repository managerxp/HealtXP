// Access log filters and CSV, staff export of a patient's data, and reads by other systems (FHIR keys) written to the same log.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const pw = "E2e-Passw0rd!";
async function hosp(name, email, first) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ad", admin_last_name: "Min" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, login = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data;
  const p = await api("POST", "/api/patients", { token: login.token, body: { hospital_id: h, FirstName: first, LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500066" } });
  return { h, token: login.token, adminId: login.user?.id, pid: p.data.patient?.patient_id ?? p.data.data?.patient_id };
}
const A = await hosp("Audit Hospital A", "pa@example.test", "Meena"), B = await hosp("Audit Hospital B", "pb@example.test", "Zoya");
const log = async (T, qs = "") => (await api("GET", `/api/privacy/admin/access-log${qs}`, { token: T.token })).data.log;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

test("PA-01 access log: filter by patient, staff and date; CSV; admins only", async () => {
  await api("GET", `/api/patients/${A.pid}`, { token: A.token }); await sleep(300);
  const all = await log(A); assert.ok(all.length >= 1);
  const mine = all.find((l) => String(l.entity_id) === String(A.pid)); assert.ok(mine, "the open is logged");
  assert.equal((await log(A, `?patient_id=${A.pid}`)).every((l) => String(l.entity_id) === String(A.pid)), true);
  assert.equal((await log(A, `?patient_id=999999`)).length, 0);
  assert.ok((await log(A, `?actor_id=${mine.actor_id}`)).length >= 1); assert.equal((await log(A, `?actor_id=424242`)).length, 0);
  const today = new Date().toLocaleDateString("en-CA");
  assert.ok((await log(A, `?from=${today}&to=${today}`)).length >= 1); assert.equal((await log(A, `?to=2020-01-01`)).length, 0);
  assert.equal((await log(A, `?from=not-a-date`)).length, all.length, "a bad date is ignored, not an error");
  assert.equal((await log(B)).some((l) => String(l.entity_id) === String(A.pid) && l.hospital_id === A.h), false);
  const raw = await fetch(`${BASE}/api/privacy/admin/access-log?format=csv`, { headers: { Authorization: `Bearer ${A.token}` } });
  assert.match(raw.headers.get("content-type"), /text\/csv/); const text = await raw.text();
  assert.match(text.split("\r\n")[0], /^created_at,actor_name,actor_role,actor_id,action,path/); assert.ok(text.split("\r\n").length >= 2);
  const clerk = jwt.sign({ id: 9, hospital_id: A.h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
  assert.equal((await api("GET", "/api/privacy/admin/access-log", { token: clerk })).status, 403);
});

test("PA-02 an admin can export one patient's data; only their own hospital's, only admins", async () => {
  const ok = await api("GET", `/api/privacy/admin/patients/${A.pid}/export`, { token: A.token });
  assert.equal(ok.status, 200); assert.equal(ok.data.profile.patient_id, A.pid); assert.ok(Array.isArray(ok.data.opd_visits)); assert.equal("password" in ok.data.profile, false);
  assert.equal((await api("GET", `/api/privacy/admin/patients/${A.pid}/export`, { token: B.token })).status, 404, "another hospital's admin gets nothing");
  const clerk = jwt.sign({ id: 9, hospital_id: A.h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
  assert.equal((await api("GET", `/api/privacy/admin/patients/${A.pid}/export`, { token: clerk })).status, 403);
});

test("PA-03 reads through a FHIR key are in the access log", async () => {
  const made = await api("POST", "/api/fhir-keys", { token: A.token, body: { name: "Partner lab" } });
  const key = made.data.data.key, id = made.data.data.key_id;
  assert.equal((await api("GET", `/fhir/Patient/${A.pid}`, { token: key })).status, 200);
  assert.equal((await api("GET", `/fhir/Encounter?patient=${A.pid}`, { token: key })).status, 200);
  await api("GET", "/fhir/metadata"); await sleep(400);
  const rows = (await log(A, `?patient_id=${A.pid}`)).filter((l) => l.actor_role === `fhir:${id}`);
  assert.equal(rows.length, 2, "both reads logged, the open metadata page is not");
  assert.deepEqual(rows.map((l) => l.action), ["GET", "GET"]); assert.ok(rows.some((l) => l.path === `/fhir/Patient/${A.pid}`));
  assert.equal((await log(B, `?patient_id=${A.pid}`)).some((l) => l.actor_role === `fhir:${id}`), false, "B cannot see A's log");
  assert.equal((await log(A, `?actor_id=${id}`)).some((l) => l.actor_role === `fhir:${id}`), false, "a key id is not mistaken for a staff id");
});
