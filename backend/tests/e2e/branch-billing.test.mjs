// Extra branches: the price, the request-then-activate step, which branches the main plan covers, and shared doctor seats.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";
import { quoteBranches, branchPrice } from "../../utils/branches.js";

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(q, v)).rows; } finally { await c.end(); } };

const boss = await adminToken();
const PASSWORD = "E2e-Passw0rd!";
const made = await api("POST", "/api/hospital-info", { token: boss, body: { country_id: 1, hospital_name: "Main Clinic", facility_type: "clinic", email: "main@example.test", password: PASSWORD, admin_first_name: "Ma", admin_last_name: "In" } });
const main = made.data.data.hospital.id;
const signIn = async (hospital_id) => (await api("POST", "/api/auth/login", { body: { email: "main@example.test", password: PASSWORD, ...(hospital_id && { hospital_id }) } })).data.token;
const owner = await signIn();
const addBranch = async (name) => (await api("POST", "/api/clinics/branches", { token: owner, body: { branch_name: name } })).data.hospital_id;
const one = await addBranch("Branch One"), two = await addBranch("Branch Two");
const oneToken = await signIn(one), twoToken = await signIn(two);
const plan = (await api("GET", "/api/plans/active", { token: owner })).data.data.find((p) => p.plan_code === "CLINIC_Y").plan_id;
const seats = async (token) => (await api("GET", "/api/plans/seats", { token })).data.data;
const buy = (token, branches, hospital_id) => api("POST", "/api/plans/branches", { token, body: { branches, hospital_id } });
let n = 0;
const doctor = (token, hospital_id) => api("POST", "/api/employees", { token, body: { hospital_id, firstName: `Doc${++n}`, lastName: "Roy", role: "Doctor", phoneNumber: `98765041${String(n).padStart(2, "0")}`, emailId: `bd${n}@example.test` } });

test("BR-00 the price rules", () => {
  assert.deepEqual([1, 2, 3, 4].map((x) => branchPrice("clinic", x)), [9999, 18999, 26999, 36998]);
  const now = Date.now(), year = { branches: 1, ends_at: new Date(now + 182.5 * 864e5) };
  assert.equal(quoteBranches("hospital", 2, year, now).amount, (52999 - 27999) / 2);
  assert.ok(quoteBranches("hospital", 1, year, now).error);
  assert.ok(quoteBranches("clinic", 0, null).error);
});

test("BR-01 branches need a paid main plan", async () => {
  assert.equal((await buy(owner, 1)).status, 400);
  assert.equal((await api("POST", "/api/plans/subscribe", { token: boss, body: { hospital_id: main, plan_id: plan } })).status, 201);
  assert.equal((await buy(oneToken, 1)).status, 400, "a branch cannot buy branches");
});

test("BR-02 asked, then switched on: only the paid number of branches is covered", async () => {
  const asked = await buy(owner, 1);
  assert.equal(asked.status, 202, JSON.stringify(asked.data));
  assert.equal(asked.data.data.amount, 9999);
  assert.equal((await seats(oneToken)).branches.covered_by_main, false, "not before it is paid");
  assert.equal((await api("GET", "/api/plans/branches", { token: boss })).data.data[0].hospital_id, main);
  assert.equal((await api("GET", "/api/plans/branches", { token: owner })).status, 403);
  assert.equal((await buy(boss, 1, main)).status, 201);
  const first = await seats(oneToken), second = await seats(twoToken);
  assert.equal(first.branches.covered_by_main, true);
  assert.equal(first.active.doctor_seats, 5);
  assert.equal(second.branches.covered_by_main, false);
  const state = (await api("GET", `/api/plans/subscription/${one}`, { token: oneToken })).data.data;
  assert.equal(state.has_active_subscription, true);
  assert.equal(state.active_subscription.plan_code, "CLINIC_Y");
  const own = await api("POST", "/api/plans/subscribe", { token: oneToken, body: { hospital_id: one, plan_id: plan } });
  assert.equal(own.status, 400, "a covered branch does not buy its own plan");
});

test("BR-03 doctors at the main clinic and the covered branch share the seats", async () => {
  for (const [token, id] of [[owner, main], [owner, main], [owner, main], [oneToken, one], [oneToken, one]]) assert.equal((await doctor(token, id)).status, 201);
  assert.equal((await doctor(oneToken, one)).status, 409);
  assert.equal((await doctor(owner, main)).status, 409);
  assert.equal((await seats(owner)).doctors, 5);
  assert.equal((await seats(oneToken)).doctors, 5);
});

test("BR-04 sharing a plan does not share records", async () => {
  const mine = await api("GET", "/api/employees", { token: owner });
  assert.ok(mine.status === 200 && JSON.stringify(mine.data).includes('"Doc1"'), "the check below is only meaningful if the list shows doctors");
  const staffOfBranch = (await api("GET", `/api/employees?hospital_id=${main}`, { token: oneToken }));
  assert.ok(staffOfBranch.status >= 400 || !JSON.stringify(staffOfBranch.data).includes('"Doc1"'), JSON.stringify(staffOfBranch.data).slice(0, 300));
});

test("BR-05 adding a branch mid-year costs the days left; renewal keeps them", async () => {
  const c = new pg.Client({ connectionString: dbUrl }); await c.connect();
  await c.query("UPDATE branch_addons SET ends_at = CURRENT_TIMESTAMP + INTERVAL '73 days' WHERE hospital_id = $1 AND status = 'active'", [main]);
  const more = await buy(boss, 2, main);
  assert.ok(Math.abs(more.data.data.amount - (18999 - 9999) / 5) < 5, more.data.data.amount);
  assert.equal((await seats(twoToken)).branches.covered_by_main, true);
  await c.query("UPDATE branch_addons SET ends_at = CURRENT_TIMESTAMP + INTERVAL '10 days' WHERE hospital_id = $1 AND status = 'active'", [main]);
  assert.equal((await buy(boss, 2, main)).data.data.amount, 18999);
  const { rows: [r] } = await c.query("SELECT EXTRACT(EPOCH FROM ends_at - CURRENT_TIMESTAMP) / 86400 AS d FROM branch_addons WHERE hospital_id = $1 AND status = 'active'", [main]);
  assert.ok(Math.abs(r.d - 375) < 1, r.d);
  await c.query("UPDATE branch_addons SET ends_at = CURRENT_TIMESTAMP - INTERVAL '1 day' WHERE hospital_id = $1", [main]);
  await c.end();
  assert.equal((await seats(oneToken)).branches.covered_by_main, false, "cover stops when the year ends");
});
