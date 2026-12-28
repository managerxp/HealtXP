// No password hash or two-step secret in any answer, and no shared default password for new staff.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { safeJson } from "../../utils/safeJson.js";

test("SEC-01 secrets are stripped from answers, ordinary values stay", () => {
  const hash = "$2b$10$" + "a".repeat(53);
  const out = JSON.parse(JSON.stringify({ data: [{ totp_secret: "ABC", totp_recovery: ["x"], totp_enabled: true, password: hash, c_password: hash, name: "Asha", temp: "Ab3-temporary" }] }, safeJson));
  assert.deepEqual(out, { data: [{ totp_enabled: true, name: "Asha", temp: "Ab3-temporary" }] });
});
test("SEC-02 new staff never get a fixed password", () => {
  const src = fs.readFileSync(new URL("../../controllers/employeeController.js", import.meta.url), "utf8");
  assert.ok(!/plainPassword\s*=\s*["']/.test(src));
  assert.match(src, /plainPassword = crypto\.randomBytes/);
});
