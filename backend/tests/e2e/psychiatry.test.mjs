// Psychiatry care: scoring and rules, then the real server (entries, alerts, progress, confidential notes, access).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { validateEntry, summarize, riskLevel, band } from "../../utils/psychiatry.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("PS-01 PHQ-9 and GAD-7 scores and bands", () => {
  assert.deepEqual([0, 4, 5, 9, 10, 14, 15, 19, 20, 27].map((s) => band("phq9", s)), ["minimal", "minimal", "mild", "mild", "moderate", "moderate", "moderately severe", "moderately severe", "severe", "severe"]);
  assert.deepEqual([4, 5, 10, 15, 21].map((s) => band("gad7", s)), ["minimal", "mild", "moderate", "severe", "severe"]);
  const v = validateEntry("phq9", { answers: [1, 1, 1, 1, 1, 1, 1, 1, 2] });
  assert.equal(v.score, 10); assert.equal(v.details.severity, "moderate"); assert.equal(v.details.item9, 2);
  assert.match(validateEntry("phq9", { answers: [1, 2] }).error, /all 9/);
  assert.match(validateEntry("gad7", { answers: [1, 1, 1, 1, 1, 1, 4] }).error, /all 7/);
  assert.equal(validateEntry("gad7", { answers: [3, 3, 3, 3, 3, 3, 3] }).score, 21);
});
test("PS-02 risk checklist levels", () => {
  const base = { suicidal_ideation: "none", plan: "no", intent: "no", means_access: "no", previous_attempt: "no", homicidal_ideation: "no", substance_use: "no", hopelessness: "no", support: "good" };
  assert.equal(riskLevel(base), "low");
  assert.equal(riskLevel({ ...base, suicidal_ideation: "passive" }), "low");
  assert.equal(riskLevel({ ...base, suicidal_ideation: "passive", hopelessness: "yes" }), "moderate");
  assert.equal(riskLevel({ ...base, suicidal_ideation: "active" }), "moderate");
  assert.equal(riskLevel({ ...base, suicidal_ideation: "active", plan: "yes" }), "high");
  assert.equal(riskLevel({ ...base, homicidal_ideation: "yes" }), "high");
  assert.equal(validateEntry("risk", { details: { ...base, suicidal_ideation: "active", intent: "yes" } }).details.level, "high");
  assert.match(validateEntry("risk", { details: { ...base, plan: "maybe" } }).error, /plan/);
});
test("PS-03 other entries are checked", () => {
  const mse = { appearance: "unkempt", behaviour: "calm", speech: "normal", affect: "flat", thought_process: "logical", thought_content: "suicidal ideas", perception: "normal", orientation: "intact", insight: "partial", judgement: "intact", mood: "low" };
  assert.equal(validateEntry("mse", { details: mse }).details.concern, true);
  assert.equal(validateEntry("mse", { details: { ...mse, thought_content: "normal" } }).details.concern, false);
  assert.match(validateEntry("mse", { details: { ...mse, insight: "great" } }).error, /insight/);
  assert.match(validateEntry("session", { details: { minutes: 45 } }).error, /summary/);
  assert.match(validateEntry("session", { details: { summary: "x", minutes: 1 } }).error, /5 to 300/);
  assert.match(validateEntry("medication", { details: { name: "Sertraline", action: "start" } }).error, /Dose/);
  assert.match(validateEntry("nope", {}).error, /Unknown/);
});
test("PS-04 progress: change, trend, baseline, medicines and alerts", () => {
  const d = (n) => new Date(Date.now() - n * 864e5).toISOString();
  const ph = (n, score, item9 = 0) => ({ kind: "phq9", recorded_at: d(n), score, details: { item9 } });
  const s = summarize([ph(60, 20), ph(30, 14), ph(2, 7, 1),
    { kind: "gad7", recorded_at: d(5), score: 9, details: {} },
    { kind: "medication", recorded_at: d(50), details: { name: "Sertraline", action: "start", dose: "50 mg", frequency: "morning" } },
    { kind: "medication", recorded_at: d(20), details: { name: "sertraline", action: "change", dose: "100 mg", frequency: "morning" } },
    { kind: "medication", recorded_at: d(40), details: { name: "Clonazepam", action: "start", dose: "0.25 mg" } }, { kind: "medication", recorded_at: d(10), details: { name: "Clonazepam", action: "stop" } },
    { kind: "risk", recorded_at: d(1), details: { level: "moderate" } }, { kind: "session", recorded_at: d(3), details: {} }]);
  assert.deepEqual([s.phq9.score, s.phq9.severity, s.phq9.change, s.phq9.trend, s.phq9.baseline, s.phq9.fromBaselinePct], [7, "mild", -7, "improving", 20, 65]);
  assert.deepEqual([s.gad7.score, s.gad7.trend], [9, null]);
  assert.deepEqual(s.medicines.map((m) => [m.name.toLowerCase(), m.dose]), [["sertraline", "100 mg"]]);
  assert.equal(s.sessions, 1);
  assert.equal(s.alerts.length, 2); assert.match(s.alerts[0], /question 9/); assert.match(s.alerts[1], /moderate/);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Mind Clinic", "p1@example.test"), B = await mk("Other Clinic", "p2@example.test");
{ const f = new FormData(); f.append("file", new Blob(["first_name,last_name,phone\nRaj,Menon,9876500002\n"], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const patientId = (await api("GET", "/api/diabetes/patients?q=Raj", { token: A.token })).data.data[0].patient_id;
const doc2 = jwt.sign({ id: 777, hospital_id: A.id, role: "doctor", name: "Dr Two" }, env.JWT_SECRET, { expiresIn: "1h" });
const nurse = jwt.sign({ id: 999, hospital_id: A.id, role: "nurse" }, env.JWT_SECRET, { expiresIn: "1h" });
const post = (token, body) => api("POST", `/api/psychiatry/patient/${patientId}`, { token, body });
const get = (token) => api("GET", `/api/psychiatry/patient/${patientId}`, { token });

test("PS-05 entries, alerts, progress, and who may see what", async () => {
  assert.equal((await api("GET", "/api/psychiatry/forms")).status, 401);
  assert.equal((await api("GET", "/api/psychiatry/forms", { token: nurse })).status, 403, "nurses are kept out");
  assert.equal((await get(nurse)).status, 403);
  const forms = (await api("GET", "/api/psychiatry/forms", { token: A.token })).data;
  assert.equal(forms.scales.phq9.items.length, 9); assert.equal(forms.scales.gad7.items.length, 7);

  assert.equal((await post(A.token, { kind: "phq9", answers: [2, 2, 2, 2, 2, 2, 2, 2, 0], recordedAt: new Date(Date.now() - 20 * 864e5).toISOString() })).status, 201);
  const second = await post(A.token, { kind: "phq9", answers: [1, 1, 0, 1, 0, 0, 1, 0, 1] });
  assert.equal(second.status, 201); assert.equal(second.data.data.score, 5, "score is worked out on the server");
  assert.equal((await post(A.token, { kind: "phq9", answers: [1, 2] })).status, 400);
  assert.equal((await post(B.token, { kind: "phq9", answers: [0, 0, 0, 0, 0, 0, 0, 0, 0] })).status, 404, "other clinic");
  assert.equal((await post(A.token, { kind: "session", details: { type: "CBT", minutes: 50, summary: "Discussed sleep and avoidance.", plan: "Thought diary" } })).status, 201);
  assert.equal((await post(doc2, { kind: "session", details: { type: "Family", minutes: 30, summary: "Second doctor's private note." } })).status, 201);

  const g = (await get(A.token)).data;
  assert.equal(g.summary.phq9.score, 5); assert.equal(g.summary.phq9.change, -11); assert.equal(g.summary.phq9.trend, "improving");
  assert.match(g.summary.alerts[0], /question 9/, "item 9 was answered 1 in the latest form");
  assert.equal(g.records.filter((r) => r.kind === "session").length, 2);
  assert.match(g.records.find((r) => r.details.summary?.includes("sleep")).details.summary, /sleep/, "admin reads every note");

  const seen = (await get(doc2)).data.records.filter((r) => r.kind === "session");
  assert.equal(seen.find((r) => r.recorded_by === 777).details.summary, "Second doctor's private note.", "own note");
  const other = seen.find((r) => r.recorded_by !== 777); assert.equal(other.details.confidential, true); assert.equal(other.details.summary, undefined, "another doctor's note stays hidden");

  assert.equal((await get(B.token)).status, 404);
  const mine = g.records.find((r) => r.kind === "phq9" && r.score === 5);
  assert.equal((await api("DELETE", `/api/psychiatry/record/${mine.record_id}`, { token: doc2 })).status, 403, "not theirs");
  assert.equal((await api("DELETE", `/api/psychiatry/record/${mine.record_id}`, { token: A.token })).status, 200);
});
