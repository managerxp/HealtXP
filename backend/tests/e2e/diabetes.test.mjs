// Diabetes care: the rules, then the real server (entries, summary, due list, hospital isolation).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { validateEntry, summarize, glucoseStatus, a1cStatus, footRisk } from "../../utils/diabetes.js";
import { resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("DB-01 sugar and HbA1c labels", () => {
  assert.deepEqual([65, 110, 140, 320].map((v) => glucoseStatus(v, "fasting")), ["low", "in range", "high", "very high"]);
  assert.equal(glucoseStatus(170, "post_meal"), "in range"); assert.equal(glucoseStatus(190, "post_meal"), "high"); assert.equal(glucoseStatus(190, "random"), "in range");
  assert.deepEqual([6.8, 7.5, 9.4].map(a1cStatus), ["at target", "above target", "high"]);
});
test("DB-02 foot risk groups", () => {
  const ok = { sensation_right: "normal", sensation_left: "normal", pulses_right: "present", pulses_left: "present", ulcer: "none", deformity: "no", previous_ulcer: "no" };
  assert.equal(footRisk(ok).level, 0); assert.equal(footRisk({ ...ok, deformity: "yes" }).level, 0, "deformity alone is not a risk group");
  assert.equal(footRisk({ ...ok, sensation_left: "reduced" }).level, 1);
  assert.equal(footRisk({ ...ok, sensation_left: "absent", deformity: "yes" }).level, 2);
  assert.equal(footRisk({ ...ok, previous_ulcer: "yes" }).level, 3);
  assert.equal(footRisk({ ...ok, ulcer: "right" }).level, 4);
});
test("DB-03 entries are checked", () => {
  assert.match(validateEntry("glucose", { value: 5, context: "fasting" }).error, /between 20 and 800/);
  assert.match(validateEntry("glucose", { value: 100 }).error, /when it was taken/);
  assert.match(validateEntry("hba1c", { value: 30 }).error, /between 3 and 20/);
  assert.match(validateEntry("insulin", { details: { name: "Glargine", action: "start" } }).error, /Dose/);
  assert.equal(validateEntry("insulin", { details: { name: "Glargine", action: "stop" } }).value, null);
  assert.match(validateEntry("foot", { details: { ulcer: "none" } }).error, /Foot exam/);
  assert.match(validateEntry("screening", { details: { test: "teeth" } }).error, /eye, kidney or nerve/);
  assert.match(validateEntry("pills", {}).error, /Unknown/);
});
test("DB-04 summary: averages, trend, regimen and what is due", () => {
  const now = new Date("2026-12-25T10:00:00Z"), d = (n) => new Date(now - n * 864e5).toISOString();
  const rec = (kind, n, extra) => ({ kind, recorded_at: d(n), ...extra });
  const s = summarize([
    rec("glucose", 1, { value: 110, context: "fasting" }), rec("glucose", 2, { value: 200, context: "post_meal" }), rec("glucose", 3, { value: 60, context: "fasting" }), rec("glucose", 40, { value: 300, context: "random" }),
    rec("hba1c", 200, { value: 8.2 }), rec("hba1c", 20, { value: 7.4 }),
    rec("insulin", 90, { value: 10, details: { name: "Glargine", action: "start", timing: "night" } }), rec("insulin", 30, { value: 14, details: { name: "glargine", action: "change", timing: "night" } }),
    rec("insulin", 10, { value: 6, details: { name: "Aspart", action: "start", timing: "meals" } }), rec("insulin", 5, { details: { name: "Aspart", action: "stop" } }),
    rec("screening", 400, { details: { test: "eye", result: "mild NPDR" } }),
  ], now);
  assert.equal(s.glucose.readings30, 3); assert.equal(s.glucose.avg30, 123); assert.equal(s.glucose.lows30, 1); assert.equal(s.glucose.inRangePct30, 33);
  assert.equal(s.glucose.last.status, "in range");
  assert.deepEqual([s.hba1c.value, s.hba1c.change, s.hba1c.status], [7.4, -0.8, "above target"]);
  assert.deepEqual(s.insulin.map((i) => [i.name.toLowerCase(), i.dose]), [["glargine", 14]], "stopped Aspart is gone, Glargine shows its latest dose");
  const due = Object.fromEntries(s.due.map((x) => [x.key, x.status]));
  assert.deepEqual(due, { hba1c: "ok", eye: "overdue", kidney: "never", nerve: "never", foot: "never" });
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token;
};
const A = await mk("Sugar Clinic", "d1@example.test"), B = await mk("Other Clinic", "d2@example.test");
const imp = async (token, csv) => { const f = new FormData(); f.append("file", new Blob([csv], { type: "text/csv" }), "p.csv"); const r = await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: f }); assert.equal(r.status, 200); };
await imp(A, "first_name,last_name,phone\nMeera,Iyer,9876500001\n");
const find = async (token, q) => (await api("GET", `/api/diabetes/patients?q=${q}`, { token })).data.data;

