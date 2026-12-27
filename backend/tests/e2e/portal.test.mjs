// Patient portal: login code by SMS, family and hospital limits, lab reports.
import { portalBase, patientLink } from "../../utils/portalUrl.js";
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { writeFileSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { env, backend, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, sms;
const codes = []; // every SMS the backend "sent": [number, text]
const waSent = []; // every WhatsApp message it "sent" to the fake Meta address
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const last = (n) => codes.filter((c) => c[0] === n).at(-1)?.[1].match(/\b(\d{6})\b/)?.[1];
const t = {}, id = {};
const password = "E2e-Passw0rd!";
const ask = (h, phone, extra = {}) => api("POST", "/api/auth/send-otp", { body: { PhoneNumber: phone, mode: "login", hospital_id: id[h], ...extra } });
const signIn = async (h, phone) => (await api("POST", "/api/auth/verify-otp", { body: { PhoneNumber: phone, mode: "login", hospital_id: id[h], otp: last(phone) } }));

before(async () => {
  sms = createServer(async (req, res) => {
    if (req.method === "POST") {
      let body = ""; for await (const chunk of req) body += chunk;
      waSent.push(JSON.parse(body));
      return res.setHeader("content-type", "application/json").end('{"messages":[{"id":"wamid.test"}]}');
    }
    const q = new URL(req.url, "http://x").searchParams;
    codes.push([q.get("to"), q.get("text")]);
    res.end("ok");
  });
  await new Promise((r) => sms.listen(6198, r));
  await resetDb();
  server = await startServer({ extraEnv: { SMS_BASE_URL: "http://localhost:6198/send", SMS_USERNAME: "u", SMS_PASSWORD: "p", SMS_SENDER_ID: "HXP", PATIENT_TEST_PHONE: "9000000077", PATIENT_TEST_CODE: "135790", WHATSAPP_API_URL: "", WHATSAPP_TOKEN: "test", WHATSAPP_PHONE_ID: "1", WHATSAPP_GRAPH_URL: "http://localhost:6198", WHATSAPP_OTP_TEMPLATE: "" } });
  t.super = await adminToken();
  for (const h of ["a", "b"]) {
    const email = `${h}.portal@example.test`;
    const made = await api("POST", "/api/hospital-info", { token: t.super, body: { country_id: 1, hospital_name: `Portal ${h}`, email, password, admin_first_name: h, admin_last_name: "Admin" } });
    assert.equal(made.status, 201, JSON.stringify(made.data));
    id[h] = made.data.data.hospital.id;
    t[h] = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  }
  const mk = (h, body) => api("POST", "/api/patients", { token: t[h], body: { hospital_id: id[h], LastName: "Test", Gender: "Male", DateOfBirth: "1990-01-01", ...body } });
  const p1 = await mk("a", { FirstName: "Asha", PhoneNumber: "+91 98765 43210" });
  assert.ok([200, 201].includes(p1.status), JSON.stringify(p1.data));
  id.asha = p1.data.patient?.patient_id ?? p1.data.data?.patient_id ?? p1.data.patient_id;
  const p2 = await mk("a", { FirstName: "Ravi", PhoneNumber: "9000000011" });
  id.ravi = p2.data.patient?.patient_id ?? p2.data.data?.patient_id ?? p2.data.patient_id;
  // a report for Ravi (the other patient) and one for Asha, as the lab would store them
  const dir = path.join(backend, "uploads/lab-reports"); // where labReport.Controller keeps them
  mkdirSync(dir, { recursive: true });
  for (const [who, name] of [["asha", "zz-portal-asha.pdf"], ["ravi", "zz-portal-ravi.pdf"]]) {
    writeFileSync(path.join(dir, name), "%PDF-1.4 " + who);
    const cs = (await sql("INSERT INTO casesheets (hospital_id, patient_id) VALUES ($1,$2) RETURNING casesheet_id", [id.a, id[who]])).rows[0].casesheet_id;
    const o = (await sql("INSERT INTO investigation_orders (hospital_id, casesheet_id, patient_id, test_type, test_name) VALUES ($1,$2,$3,'lab','CBC') RETURNING order_id", [id.a, cs, id[who]])).rows[0].order_id;
    id[who + "Report"] = (await sql("INSERT INTO lab_test_reports (hospital_id, order_id, case_sheet_id, report_file_url) VALUES ($1,$2,$3,$4) RETURNING report_id", [id.a, o, cs, `/uploads/lab-reports/${name}`])).rows[0].report_id;
  }
}, { timeout: 600000 });
after(() => {
  server?.stop(); sms?.close();
  for (const n of ["asha", "ravi"]) rmSync(path.join(backend, `uploads/lab-reports/zz-portal-${n}.pdf`), { force: true });
});

test("PO-01 a code arrives by SMS and signs the patient in, even if typed another way", async () => {
  const sent = await ask("a", "9876543210");
  assert.equal(sent.status, 200, JSON.stringify(sent.data));
  const code = last("+91 98765 43210");
  assert.match(code, /^\d{6}$/, JSON.stringify(codes));
  const ok = await api("POST", "/api/auth/verify-otp", { body: { PhoneNumber: "9876543210", mode: "login", hospital_id: id.a, otp: code } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal(ok.data.user.role, "patient");
  t.asha = ok.data.token;
});

test("PO-02 unknown numbers get the same answer and no SMS", async () => {
  const before = codes.length;
  const r = await ask("a", "9111111111");
  assert.equal(r.status, 200);
  assert.equal(codes.length, before);
});

test("PO-03 a second code within a minute is refused; a wrong code is not accepted", async () => {
  assert.equal((await ask("a", "9876543210")).status, 429);
  const bad = await api("POST", "/api/auth/verify-otp", { body: { PhoneNumber: "9876543210", mode: "login", hospital_id: id.a, otp: "000000" } });
  assert.equal(bad.status, 400);
});

test("PO-04 the patient sees their own reports and opens the PDF", async () => {
  const list = await api("GET", "/api/portal/reports", { token: t.asha });
  assert.equal(list.status, 200, JSON.stringify(list.data));
  assert.deepEqual(list.data.reports.map((r) => r.report_id), [id.ashaReport]);
  const file = await fetch(`http://localhost:6199/api/portal/reports/${id.ashaReport}/file`, { headers: { authorization: `Bearer ${t.asha}` } });
  assert.equal(file.status, 200);
  assert.match(await file.text(), /^%PDF/);
});

test("PO-04b appointments list loads", async () => {
  const r = await api("GET", "/api/portal/appointments", { token: t.asha });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.appointments, []);
});

test("PO-04d the patient sees only their own prescriptions", async () => {
  const emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id.a])).rows[0].employee_id;
  for (const who of ["asha", "ravi"]) {
    await sql("INSERT INTO opd_visits (visit_id, patient_id, hospital_id) VALUES ($1,$2,$3)", [`ZZ-V-${who}`, id[who], id.a]);
    await sql("INSERT INTO prescriptions (prescription_id, hospital_id, visit_id, prescribed_by, medicine, instructions) VALUES ($1,$2,$3,$4,$5,'Rest')", [`ZZ-RX-${who}`, id.a, `ZZ-V-${who}`, emp, JSON.stringify([{ drug_name: `Med-${who}`, dosage: "500mg" }])]);
  }
  const r = await api("GET", "/api/portal/prescriptions", { token: t.asha });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.prescriptions.map((x) => x.prescription_id), ["ZZ-RX-asha"]);
  assert.equal(r.data.prescriptions[0].medicine[0].drug_name, "Med-asha");
});

