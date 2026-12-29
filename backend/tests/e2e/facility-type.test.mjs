// Sign-up asks "clinic or hospital"; login tells the app which menu to show.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { resetDb, startServer, api, adminToken } from "./harness.mjs";

let server, root;
const password = "E2e-Passw0rd!";
const signUp = async (name, extra = {}) => {
  const email = `${name}@example.test`;
  const r = await api("POST", "/api/hospital-info", { token: root, body: { country_id: 1, hospital_name: name, email, password, admin_first_name: name, admin_last_name: "Owner", ...extra } });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  return (await api("POST", "/api/auth/login", { body: { email, password } })).data;
};

before(async () => { await resetDb(); server = await startServer(); root = await adminToken(); }, { timeout: 600000 });
after(() => server?.stop());

test("a clinic signs up as a clinic and logs in as one", async () => {
  const login = await signUp("sunriseclinic", { facility_type: "clinic" });
  assert.equal(login.user.facility_type, "clinic");
  assert.equal((await api("GET", "/api/auth/verify", { token: login.token })).data.user?.facility_type, "clinic");
});

test("no choice, or a strange one, means hospital", async () => {
  assert.equal((await signUp("plainhospital")).user.facility_type, "hospital");
  assert.equal((await signUp("oddchoice", { facility_type: "spa" })).user.facility_type, "hospital");
});

test("ambulance and canteen are for hospitals, not clinics", async () => {
  const clinic = await signUp("shortmenuclinic", { facility_type: "clinic" }), hospital = await signUp("fullmenuhospital");
  assert.equal((await api("GET", "/api/ambulance/vehicles", { token: clinic.token })).status, 403);
  assert.equal((await api("GET", "/api/canteen/items", { token: clinic.token })).status, 403);
  assert.ok((await api("GET", "/api/plans/my-features", { token: clinic.token })).data.hiddenPages.includes("/ambulance"));
  assert.equal((await api("GET", "/api/canteen/items", { token: hospital.token })).status, 200);
});
