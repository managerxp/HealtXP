// Go-live kit through the real server: the readiness checklist and the patient CSV import.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import jwt from "jsonwebtoken";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Live Clinic", email: "gl@example.test", password: "E2e-Passw0rd!", admin_first_name: "Asha", admin_last_name: "Rao" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const token = (await api("POST", "/api/auth/login", { body: { email: "gl@example.test", password: "E2e-Passw0rd!" } })).data.token;
const imp = async (csv, dry) => { const f = new FormData(); f.append("file", new Blob([csv], { type: "text/csv" }), "p.csv"); const r = await fetch(`${BASE}/api/go-live/import-patients${dry ? "?dryRun=1" : ""}`, { method: "POST", headers: { authorization: `Bearer ${token}` }, body: f }); return { status: r.status, data: await r.json() }; };
const H = "first_name,last_name,gender,date_of_birth,age,phone,email,address,city,blood_group,allergies,old_id\n";

test("the checklist needs a login and reports what is missing", async () => {
  assert.equal((await api("GET", "/api/go-live/checklist")).status, 401);
  const r = (await api("GET", "/api/go-live/checklist", { token })).data;
  assert.equal(r.ready, false); assert.ok(r.requiredTotal >= 5);
  const by = Object.fromEntries(r.items.map((i) => [i.key, i]));
  assert.equal(by.services.done, false); assert.equal(by.patients.done, false); assert.match(by.services.note, /None yet/);
  assert.ok(by.departments.link.startsWith("/"));
});
test("the template downloads and the import is admin-only", async () => {
  const t = await fetch(`${BASE}/api/go-live/patients-template.csv`, { headers: { authorization: `Bearer ${token}` } });
  assert.match(await t.text(), /^first_name,last_name,gender/);
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST" })).status, 401);
});
test("preview finds problems line by line and saves nothing; the real import saves the good rows", async () => {
  const csv = H + [
    "Asha,Rao,female,1990-05-17,,9876543210,a@x.com,12 MG Road,Pune,B+,Penicillin,OLD-1",
    "Ravi,Kumar,M,,42,91234 56780,,,Chennai,,,OLD-2",
    ",Nobody,male,,30,9000000000,,,,,,OLD-3",
    "Bad,Date,male,31/02/2020,,9000000001,,,,,,OLD-4",
    "Bad,Phone,male,,30,123,,,,,,OLD-5",
    "Bad,Gender,robot,,30,9000000002,,,,,,OLD-6",
    "Old,Dup,male,,30,9000000003,,,,,,OLD-1",
    "Kid,Sharma,female,15/08/2015,,9000000004,,,,,,OLD-7",
  ].join("\n");
  const p = await imp(csv, true); assert.equal(p.status, 200, JSON.stringify(p.data));
  assert.deepEqual([p.data.total, p.data.ready, p.data.problems, p.data.skipped], [8, 3, 5, 1]);
  assert.deepEqual(p.data.firstProblems.map((x) => x.line), [4, 5, 6, 7, 8]);
  assert.match(p.data.firstProblems[0].message, /first_name/);
  assert.equal((await api("GET", "/api/go-live/checklist", { token })).data.items.find((i) => i.key === "patients").done, false, "preview saved nothing");
  const r = await imp(csv); assert.equal(r.data.imported, 3, JSON.stringify(r.data)); assert.equal(r.data.failedCount, 0);
  const list = (await api("GET", "/api/patients?hospital_id=1", { token })).data;
  const arr = Array.isArray(list) ? list : list.data || list.patients || [];
  const asha = arr.find((x) => x.first_name === "Asha"); assert.ok(asha, "patient exists"); assert.match(asha.umr_no, /^\d{8}$/); assert.equal(asha.gender, "female"); assert.equal(asha.blood_group, "B+");
  assert.equal(new Set(arr.map((x) => x.umr_no)).size, arr.length, "every patient got its own number");
  // running the same file again adds nobody
  const again = await imp(csv); assert.equal(again.data.imported, 0); assert.equal(again.data.skipped, 4, "the 3 saved ones plus the repeated old_id");
  assert.equal((await api("GET", "/api/go-live/checklist", { token })).data.items.find((i) => i.key === "patients").done, true);
});
test("family members who share one phone number are all imported", async () => {
  const r = await imp(H + "Latha,Nair,female,,40,9555500001,,,,,,\nArun,Nair,male,,12,9555500001,,,,,,\n");
  assert.equal(r.data.imported, 2, JSON.stringify(r.data)); assert.equal(r.data.failedCount, 0);
});
test("a file with the wrong columns is refused", async () => {
  assert.match((await imp("name,mobile\nA,1\n")).data.message, /column names/);
});

test("consultation fees are set per doctor in go-live, reach the price list, and only the admin changes them", async () => {
  const join = await api("GET", "/api/go-live/fees", { token });
  assert.equal(join.status, 200);
  const before = (await api("GET", "/api/go-live/checklist", { token })).data.items.find((i) => i.key === "fees");
  assert.equal(before.done, false);
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  const { rows: [emp] } = await c.query("UPDATE employees SET role='Doctor', specialization='Dentistry' WHERE employee_id=(SELECT MIN(employee_id) FROM employees WHERE first_name='Asha') RETURNING employee_id, hospital_id");
  const put = (body, t = token) => api("PUT", "/api/go-live/fees", { token: t, body });
  assert.equal((await put({ doctors: [{ id: emp.employee_id, fee: -5 }] })).status, 400);
  assert.equal((await put({ doctors: [{ id: 999999, fee: 100 }] })).status, 400);
  assert.equal((await put({ doctors: [] }, jwt.sign({ id: 9, hospital_id: emp.hospital_id, role: "nurse" }, env.JWT_SECRET))).status, 403);
  for (const fee of [500, 650]) {
    const r = await put({ firstVisitFee: 100, doctors: [{ id: emp.employee_id, fee }] });
    assert.equal(r.status, 200, JSON.stringify(r.data)); assert.equal(r.data.doctors[0].fee, fee);
  }
  const price = await c.query("SELECT price::float FROM service_item_mapping WHERE hospital_id=$1 AND service_type='Consultation'", [emp.hospital_id]);
  assert.deepEqual(price.rows.map((r) => r.price), [650], "one billing price, kept in step");
  assert.equal((await api("GET", "/api/go-live/fees", { token })).data.firstVisitFee, 100);
  await c.end();
  assert.equal((await api("GET", "/api/go-live/checklist", { token })).data.items.find((i) => i.key === "fees").done, true);
});
