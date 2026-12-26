// The super admin decides what each plan includes; the server enforces it, and the website reads the same plans.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { resetDb, startServer, api, adminToken } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const root = await adminToken();
const made = await api("POST", "/api/hospital-info", { token: root, body: { country_id: 1, hospital_name: "Small Clinic", email: "pf@example.test", password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor", facility_type: "clinic" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const H = made.data.data.hospital.id;
const token = (await api("POST", "/api/auth/login", { body: { email: "pf@example.test", password: "E2e-Passw0rd!" } })).data.token;

test("PF-01 the website's prices need no login and give a clinic fewer parts than a hospital", async () => {
  const r = await api("GET", "/api/public-plans");
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const by = Object.fromEntries(r.data.plans.map((p) => [p.plan_code, p]));
  assert.deepEqual([by.CLINIC_M.price, by.HOSP_STARTER_M.price, by.HOSP_GROWTH_Y.price], [3999, 10000, 144000]);
  assert.ok(by.CLINIC_M.excluded_features.includes("ipd"));
  assert.deepEqual(by.HOSP_STARTER_M.excluded_features, []);
  assert.ok(r.data.features.some((f) => f.key === "lab"));
});

test("PF-02 a plan closes what it leaves out, limits departments, and only the super admin changes it", async () => {
  const plan = (await api("GET", "/api/plans", { token: root })).data.data.find((p) => p.plan_code === "CLINIC_M");
  assert.equal((await api("GET", `/api/admissions?hospital_id=${H}`, { token })).status === 403, false, "nothing is closed before the clinic has a plan");
  const sub = await api("POST", "/api/plans/subscribe", { token: root, body: { hospital_id: H, plan_id: plan.plan_id, doctor_count: 1, seats: 1 } });
  assert.ok(sub.status < 300, JSON.stringify(sub.data));
  const closed = await api("GET", "/api/admissions", { token });
  assert.equal(closed.status, 403, JSON.stringify(closed.data)); assert.equal(closed.data.feature_locked, true);
  assert.ok((await api("GET", "/api/plans/my-features", { token })).data.hiddenPages.includes("/ipd"));

  const edit = { plan_name: plan.plan_name, plan_code: plan.plan_code, price: plan.price, duration_days: plan.duration_days, excluded_features: ["lab", "nonsense"], max_departments: 1 };
  assert.equal((await api("PUT", `/api/plans/${plan.plan_id}`, { token, body: edit })).status, 403);
  const saved = await api("PUT", `/api/plans/${plan.plan_id}`, { token: root, body: edit });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.deepEqual([saved.data.data.excluded_features, saved.data.data.max_departments, saved.data.data.included_doctors], [["lab"], 1, 1]);
  assert.notEqual((await api("GET", "/api/admissions", { token })).status, 403, "open again");
  assert.equal((await api("GET", "/api/lab-test-master", { token })).status, 403);

  const have = (await api("GET", `/api/departments/${H}`, { token })).data;
  const add = (name) => api("POST", "/api/departments", { token, body: { hospital_id: H, department: name } });
  const results = [await add("Alpha Unit"), await add("Beta Unit")];
  assert.equal(results[1].status, 409, JSON.stringify([have, results.map((x) => x.data)])); assert.equal(results[1].data.department_limit, true);
});
