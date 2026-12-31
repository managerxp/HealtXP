// Who may reach what. Two hospitals, an admin, a nurse and two unrelated patients.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, superAdmin;
const t = {}, id = {};
const call = (who, method, url, body) => api(method, url, { token: t[who], body });
const status = async (expected, ...args) => {
  const r = await call(...args);
  assert.equal(r.status, expected, JSON.stringify(r.data).slice(0, 200));
  return r.data;
};
const allowed = async (...args) => {
  const r = await call(...args);
  assert.ok(![401, 403, 500].includes(r.status), `${r.status} ${JSON.stringify(r.data).slice(0, 200)}`);
};

before(async () => {
  await resetDb();
  server = await startServer();
  superAdmin = t.super = await adminToken();
  for (const h of ["a", "b"]) {
    const email = `${h}.admin@example.test`;
    const d = await status(201, "super", "POST", "/api/hospital-info", { country_id: 1, hospital_name: `Hospital ${h}`, email, password: "E2e-Passw0rd!", admin_first_name: h, admin_last_name: "Admin" });
    id[h] = d.data.hospital.id;
    t[`admin_${h}`] = (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token;
    const p = await status(201, "super", "POST", "/api/patients", { hospital_id: id[h], FirstName: h, LastName: "Patient", PhoneNumber: `90000001${h === "a" ? "11" : "22"}` });
    id[`patient_${h}`] = p.patient_id ?? p.data?.patient_id ?? p.patient?.patient_id;
    assert.ok(id[`patient_${h}`], JSON.stringify(p).slice(0, 200));
  }
  const sign = (claims) => jwt.sign(claims, env.JWT_SECRET, { expiresIn: "1h" });
  t.nurse = sign({ id: 999, hospital_id: id.a, role: "nurse" });
  t.patient = sign({ id: id.patient_a, hospital_id: id.a, role: "patient" });
  t.noRole = sign({ id: id.patient_a });
}, { timeout: 600000 });
after(() => server?.stop());

test("AZ-01 admin reads own hospital", () => allowed("admin_a", "GET", `/api/patients/${id.patient_a}`));
test("AZ-02 admin cannot read another hospital's patient", () => status(403, "admin_a", "GET", `/api/patients/${id.patient_b}`));
test("AZ-03 admin cannot name another hospital in the query", () => status(403, "admin_a", "GET", `/api/departments?hospital_id=${id.b}`));
test("AZ-04 admin cannot write into another hospital", () => status(403, "admin_a", "POST", "/api/departments", { department: "x", hospital_id: id.b }));
test("AZ-05 multipart upload cannot name another hospital", async () => {
  const form = new FormData();
  for (const [k, v] of Object.entries({ hospital_id: id.b, FirstName: "x", LastName: "y" })) form.set(k, v);
  const r = await fetch("http://localhost:6199/api/patients", { method: "POST", headers: { authorization: `Bearer ${t.admin_a}` }, body: form });
  assert.equal(r.status, 403);
});
test("AZ-06 patient list is limited to own hospital", async () => {
  const d = await status(200, "admin_a", "GET", "/api/patients");
  assert.deepEqual([...new Set(d.patients.map((p) => p.hospital_id))], [id.a]);
});
test("AZ-07 hospital admin cannot list or delete hospitals", async () => {
  await status(403, "admin_a", "GET", "/api/hospital-info");
  await status(403, "admin_a", "DELETE", `/api/hospital-info/${id.a}`);
  await status(403, "admin_a", "POST", "/api/plans", {});
});
test("AZ-08 hospital admin can manage own departments", () => status(201, "admin_a", "POST", "/api/departments", { department: "Own", hospital_id: id.a }));
test("AZ-09 nurse can read but not administer", async () => {
  await allowed("nurse", "GET", `/api/departments?hospital_id=${id.a}`);
  await status(403, "nurse", "POST", "/api/departments", { department: "n", hospital_id: id.a });
  await status(403, "nurse", "POST", "/api/employees", {});
  await status(403, "nurse", "DELETE", `/api/patients/${id.patient_a}`);
  await status(403, "nurse", "POST", "/api/dashboard-access", { hospital_id: id.a, role: "nurse", dashboard_name: "financial_billing" });
  await status(403, "nurse", "DELETE", "/api/dashboard-access/1");
});
test("AZ-10 patient sees only own record", async () => {
  await allowed("patient", "GET", `/api/patients/${id.patient_a}`);
  await status(403, "patient", "GET", `/api/patients/${id.patient_b}`);
  await status(403, "patient", "GET", "/api/patients");
  await status(403, "patient", "GET", "/api/employees");
  await status(403, "patient", "DELETE", `/api/patients/${id.patient_a}`);
});
test("AZ-11 token without a role is treated as a patient", () => status(403, "noRole", "GET", "/api/patients"));
test("AZ-12 profile switch needs a login", async () => {
  for (const url of ["/api/auth/select-profile", "/api/auth/switch-profile"])
    assert.equal((await api("POST", url, { body: { patient_id: id.patient_a } })).status, 401);
});
test("AZ-13 patient cannot switch to a stranger", async () => {
  for (const url of ["/api/auth/select-profile", "/api/patients/switch-profile"])
    await status(403, "patient", "POST", url, { patient_id: id.patient_b });
  await allowed("patient", "POST", "/api/auth/select-profile", { patient_id: id.patient_a });
});
test("AZ-14 super admin reaches every hospital", async () => {
  await allowed("super", "GET", `/api/patients/${id.patient_b}`);
  await allowed("super", "GET", "/api/hospital-info");
});