test("PO-04c the patient sees only their own discharge summaries", async () => {
  for (const [who, note] of [["asha", "Asha advice"], ["ravi", "Ravi advice"]]) {
    const cs = (await sql("SELECT casesheet_id FROM casesheets WHERE patient_id = $1", [id[who]])).rows[0].casesheet_id;
    const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
    await c.connect();
    await c.query("SET session_replication_role = replica"); // no admission row needed for this check
    await c.query("INSERT INTO discharge_summaries (hospital_id, patient_id, casesheet_id, admission_id, advice_on_discharge) VALUES ($1,$2,$3,1,$4)", [id.a, id[who], cs, note]);
    await c.end();
  }
  const r = await api("GET", "/api/portal/discharge-summaries", { token: t.asha });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.deepEqual(r.data.summaries.map((x) => x.advice_on_discharge), ["Asha advice"]);
  assert.equal((await api("GET", "/api/portal/discharge-summaries")).status, 401);
});

test("PO-05 another patient's report cannot be opened", async () => {
  const other = await api("GET", `/api/portal/reports/${id.raviReport}/file`, { token: t.asha });
  assert.equal(other.status, 404);
});

test("PO-06 a patient token cannot use staff screens or another hospital", async () => {
  assert.equal((await api("GET", "/api/patients", { token: t.asha })).status, 403);
  assert.equal((await api("GET", `/api/patients/${id.ravi}`, { token: t.asha })).status, 403);
  assert.equal((await api("GET", `/api/patients/${id.asha}`, { token: t.asha })).status, 200);
});

