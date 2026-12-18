// The lab "explain in plain words" draft: hospital staff only, no patient identity sent to the model. The AI server is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, fake, admin, staff, resultId;
const seen = [];
const db = async (sql, args) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  const r = await c.query(sql, args);
  await c.end();
  return r.rows;
};

before(async () => {
  fake = createServer((req, res) => {
    let body = "";
    req.on("data", (d) => (body += d));
    req.on("end", () => { seen.push(JSON.parse(body)); res.setHeader("Content-Type", "application/json"); res.end(JSON.stringify({ choices: [{ message: { content: "Your haemoglobin is lower than the usual range." } }] })); });
  }).listen(6196);
  await resetDb();
  server = await startServer({ extraEnv: { AI_BASE_URL: "http://localhost:6196/v1", AI_MODEL: "medgemma" } });
  admin = await adminToken();
  const h = await api("POST", "/api/hospital-info", { token: admin, body: { country_id: 1, hospital_name: "Ai Hospital", email: "ai.admin@example.test", password: "E2e-Passw0rd!", contact_number: "9000000401", admin_first_name: "A", admin_last_name: "B", address: "1 Road" } });
  const hospital = h.data.data.hospital.id;
  staff = (await api("POST", "/api/auth/login", { body: { email: "ai.admin@example.test", password: "E2e-Passw0rd!" } })).data.token;
  const p = await api("POST", "/api/patients", { token: admin, body: { hospital_id: hospital, FirstName: "Zorbert", LastName: "Quimby", PhoneNumber: "9000000402" } });
  const patient = p.data.patient_id ?? p.data.data?.patient_id ?? p.data.patient?.patient_id;
  const test_id = (await db("insert into master_lab_tests (hospital_id, test_name) values ($1, 'Complete Blood Count') returning test_id", [hospital]))[0].test_id;
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  await c.query("set session_replication_role = replica"); // skip the order/visit rows this test does not need
  resultId = (await c.query(
    `insert into lab_test_result_entry (hospital_id, test_order_id, test_id, patient_id, umr_no, result_data, ranges_data)
     values ($1, 1, $2, $3, 'UMR-SECRET-77', $4, $5) returning result_id`,
    [hospital, test_id, patient, { Hemoglobin: { value: 9.1, unit: "g/dL" } }, { Hemoglobin: "13-17" }],
  )).rows[0].result_id;
  await c.end();
}, { timeout: 600000 });
after(() => { server?.stop(); fake?.close(); });

test("staff get a labelled draft, and the model sees the values but not who the patient is", async () => {
  const r = await api("POST", `/api/ai/lab-explain/${resultId}`, { token: staff });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.text, "Your haemoglobin is lower than the usual range.");
  assert.match(r.data.label, /AI draft/);
  const sent = JSON.stringify(seen.at(-1));
  assert.match(sent, /Hemoglobin/);
  assert.match(sent, /9\.1/);
  assert.doesNotMatch(sent, /Zorbert|Quimby|UMR-SECRET|9000000402/);
});

test("a result that is not in your hospital is not found", async () => {
  assert.equal((await api("POST", "/api/ai/lab-explain/999999", { token: staff })).status, 404);
});

test("no login, no draft", async () => {
  assert.equal((await api("POST", `/api/ai/lab-explain/${resultId}`)).status, 401);
});
