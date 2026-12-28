// DPDP: consent records, guardian rule for under-18s, patient data export and requests, access log.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa;
const codes = [];
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const t = {}, id = {};
const password = "E2e-Passw0rd!";
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const signIn = async (h, phone) => {
  await api("POST", "/api/auth/send-otp", { body: { PhoneNumber: phone, mode: "login", hospital_id: id[h] } });
  const otp = codes.filter((c) => c[0].slice(-10) === phone.slice(-10)).at(-1)?.[1];
  return api("POST", "/api/auth/verify-otp", { body: { PhoneNumber: phone, mode: "login", hospital_id: id[h], otp } });
};
const adult = { LastName: "Test", Gender: "Female", DateOfBirth: "1990-01-01" };

before(async () => {
  wa = createServer(async (req, res) => { // the fake WhatsApp
    let body = ""; for await (const chunk of req) body += chunk;
    const code = body.match(/"text":"(\d{6})"/)?.[1];
    if (code) codes.push([String(JSON.parse(body).to), code]);
    res.setHeader("content-type", "application/json").end('{"messages":[{"id":"wamid.test"}]}');
  });
  await new Promise((r) => wa.listen(6198, r));
  await resetDb();
  server = await startServer({ extraEnv: { WHATSAPP_API_URL: "", WHATSAPP_TOKEN: "test", WHATSAPP_PHONE_ID: "1", WHATSAPP_GRAPH_URL: "http://localhost:6198", WHATSAPP_OTP_TEMPLATE: "", GRIEVANCE_EMAIL: "privacy@example.test" } });
  t.super = await adminToken();
  const email = "dpdp@example.test";
  const made = await api("POST", "/api/hospital-info", { token: t.super, body: { country_id: 1, hospital_name: "Dpdp A", email, password, admin_first_name: "d", admin_last_name: "Admin" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  id.a = made.data.data.hospital.id;
  t.a = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
}, { timeout: 600000 });
after(() => { server?.stop(); wa?.close(); });

const mk = (body) => api("POST", "/api/patients", { token: t.a, body: { hospital_id: id.a, ...adult, ...body } });
const pid = (r) => r.data.patient?.patient_id ?? r.data.data?.patient_id ?? r.data.patient_id;

test("DP-01 registration with consent stores a consent record with the notice version", async () => {
  const r = await mk({ FirstName: "Asha", PhoneNumber: "9876500001", PrivacyConsent: "true", WhatsAppOptIn: "false" });
  assert.ok([200, 201].includes(r.status), JSON.stringify(r.data));
  id.asha = pid(r);
  const { rows } = await sql("SELECT purpose, granted, notice_version, given_by FROM consent_records WHERE patient_id = $1 ORDER BY purpose", [id.asha]);
  assert.deepEqual(rows.map((x) => [x.purpose, x.granted, x.given_by]), [["care_and_records", true, "patient"], ["whatsapp_updates", false, "patient"]]);
  assert.ok(rows[0].notice_version);
});

test("DP-02 a patient under 18 needs a guardian name; with one it is registered with guardian consent", async () => {
  const kid = { FirstName: "Kiran", DateOfBirth: new Date(Date.now() - 8 * 365.25 * 864e5).toISOString().slice(0, 10), PhoneNumber: "9876500002" };
  const no = await mk(kid);
  assert.equal(no.status, 400, JSON.stringify(no.data));
  const ok = await mk({ ...kid, GuardianName: "Meena Test", GuardianContactNo: "9876500002", PrivacyConsent: "true" });
  assert.ok([200, 201].includes(ok.status), JSON.stringify(ok.data));
  const { rows } = await sql("SELECT given_by, given_by_name FROM consent_records WHERE patient_id = $1 AND purpose = 'care_and_records'", [pid(ok)]);
  assert.deepEqual(rows[0], { given_by: "guardian", given_by_name: "Meena Test" });
});

test("DP-03 public self-registration needs the notice accepted", async () => {
  const body = { hospital_id: id.a, FirstName: "Self", LastName: "Reg", PhoneNumber: "9876500003", DateOfBirth: "1992-02-02", Gender: "Male" };
  assert.equal((await api("POST", "/api/patients/public-register", { body })).status, 400);
  const ok = await api("POST", "/api/patients/public-register", { body: { ...body, PrivacyConsent: "true" } });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  const { rows } = await sql("SELECT channel FROM consent_records WHERE patient_id = $1", [ok.data.user.id]);
  assert.equal(rows[0].channel, "self_registration");
});

test("DP-04 the notice contact is public", async () => {
  const r = await api("GET", "/api/auth/privacy-info");
  assert.equal(r.status, 200);
  assert.equal(r.data.grievance_email, "privacy@example.test");
});

test("DP-05 a patient can download their data and only theirs", async () => {
  const s = await signIn("a", "9876500001");
  assert.equal(s.status, 200, JSON.stringify(s.data));
  t.asha = s.data.token;
  const r = await api("GET", "/api/portal/my-data", { token: t.asha });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.profile.first_name, "Asha");
  assert.equal(r.data.profile.password, undefined);
  assert.equal(r.data.consents.length, 2);
});

test("DP-06 a patient can ask for a correction or erasure; one open request per kind", async () => {
  const bad = await api("POST", "/api/portal/requests", { token: t.asha, body: { type: "delete-everything", details: "x" } });
  assert.equal(bad.status, 400);
  const ok = await api("POST", "/api/portal/requests", { token: t.asha, body: { type: "correction", details: "My surname is spelt wrong" } });
  assert.equal(ok.status, 201, JSON.stringify(ok.data));
  id.req = ok.data.request.request_id;
  assert.equal((await api("POST", "/api/portal/requests", { token: t.asha, body: { type: "correction", details: "again" } })).status, 409);
  const mine = await api("GET", "/api/portal/requests", { token: t.asha });
  assert.equal(mine.data.requests.length, 1);
});

test("DP-07 only the hospital admin answers requests; the patient then sees the reply", async () => {
  assert.equal((await api("GET", "/api/privacy/admin/requests", { token: t.asha })).status, 403);
  const list = await api("GET", "/api/privacy/admin/requests", { token: t.a });
  assert.equal(list.status, 200, JSON.stringify(list.data));
  assert.equal(list.data.requests.length, 1);
  const done = await api("PUT", `/api/privacy/admin/requests/${id.req}`, { token: t.a, body: { status: "done", note: "Fixed" } });
  assert.equal(done.status, 200, JSON.stringify(done.data));
  assert.equal((await api("PUT", `/api/privacy/admin/requests/${id.req}`, { token: t.a, body: { status: "bogus" } })).status, 400);
  const mine = await api("GET", "/api/portal/requests", { token: t.asha });
  assert.deepEqual([mine.data.requests[0].status, mine.data.requests[0].resolution_note], ["done", "Fixed"]);
});

test("DP-08 opening a patient record is written to the access log", async () => {
  assert.equal((await api("GET", `/api/patients/${id.asha}`, { token: t.a })).status, 200);
  await pause(300);
  const log = await api("GET", `/api/privacy/admin/access-log?patient_id=${id.asha}`, { token: t.a });
  assert.equal(log.status, 200, JSON.stringify(log.data));
  assert.ok(log.data.log.some((l) => l.action === "GET" && l.entity === "patients" && l.actor_role !== "patient"), JSON.stringify(log.data.log));
  assert.equal((await api("GET", "/api/privacy/admin/access-log", { token: t.asha })).status, 403);
});
