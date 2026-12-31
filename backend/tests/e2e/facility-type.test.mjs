// Sign-up asks how many doctors and whether patients stay overnight; that decides which menu login gives. An older form may still send the type.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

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

const sql = async (q, v) => { const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(q, v)).rows; } finally { await c.end(); } };
const menu = async (login) => (await api("GET", "/api/auth/verify", { token: login.token })).data.user.facility_type;
const teamPlan = async () => (await api("GET", "/api/plans/active", { token: root })).data.data.find((p) => p.plan_code === "TEAM_Y").plan_id;
const buy = async (login, seats) => { const r = await api("POST", "/api/plans/subscribe", { token: root, body: { hospital_id: login.user.hospital_id, plan_id: await teamPlan(), seats } }); assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200)); };
const tabs = async (login, role) => (await sql("SELECT tab_code FROM role_tab_access WHERE hospital_id = $1 AND role_name = $2 AND is_active", [login.user.hospital_id, role])).map((r) => r.tab_code);

test("the number of doctors and overnight stays decide the menu", async () => {
  for (const [doctors, overnight_stays, want] of [[1, "false", "clinic"], [5, "false", "clinic"], [6, "false", "hospital"], [3, "true", "hospital"]])
    assert.equal((await signUp(`size${doctors}${overnight_stays}`, { doctors, overnight_stays })).user.facility_type, want, `${doctors} doctors, overnight ${overnight_stays}`);
  assert.equal((await signUp("typeignored", { doctors: 2, overnight_stays: "false", facility_type: "hospital" })).user.facility_type, "clinic", "the answers win over a sent type");
  for (const doctors of ["", 0, 2.5, "many", 501]) assert.equal((await api("POST", "/api/hospital-info", { body: { country_id: 1, hospital_name: "Bad", email: "bad@example.test", password, admin_first_name: "b", admin_last_name: "b", doctors, overnight_stays: "false" } })).status, 400, String(doctors));
});

test("the menu follows the plan without signing in again, and ward pages open for doctors and nurses", async () => {
  await sql("INSERT INTO tab_master (hospital_id, tab_name, tab_code) SELECT (SELECT MIN(hospital_id) FROM hospital_info), 'Page ' || c, c FROM unnest(ARRAY['1','8','9','9.1','9.5']) c ON CONFLICT DO NOTHING"); // the test database starts with no pages
  const s = await signUp("growing", { doctors: 3, overnight_stays: "false", master_template: "general-clinic" });
  await buy(s, 4); assert.equal(await menu(s), "clinic");
  assert.ok(!(await tabs(s, "doctor")).includes("9"));
  await buy(s, 6); assert.equal(await menu(s), "hospital");
  for (const role of ["doctor", "nurse"]) assert.ok((await tabs(s, role)).includes("9"), role);
  await sql("UPDATE hospital_subscriptions SET ends_at = CURRENT_TIMESTAMP + INTERVAL '3 days' WHERE hospital_id = $1 AND status = 'active'", [s.user.hospital_id]);
  const bed = (await sql("INSERT INTO admissions (hospital_id, patient_id, status) VALUES ($1, 1, 'ADMITTED') RETURNING admission_id", [s.user.hospital_id]))[0].admission_id;
  await buy(s, 5); assert.equal(await menu(s), "hospital", "a patient is still in a bed");
  await sql("UPDATE admissions SET status = 'DISCHARGED', discharge_time = CURRENT_TIMESTAMP WHERE admission_id = $1", [bed]);
  await sql("UPDATE hospital_subscriptions SET ends_at = CURRENT_TIMESTAMP + INTERVAL '3 days' WHERE hospital_id = $1 AND status = 'active'", [s.user.hospital_id]);
  await buy(s, 5); assert.equal(await menu(s), "clinic", "renewed for fewer doctors");
});

test("overnight patients keep the full menu on a small plan; so do accounts from before the question", async () => {
  const home = await signUp("nursinghome", { doctors: 3, overnight_stays: "true" }), old = await signUp("oldhospital"), oldClinic = await signUp("oldclinic", { facility_type: "clinic" });
  await buy(home, 3); assert.equal(await menu(home), "hospital");
  await buy(old, 2); assert.equal(await menu(old), "hospital");
  await buy(oldClinic, 2); assert.equal(await menu(oldClinic), "clinic");
});

test("on the free trial the sixth doctor opens the full menu", async () => {
  const s = await signUp("trialgrows", { doctors: 2, overnight_stays: "false" });
  const add = async (n) => { const r = await api("POST", "/api/employees", { token: s.token, body: { hospital_id: s.user.hospital_id, firstName: `Doc${n}`, lastName: "Sen", role: "Doctor", phoneNumber: `987650410${n}`, emailId: `trial${n}@example.test` } }); assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200)); };
  const trial = (await api("GET", "/api/plans/active", { token: root })).data.data.find((p) => p.is_free_trial).plan_id;
  assert.equal((await api("POST", "/api/plans/subscribe", { token: s.token, body: { hospital_id: s.user.hospital_id, plan_id: trial } })).status, 201);
  assert.equal(await menu(s), "clinic");
  for (let n = 1; n <= 5; n++) await add(n);
  assert.equal(await menu(s), "clinic", "five fit");
  await add(6); assert.equal(await menu(s), "hospital");
});

test("a bigger dental practice gets both the general and the dental lists", async () => {
  const s = await signUp("bigdental", { doctors: 9, overnight_stays: "false", master_template: "dental-clinic" });
  const names = (await sql("SELECT department FROM departments WHERE hospital_id = $1", [s.user.hospital_id])).map((r) => r.department);
  assert.ok(names.includes("Orthodontics") && names.includes("Laboratory"), names.join(", "));
  assert.equal(s.user.speciality, "dental-clinic");
});

test("only the super admin changes the answers, and the menu follows", async () => {
  const s = await signUp("edited", { doctors: 2, overnight_stays: "false" }), url = `/api/hospital-info/${s.user.hospital_id}`, body = { hospital_name: "edited", doctors: 2, overnight_stays: "true" };
  await api("PUT", url, { token: s.token, body }); assert.equal(await menu(s), "clinic");
  assert.equal((await api("PUT", url, { token: root, body })).status, 200); assert.equal(await menu(s), "hospital");
});
