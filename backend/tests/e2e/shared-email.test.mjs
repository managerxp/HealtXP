// One email used by admins of two hospitals: sign-in asks which hospital instead of guessing.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server;
const email = "shared.admin@example.test", password = "E2e-Passw0rd!", id = {};
const login = (body) => api("POST", "/api/auth/login", { body: { email, password, ...body } });

before(async () => {
  await resetDb();
  server = await startServer();
  const token = await adminToken();
  for (const h of ["a", "b"]) {
    const r = await api("POST", "/api/hospital-info", { token, body: { country_id: 1, hospital_name: `Shared ${h}`, email: h === "a" ? email : "other.admin@example.test", password, admin_first_name: h, admin_last_name: "Admin" } });
    assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
    id[h] = r.data.data.hospital.id;
  }
  // The database does not stop staff of two hospitals sharing an email, so make hospital b's admin share it.
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  await c.query("update communication set email_id = $1 where email_id = 'other.admin@example.test'", [email]);
  await c.end();
}, { timeout: 600000 });
after(() => server?.stop());

test("a shared email must choose a hospital, and only after the right password", async () => {
  const ask = await login();
  assert.equal(ask.status, 409);
  assert.deepEqual(ask.data.hospitals.map((h) => h.hospital_id).sort(), [id.a, id.b].sort());
  assert.equal((await login({ password: "wrong" })).status, 401);
});

test("choosing a hospital signs in to that hospital", async () => {
  for (const h of ["a", "b"]) {
    const ok = await login({ hospital_id: id[h] });
    assert.equal(ok.status, 200);
    assert.equal(ok.data.user.hospital_id, id[h]);
    assert.equal(ok.data.user.hospital_name, `Shared ${h}`);
  }
});

test("the sign-in page can ask for the branches first, without signing in", async () => {
  const list = await login({ check_only: true });
  assert.equal(list.status, 200);
  assert.equal(list.data.hospitals.length, 2);
  assert.equal(list.data.token, undefined);
  for (const body of [{ password: "wrong-password" }, { email: "nobody@example.test" }]) {
    assert.deepEqual((await login({ check_only: true, ...body })).data, { hospitals: [] });
  }
});

test("the branch check is blocked after repeated wrong tries, and cannot be used to reset the sign-in block", async () => {
  const guess = () => login({ check_only: true, password: "wrong-password" });
  let status;
  for (let i = 0; i < 12; i++) status = (await guess()).status;
  assert.equal(status, 429);
  assert.equal((await login({ hospital_id: id.a })).status, 200, "a real sign-in is not locked out by the check");
  for (let i = 0; i < 10; i++) await login({ password: "wrong-password" });
  await login({ check_only: true });
  assert.equal((await login({ hospital_id: id.a })).status, 429);
});
