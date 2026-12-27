// The super admin sees how many WhatsApp messages each clinic used; clinics cannot see it. WhatsApp is faked.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, wa, root, clinic, other;
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const password = "E2e-Passw0rd!";
const signUp = async (name) => {
  const email = `${name}@example.test`;
  const r = await api("POST", "/api/hospital-info", { token: root, body: { country_id: 1, hospital_name: name, email, password, admin_first_name: name, admin_last_name: "Owner", facility_type: "clinic" } });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  const login = (await api("POST", "/api/auth/login", { body: { email, password } })).data;
  return { token: login.token, id: login.user.hospital_id };
};
// sends one template in a separate process (the database module would keep this run open); gateway = the fake or a dead port
const send = (hospitalId, gateway) => promisify(execFile)(process.execPath, ["-e",
  `import("./services/whatsappService.js").then((m) => m.sendTemplateText({ to: "9876543210", template: "usage_demo", params: ["a"], hospitalId: ${hospitalId} })).then(() => process.exit(0), () => process.exit(0))`], {
  cwd: new URL("../..", import.meta.url),
  env: { ...process.env, ...env, DATABASE_URL: dbUrl, WHATSAPP_API_URL: gateway, WHATSAPP_PRODUCT_TOKEN: "t", WHATSAPP_FROM_NUMBER: "910000000000", WHATSAPP_TOKEN: "", WHATSAPP_PHONE_ID: "" },
});
const row = (data, id) => data.clinics.find((c) => c.hospital_id === id);

before(async () => {
  wa = createServer((req, res) => { req.resume(); req.on("end", () => res.end("{}")); }).listen(6194);
  await resetDb(); server = await startServer(); root = await adminToken();
  clinic = await signUp("usageclinic"); other = await signUp("quietclinic");
}, { timeout: 600000 });
after(() => { wa?.close(); return server?.stop(); });

test("each clinic's sent and failed messages are counted for the super admin", async () => {
  await send(clinic.id, "http://localhost:6194/send");
  await send(clinic.id, "http://localhost:6194/send");
  await send(clinic.id, "http://localhost:1/dead"); // fails: counted as not delivered
  const r = await api("GET", "/api/usage/whatsapp", { token: root });
  assert.equal(r.status, 200);
  assert.equal(row(r.data, clinic.id).templates, 2);
  assert.equal(row(r.data, clinic.id).failed, 1);
  assert.equal(row(r.data, other.id).templates, 0);
  assert.equal(r.data.types.find((t) => t.name === "usage_demo").n, 2);
  assert.ok(r.data.rate > 0);
});

test("another month starts at zero, and a clinic cannot see usage", async () => {
  const r = await api("GET", "/api/usage/whatsapp?month=2020-01", { token: root });
  assert.equal(row(r.data, clinic.id).templates, 0);
  assert.equal(row(r.data, clinic.id).all_time, 2); // all time still counts
  assert.equal((await api("GET", "/api/usage/whatsapp", { token: clinic.token })).status, 403);
});

test("a paid plan's free credits count only messages that went out from our number", async () => {
  const seats = async (who) => (await api("GET", "/api/plans/seats", { token: who.token })).data.data;
  assert.equal((await seats(clinic)).credits, null, "no paid plan, no credits");
  const plan = (await api("GET", "/api/plans/active", { token: clinic.token })).data.data.find((p) => p.plan_code === "CLINIC_Y").plan_id;
  assert.equal((await api("POST", "/api/plans/subscribe", { token: root, body: { hospital_id: clinic.id, plan_id: plan } })).status, 201);
  const before = (await seats(clinic)).credits;
  assert.deepEqual([before.free, before.used, before.left], [1000, 0, 1000], "messages from before the plan are not counted");
  await send(clinic.id, "http://localhost:6194/send");
  await send(clinic.id, "http://localhost:1/dead");
  assert.equal((await seats(clinic)).credits.left, 999, "one delivered, the failed one is free");
  const row1 = row((await api("GET", "/api/usage/whatsapp", { token: root })).data, clinic.id);
  assert.equal(row1.credits.left, 999);
});

