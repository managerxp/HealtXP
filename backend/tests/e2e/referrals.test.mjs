// Referral tracker: status flow, overdue rule, entry checks, then the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { validateReferral, validateStatusChange, overdue } from "../../utils/referrals.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("RF-01 entry checks and status flow", () => {
  const ok = { kind: "internal", to_department: "Cardiology", reason: "Chest pain on exertion" };
  assert.equal(validateReferral(ok).value.urgency, "routine"); assert.equal(validateReferral(ok).value.to_facility, null);
  assert.match(validateReferral({ ...ok, kind: "other" }).error, /internal/); assert.match(validateReferral({ ...ok, to_department: "" }).error, /department or doctor/);
  assert.match(validateReferral({ ...ok, kind: "external" }).error, /other hospital/); assert.equal(validateReferral({ ...ok, kind: "external", to_facility: "City Heart Centre" }).value.to_facility, "City Heart Centre");
  assert.match(validateReferral({ ...ok, reason: " " }).error, /reason/); assert.match(validateReferral({ ...ok, urgency: "whenever" }).error, /urgent/);
  assert.equal(validateStatusChange("requested", { status: "accepted" }).value.status, "accepted");
  assert.match(validateStatusChange("requested", { status: "completed", note: "x" }).error, /can only move to/);
  assert.match(validateStatusChange("requested", { status: "declined" }).error, /reason/); assert.match(validateStatusChange("seen", { status: "completed" }).error, /outcome/);
  assert.equal(validateStatusChange("seen", { status: "completed", note: "Angiography advised" }).value.note, "Angiography advised");
  assert.match(validateStatusChange("completed", { status: "seen" }).error, /closed/); assert.match(validateStatusChange("declined", { status: "accepted" }).error, /closed/);
  assert.deepEqual([validateStatusChange("accepted", { status: "seen" }).error, validateStatusChange("accepted", { status: "declined", note: "x" }).error === undefined], [undefined, false]);
});
test("RF-02 overdue rule by urgency", () => {
  const now = new Date("2026-12-25T10:00:00Z"), ago = (d) => new Date(now - d * 864e5 - 1000).toISOString();
  assert.equal(overdue({ status: "requested", urgency: "emergency", created_at: ago(1) }, now), true);
  assert.equal(overdue({ status: "requested", urgency: "urgent", created_at: ago(2) }, now), false); assert.equal(overdue({ status: "accepted", urgency: "urgent", created_at: ago(3) }, now), true);
  assert.equal(overdue({ status: "requested", urgency: "routine", created_at: ago(13) }, now), false); assert.equal(overdue({ status: "requested", urgency: "routine", created_at: ago(14) }, now), true);
  assert.equal(overdue({ status: "seen", urgency: "emergency", created_at: ago(30) }, now), false, "already seen, waiting only for the outcome");
  assert.equal(overdue({ status: "completed", urgency: "emergency", created_at: ago(30) }, now), false);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (text, values) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { return await c.query(text, values); } finally { await c.end(); } };
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Refer Clinic", "r1@example.test"), B = await mk("Other Clinic", "r2@example.test");
{ const f = new FormData(); f.append("file", new Blob(["first_name,last_name,phone\nMeena,Iyer,9876500041\n"], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const pid = (await api("GET", "/api/diabetes/patients?q=Meena", { token: A.token })).data.data[0].patient_id;
const doc = jwt.sign({ id: 6, hospital_id: A.id, role: "doctor", name: "Dr Rao" }, env.JWT_SECRET, { expiresIn: "1h" });
const desk = jwt.sign({ id: 7, hospital_id: A.id, role: "receptionist", name: "Desk D" }, env.JWT_SECRET, { expiresIn: "1h" });
const lab = jwt.sign({ id: 8, hospital_id: A.id, role: "pharmacist" }, env.JWT_SECRET, { expiresIn: "1h" });

test("RF-03 server: create, follow to outcome, list, letter data, access", async () => {
  assert.equal((await api("GET", "/api/referral-tracker")).status, 401); assert.equal((await api("GET", "/api/referral-tracker", { token: lab })).status, 403);
  const body = { kind: "external", urgency: "urgent", to_department: "Cardiology", to_facility: "City Heart Centre", reason: "Exertional chest pain", clinical_summary: "ECG shows ST changes" };
  assert.equal((await api("POST", `/api/referral-tracker/patient/${pid}`, { token: desk, body })).status, 403, "front desk cannot create");
  assert.equal((await api("POST", `/api/referral-tracker/patient/${pid}`, { token: doc, body: { ...body, reason: "" } })).status, 400);
  assert.equal((await api("POST", `/api/referral-tracker/patient/${pid}`, { token: B.token, body })).status, 404, "other clinic");
  const c = await api("POST", `/api/referral-tracker/patient/${pid}`, { token: doc, body }); assert.equal(c.status, 201, JSON.stringify(c.data));
  const id = c.data.data.referral_id;
  assert.equal((await api("POST", `/api/referral-tracker/patient/${pid}`, { token: doc, body: { kind: "internal", to_department: "ENT", reason: "Hearing loss" } })).status, 201);

  const st = (token, status, note) => api("PATCH", `/api/referral-tracker/${id}/status`, { token, body: { status, note } });
  assert.equal((await st(desk, "completed", "x")).status, 409, "cannot skip steps");
  assert.equal((await st(desk, "declined")).status, 409, "reason needed"); assert.equal((await st(B.token, "accepted")).status, 404);
  assert.equal((await st(desk, "accepted")).status, 200); assert.equal((await st(doc, "seen")).status, 200);
  assert.equal((await st(doc, "completed")).status, 409, "outcome needed");
  assert.equal((await st(doc, "completed", "Angiography done, stent placed. Review in 2 weeks.")).status, 200);
  assert.equal((await st(doc, "seen")).status, 409, "closed");

  const one = (await api("GET", `/api/referral-tracker/${id}`, { token: doc })).data.data;
  assert.equal(one.status, "completed"); assert.equal(one.outcome, "Angiography done, stent placed. Review in 2 weeks."); assert.equal(one.hospital_name, "Refer Clinic"); assert.equal(one.patient, "Meena Iyer");
  assert.deepEqual(one.history.map((h) => h.status), ["requested", "accepted", "seen", "completed"]); assert.equal(one.history[1].by, "Desk D");
  assert.equal((await api("GET", `/api/referral-tracker/${id}`, { token: B.token })).status, 404);

  const open = (await api("GET", "/api/referral-tracker?status=open", { token: doc })).data; assert.equal(open.data.length, 1); assert.equal(open.data[0].to_department, "ENT"); assert.equal(open.counts.open, 1);
  assert.equal((await api("GET", "/api/referral-tracker", { token: doc })).data.data.length, 2);
  assert.equal((await api("GET", "/api/referral-tracker?kind=external", { token: doc })).data.data.length, 1);
  assert.equal((await api("GET", "/api/referral-tracker", { token: B.token })).data.data.length, 0);
  await sql("UPDATE referral_tracker SET created_at = NOW() - INTERVAL '20 days' WHERE status = 'requested'");
  assert.equal((await api("GET", "/api/referral-tracker?status=open", { token: doc })).data.counts.overdue, 1);
});
