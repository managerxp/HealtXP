// Two-step login through the real server: set up, login needs the code, recovery codes work once, disable and admin reset.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import { resetDb, startServer, api, adminToken } from "./harness.mjs";
import { codeAt } from "../../utils/totp.js";

await resetDb();
const server = await startServer();
after(() => server.stop());
const PW = "E2e-Passw0rd!", mail = "ts@example.test";
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Two Step Clinic", email: mail, password: PW, admin_first_name: "Asha", admin_last_name: "Rao" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const first = await api("POST", "/api/auth/login", { body: { email: mail, password: PW } });
assert.equal(first.status, 200, JSON.stringify(first.data));
const token = first.data.token, me = first.data.user?.id;
const ts = (m, p, body) => api(m, "/api/two-step" + p, { token, body });
const login = (code) => api("POST", "/api/auth/login", { body: { email: mail, password: PW, ...(code && { code }) } });
let secret, recovery;

test("off by default; setup gives a key but login is not affected until it is confirmed", async () => {
  assert.equal((await api("GET", "/api/two-step/status")).status, 401);
  assert.equal((await ts("GET", "/status")).data.enabled, false);
  const s = await ts("POST", "/setup"); assert.match(s.data.secret, /^[A-Z2-7]{32}$/); assert.match(s.data.uri, /^otpauth:\/\/totp\//); secret = s.data.secret;
  assert.equal((await login()).status, 200);
  assert.equal((await ts("POST", "/enable", { code: "000000" })).status, 400, "wrong code does not turn it on");
});
test("once on, the password alone is not enough", async () => {
  const e = await ts("POST", "/enable", { code: codeAt(secret) }); assert.equal(e.status, 200); recovery = e.data.recoveryCodes; assert.equal(recovery.length, 8);
  let r = await login(); assert.equal(r.status, 401); assert.equal(r.data.needs_code, true); assert.ok(!r.data.token);
  assert.equal((await login("123456")).status, 401);
  assert.equal((await login(codeAt(secret))).status, 200);
  assert.equal((await api("POST", "/api/auth/login", { body: { email: mail, password: "wrong", code: codeAt(secret) } })).status, 401);
});
test("a recovery code works once", async () => {
  assert.equal((await login(recovery[0])).status, 200);
  assert.equal((await login(recovery[0])).status, 401);
  assert.equal((await ts("GET", "/status")).data.recoveryLeft, 7);
});
test("turning it off needs the password and a current code; an admin can reset it", async () => {
  assert.equal((await ts("POST", "/disable", { password: "wrong", code: codeAt(secret) })).status, 400);
  assert.equal((await ts("POST", "/disable", { password: PW, code: codeAt(secret) })).status, 200);
  assert.equal((await login()).status, 200);
  // set up again, then reset as admin
  const s = await ts("POST", "/setup"); await ts("POST", "/enable", { code: codeAt(s.data.secret) });
  assert.equal((await login()).status, 401);
  assert.equal((await ts("POST", `/reset/${me}`)).status, 200);
  assert.equal((await login()).status, 200);
});
