// Staff roles are enforced by the server, not only by the menus.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { blocked, groupsOf, hideClinicalFields } from "../../utils/clinicalAccess.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("ROLE-01 role words and the rules", () => {
  assert.deepEqual(groupsOf("Staff Nurse"), ["clinical"]);
  assert.deepEqual(groupsOf("receptionist,Doctor"), ["clinical"]);
  assert.deepEqual(groupsOf("Lab Technician"), ["lab"]);
  for (const r of ["receptionist", "cleaner", "accountant", "kitchen", "store", "manager", "ward boy", ""]) assert.deepEqual(groupsOf(r), [], r);
  const can = (role, path) => !blocked({ role }, path);
  assert.ok(can("admin", "/casesheets") && can("doctor", "/casesheets") && can("lab technician", "/investigations") && can("pharmacist", "/prescriptions/1"));
  assert.ok(!can("pharmacist", "/casesheets") && !can("lab technician", "/prescriptions") && !can("receptionist", "/investigations/1"));
  assert.ok(can("receptionist", "/appointments") && can("receptionist", "/ipd/bed-chart") && can("accountant", "/surgery/reconciliation"));
  assert.ok(can("pharmacist", "/pharmacy/prescriptions") && !can("cashier", "/prescription-fulfillments"));
  assert.ok(!can("receptionist", "/ipd/doctor-rounds") && !can("receptionist", "/opd-visits/medical-details/1"));
  let sent; const res = { json: (b) => (sent = b) };
  hideClinicalFields({ role: "receptionist" }, "/opd-visits/today", res);
  res.json({ data: [{ token: 4, diagnosis: "x", cheif_complaint: "y", doctor_notes: "z", daiagnosis: "a", pre_daignosis: "b", past_medical_history: "c", allergies: "keep", at: new Date(0) }] });
  assert.deepEqual(sent, { data: [{ token: 4, allergies: "keep", at: "1970-01-01T00:00:00.000Z" }] });
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Roles", email: "r@example.test", password: "E2e-Passw0rd!", admin_first_name: "A", admin_last_name: "B" } });
const h = made.data.data.hospital.id;
const as = (role) => jwt.sign({ id: 9, hospital_id: h, role }, env.JWT_SECRET, { expiresIn: "1h" });

test("ROLE-02 the real server: front desk is kept out, clinicians are not", async () => {
  const front = as("receptionist"), nurse = as("nurse"), pharm = as("pharmacist");
  for (const p of ["casesheets", "prescriptions", "investigations", "emr-documents", "lab-reports/all", "safety-logs?kind=mlc"]) {
    const r = await api("GET", `/api/${p}`, { token: front });
    if (p.startsWith("safety-logs")) assert.deepEqual(r.data.data, [], p);
    else assert.equal(r.status, 403, p);
    assert.notEqual((await api("GET", `/api/${p}`, { token: nurse })).status, 403, p);
  }
  for (const p of ["patients", "appointments", "opd-visits", "admissions", "safety-logs/kinds"]) assert.notEqual((await api("GET", `/api/${p}`, { token: front })).status, 403, p);
  const kinds = async (t) => (await api("GET", "/api/safety-logs/kinds", { token: t })).data.kinds.map((k) => k.key);
  assert.ok(!(await kinds(front)).includes("death")); assert.ok((await kinds(front)).includes("incident"));
  assert.ok((await kinds(pharm)).includes("controlled_drug")); assert.ok(!(await kinds(pharm)).includes("mlc"));
  assert.equal((await api("POST", "/api/safety-logs", { token: front, body: { kind: "mlc", details: {} } })).status, 403);
});
