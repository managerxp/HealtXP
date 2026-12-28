// A walk-in can be registered with age alone and no address.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";
import { validateBasicInfo, validateAddressInfo, validateContactInfo } from "../../../frontend/src/utils/validation.js";

test("RG-01 form rules: age is enough, address is not needed, under 18 still needs a guardian", () => {
  const base = { FirstName: "A", LastName: "B", Gender: "male", DateOfBirth: "", Age: "42", PhoneNumber: "9000000000", PrivacyConsent: true, EmailID: "" };
  assert.deepEqual(validateBasicInfo(base), {});
  assert.ok(validateBasicInfo({ ...base, Age: "" }).DateOfBirth);
  assert.deepEqual(validateAddressInfo({ PostalCode: "" }), {});
  assert.ok(validateAddressInfo({ PostalCode: "12" }).PostalCode);
  assert.ok(validateContactInfo({ ...base, Age: "9" }).GuardianName);
});

let server;
after(() => server?.stop());

test("RG-02 server: age alone becomes an estimated date of birth, a part address is kept", async () => {
  await resetDb();
  server = await startServer();
  const email = "walkin@example.test", password = "E2e-Passw0rd!";
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Walk In", email, password, admin_first_name: "Wa", admin_last_name: "Lk" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const hid = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  const r = await api("POST", "/api/patients", { token, body: { hospital_id: hid, FirstName: "Age", LastName: "Only", Gender: "male", Age: 42, City: "Testpur", PhoneNumber: "9000000002", PrivacyConsent: true } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try {
    const { rows: [p] } = await c.query("SELECT p.dob_estimated, EXTRACT(YEAR FROM AGE(p.date_of_birth))::int age, a.city FROM patients p JOIN address a USING (address_id) WHERE p.first_name = 'Age'");
    assert.deepEqual(p, { dob_estimated: true, age: 42, city: "Testpur" });
  } finally { await c.end(); }
});