test("DB-05 find a patient, add entries, see the summary; another clinic sees nothing", async () => {
  assert.equal((await api("GET", "/api/diabetes/patients?q=Meera")).status, 401);
  assert.deepEqual(await find(A, "Me"), [], "too short to search");
  const p = (await find(A, "Meera"))[0]; assert.equal(p.last_name, "Iyer");
  assert.deepEqual(await find(B, "Meera"), [], "other clinic cannot find her");
  const add = (body, token = A) => api("POST", `/api/diabetes/patient/${p.patient_id}`, { token, body });
  assert.equal((await add({ kind: "glucose", value: 95, context: "fasting" })).status, 201);
  assert.equal((await add({ kind: "glucose", value: 250, context: "post_meal" })).status, 201);
  assert.equal((await add({ kind: "hba1c", value: 8.1 })).status, 201);
  assert.equal((await add({ kind: "insulin", details: { name: "Glargine", dose: 12, action: "start", timing: "night" } })).status, 201);
  const foot = await add({ kind: "foot", details: { sensation_right: "reduced", sensation_left: "normal", pulses_right: "present", pulses_left: "present", ulcer: "none", deformity: "no", previous_ulcer: "no" } });
  assert.equal(foot.status, 201); assert.equal(foot.data.data.details.risk.level, 1);
  assert.equal((await add({ kind: "glucose", value: 5, context: "fasting" })).status, 400);
  assert.equal((await add({ kind: "glucose", value: 100, context: "fasting", recordedAt: new Date(Date.now() + 864e5).toISOString() })).status, 400, "future");
  assert.equal((await add({ kind: "glucose", value: 100, context: "fasting" }, B)).status, 404, "other clinic");

  const g = (await api("GET", `/api/diabetes/patient/${p.patient_id}`, { token: A })).data;
  assert.equal(g.records.length, 5); assert.equal(g.summary.glucose.last.value, 250); assert.equal(g.summary.glucose.avg30, 173);
  assert.equal(g.summary.hba1c.status, "above target"); assert.equal(g.summary.insulin[0].dose, 12); assert.equal(g.summary.foot.level, 1);
  assert.equal(g.summary.due.find((x) => x.key === "eye").status, "never");
  assert.equal((await api("GET", `/api/diabetes/patient/${p.patient_id}`, { token: B })).status, 404);

  const bad = g.records.find((r) => r.kind === "glucose" && Number(r.value) === 250);
  assert.equal((await api("DELETE", `/api/diabetes/record/${bad.record_id}`, { token: B })).status, 404, "other clinic cannot delete");
  assert.equal((await api("DELETE", `/api/diabetes/record/${bad.record_id}`, { token: A })).status, 200);
  assert.equal((await api("GET", `/api/diabetes/patient/${p.patient_id}`, { token: A })).data.records.length, 4);
});
