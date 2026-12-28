// One person at several clinics: "my clinics" asks the password again, and a doctor cannot be booked at two clinics at once.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server;
const id = {}, tok = {};
const email = "owner@example.test", password = "E2e-Passw0rd!";
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};

before(async () => {
  await resetDb();
  server = await startServer();
  const root = await adminToken();
  for (const h of ["a", "b"]) {
    const r = await api("POST", "/api/hospital-info", { token: root, body: { country_id: 1, hospital_name: `Clinic ${h.toUpperCase()}`, email: `${h}.admin@example.test`, password, admin_first_name: h, admin_last_name: "Owner" } });
    assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
    id[h] = r.data.data.hospital.id;
  }
  // the same owner runs both clinics: same email, same password
  await sql("UPDATE communication SET email_id = $1 WHERE email_id IN ('a.admin@example.test', 'b.admin@example.test')", [email]);
  tok.a = (await api("POST", "/api/auth/login", { body: { email, password, hospital_id: id.a } })).data.token;
  tok.b = (await api("POST", "/api/auth/login", { body: { email, password, hospital_id: id.b } })).data.token;
  assert.ok(tok.a && tok.b);
  for (const h of ["a", "b"]) {
    id["emp" + h] = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [id[h]])).rows[0].employee_id;
    const p = await api("POST", "/api/patients", { token: tok[h], body: { hospital_id: id[h], FirstName: "Pat" + h, LastName: "X", Gender: "Male", DateOfBirth: "1990-01-01", PhoneNumber: h === "a" ? "9000000501" : "9000000502", PrivacyConsent: "true" } });
    id["pat" + h] = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  }
}, { timeout: 600000 });
after(() => server?.stop());

test("my clinics lists both clinics for the right password and refuses a wrong one", async () => {
  const ok = await api("POST", "/api/clinics/mine", { token: tok.a, body: { password } });
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.deepEqual(ok.data.clinics.map((c) => [c.hospital_name, c.current]), [["Clinic A", true], ["Clinic B", false]]);
  assert.deepEqual(Object.keys(ok.data.clinics[1].today), ["appointments", "visits", "collected", "month_collected"]);
  assert.equal((await api("POST", "/api/clinics/mine", { token: tok.a, body: { password: "nope" } })).status, 401);
  assert.equal((await api("POST", "/api/clinics/mine", { body: { password } })).status, 401, "needs a login");
});

test("a staff record that only shares the email does not open the other clinic", async () => {
  // hospital b's admin gets a different password: it is no longer the same account
  const { hash } = (await sql("SELECT password AS hash FROM communication WHERE email_id = $1 LIMIT 1", [email])).rows[0];
  const other = (await sql("SELECT contact_id FROM employees WHERE hospital_id = $1", [id.b])).rows[0].contact_id;
  await sql("UPDATE communication SET password = $1 WHERE contact_id = $2", ["$2a$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvali", other]);
  const r = await api("POST", "/api/clinics/mine", { token: tok.a, body: { password } });
  assert.deepEqual(r.data.clinics.map((c) => c.hospital_name), ["Clinic A"]);
  await sql("UPDATE communication SET password = $1 WHERE contact_id = $2", [hash, other]);
});

test("an administrator adds branches under different names; each is its own clinic with the same login", async () => {
  const add = (name) => api("POST", "/api/clinics/branches", { token: tok.a, body: { branch_name: name, city: "Hyderabad" } });
  assert.equal((await add("x")).status, 400, "a name is needed");
  assert.equal((await add("clinic a")).status, 409, "same name as a clinic you already have");
  const one = await add("Clinic A - Jubilee Hills");
  assert.equal(one.status, 201, JSON.stringify(one.data));
  { const two = await add("Clinic A - Banjara Hills"); assert.equal(two.status, 201, JSON.stringify(two.data)); }
  assert.equal((await add("Clinic A - Banjara Hills")).status, 409, "two branches cannot share a name");

  const mine = (await api("POST", "/api/clinics/mine", { token: tok.a, body: { password } })).data.clinics;
  assert.deepEqual(mine.map((c) => [c.hospital_name, c.is_branch]), [["Clinic A", false], ["Clinic A - Banjara Hills", true], ["Clinic A - Jubilee Hills", true], ["Clinic B", false]]);

  // the same email and password opens the branch, which starts empty (its own patients) and is a clinic of the same kind
  const login = (await api("POST", "/api/auth/login", { body: { email, password, hospital_id: one.data.hospital_id } })).data;
  assert.ok(login.token, JSON.stringify(login));
  assert.equal(login.user.hospital_id, one.data.hospital_id);
  const patients = await api("GET", `/api/patients?hospital_id=${one.data.hospital_id}`, { token: login.token });
  assert.equal(patients.status, 200);
  assert.ok(!JSON.stringify(patients.data).includes("Pata"), "the branch must not see Clinic A's patients");
});

test("the same doctor cannot be booked at two clinics at the same time", async () => {
  // the doctors of A and B are one person: same email
  const mailOf = async (h) => (await sql("SELECT contact_id FROM employees WHERE employee_id = $1", [id["emp" + h]])).rows[0].contact_id;
  await sql("UPDATE communication SET email_id = 'dr.shared@example.test' WHERE contact_id IN ($1, $2)", [await mailOf("a"), await mailOf("b")]);
  const slot = async (h, start, end, no) => (await sql("INSERT INTO doctor_slots (employee_id, slot_date, slot_start_time, slot_end_time, slot_no, status) VALUES ($1,'2027-02-10',$2,$3,$4,'Available') RETURNING slot_id", [id["emp" + h], start, end, no])).rows[0].slot_id;
  const sa = await slot("a", "10:00", "10:30", 1), sa2 = await slot("a", "11:00", "11:30", 2), sb = await slot("b", "10:15", "10:45", 1);
  const book = (h, slotId) => api("POST", "/api/appointments", { token: tok[h], body: { emp_id: id["emp" + h], patient_id: id["pat" + h], slot_id: slotId, hospital_id: id[h], date: "2027-02-10" } });
  assert.equal((await book("b", sb)).status, 201, "first booking is fine");
  const clash = await book("a", sa);
  assert.equal(clash.status, 409, JSON.stringify(clash.data));
  assert.match(clash.data.message, /another clinic/);
  assert.ok(!JSON.stringify(clash.data).includes("Clinic B"), "never says which clinic");
  assert.equal((await sql("SELECT status FROM doctor_slots WHERE slot_id = $1", [sa])).rows[0].status, "Available", "the refused slot stays free");
  assert.equal((await book("a", sa2)).status, 201, "a time that does not overlap is fine");
});