test("PO-07 a patient of hospital a cannot sign in at hospital b", async () => {
  const n = codes.length;
  assert.equal((await ask("b", "9876543210")).status, 200);
  assert.equal(codes.length, n);
});

test("PO-08 hospital name is public, for the login page", async () => {
  const r = await api("GET", `/api/auth/hospital/${id.a}`);
  assert.equal(r.data.name, "Portal a");
});

test("PO-09 staff get their own hospital's public portal link; no login, no link", async () => {
  const r = await api("GET", "/api/portal-link", { token: t.a });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.hospital_id, id.a);
  assert.match(r.data.url, new RegExp(`/patient-login\\?h=${id.a}&name=[a-z0-9-]+$`));
  assert.equal((await api("GET", "/api/portal-link")).status, 401);
});

test("a local test gets a local link; the live address is used otherwise, and the name goes last", () => {
  const req = (origin) => ({ get: (k) => (k === "origin" ? origin : "server:6100"), protocol: "http" });
  const was = process.env.PORTAL_URL;
  process.env.PORTAL_URL = "https://health.example.test/";
  assert.equal(portalBase(req("http://localhost:5180")), "http://localhost:5180");
  assert.equal(portalBase(req("http://localhost.evil.test")), "https://health.example.test");
  assert.equal(portalBase(req(undefined)), "https://health.example.test");
  process.env.PORTAL_URL = was ?? "";
  assert.equal(patientLink("https://a.test/", 3, "City Care & Dental (Main)"), "https://a.test/patient-login?h=3&name=city-care-dental-main");
  assert.equal(patientLink("https://a.test", 3, ""), "https://a.test/patient-login?h=3");
});

test("the test number signs in with the fixed code, nothing is sent, and other numbers cannot use it", async () => {
  await api("POST", "/api/patients", { token: t.a, body: { hospital_id: id.a, FirstName: "Tess", LastName: "Test", Gender: "Female", DateOfBirth: "1990-01-01", PhoneNumber: "9000000077" } });
  const before = codes.length;
  assert.equal((await ask("a", "9000000077")).status, 200);
  assert.equal((await ask("a", "9000000077")).status, 200, "no wait for the test number");
  assert.equal(codes.length, before, "no message");
  const ok = await api("POST", "/api/auth/verify-otp", { body: { PhoneNumber: "9000000077", mode: "login", hospital_id: id.a, otp: "135790" } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  const other = await api("POST", "/api/auth/verify-otp", { body: { PhoneNumber: "9000000011", mode: "login", hospital_id: id.a, otp: "135790" } });
  assert.notEqual(other.status, 200);
});

test("a WhatsApp login code matches the Authentication template: code and hospital name in the text, code on the copy button", async () => {
  await api("POST", "/api/patients", { token: t.a, body: { hospital_id: id.a, FirstName: "Wati", LastName: "Test", Gender: "Female", DateOfBirth: "1990-01-01", PhoneNumber: "9000000033" } });
  const r = await ask("a", "9000000033", { channel: "whatsapp" });
  assert.equal(r.data.channel, "whatsapp", JSON.stringify(r.data));
  const { template } = waSent.at(-1);
  const code = template.components[0].parameters[0].text;
  assert.match(code, /^\d{6}$/);
  assert.deepEqual(template, { name: "healthxp_login_otp", language: { code: "en_US" }, components: [
    { type: "body", parameters: [{ type: "text", text: code }, { type: "text", text: "Portal a" }] },
    { type: "button", sub_type: "url", index: "0", parameters: [{ type: "text", text: code }] },
  ] });
});
