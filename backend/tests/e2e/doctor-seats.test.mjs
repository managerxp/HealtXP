// Per-doctor plans: the price, the request-then-activate step, and the seat limit when adding a doctor.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(q, v)).rows; } finally { await c.end(); } };

const boss = await adminToken();
const made = await api("POST", "/api/hospital-info", { token: boss, body: { country_id: 1, hospital_name: "Seat Clinic", facility_type: "clinic", email: "seat@example.test", password: "E2e-Passw0rd!", admin_first_name: "Se", admin_last_name: "At" } });
const h = made.data.data.hospital.id;
const staff = (await api("POST", "/api/auth/login", { body: { email: "seat@example.test", password: "E2e-Passw0rd!" } })).data.token;
const plans = (await api("GET", "/api/plans/active", { token: staff })).data.data;
const plan = (code) => plans.find((p) => p.plan_code === code).plan_id;
const doctor = (n, role = "Doctor") => api("POST", "/api/employees", { token: staff, body: { hospital_id: h, firstName: `Doc${n}`, lastName: "Roy", role, phoneNumber: `987650400${n}`, emailId: `doc${n}@example.test` } });
const subscribe = (token, code, seats) => api("POST", "/api/plans/subscribe", { token, body: { hospital_id: h, plan_id: plan(code), seats } });

test("SEAT-01 a clinic asks, the super admin activates, and the price is per doctor", async () => {
  assert.equal((await subscribe(staff, "HOSP_STARTER_M", 6)).status, 400, "a hospital plan is not for a clinic");
  const asked = await subscribe(staff, "CLINIC_Y", 2);
  assert.equal(asked.status, 202, JSON.stringify(asked.data));
  assert.equal(asked.data.data.amount, 35988, "two doctors are inside the clinic plan");
  let seats = (await api("GET", "/api/plans/seats", { token: staff })).data.data;
  assert.equal(seats.active, null);
  assert.equal(seats.requested.doctor_seats, 5);
  assert.equal((await subscribe(boss, "CLINIC_Y", 2)).status, 201);
  seats = (await api("GET", "/api/plans/seats", { token: staff })).data.data;
  assert.equal(seats.active.doctor_seats, 5);
  assert.equal(seats.requested, null);
});

test("SEAT-02 the sixth doctor needs another seat; a nurse does not", async () => {
  assert.equal((await doctor(1)).status, 201);
  assert.equal((await doctor(2, "Visiting Doctor")).status, 201);
  assert.equal((await doctor(5)).status, 201);
  assert.equal((await doctor(6)).status, 201);
  assert.equal((await doctor(7)).status, 201);
  const third = await doctor(3, "Consultant Doctor");
  assert.equal(third.status, 409, JSON.stringify(third.data));
  assert.equal(third.data.seat_limit, true);
  const nurse = await doctor(4, "Nurse");
  assert.equal(nurse.status, 201, JSON.stringify(nurse.data));
  const id = nurse.data.data?.employee_id ?? (await sql("SELECT MAX(employee_id) AS id FROM employees WHERE hospital_id = $1", [h]))[0].id;
  const promote = await api("PUT", `/api/employees/${id}`, { token: staff, body: { first_name: "Doc4", last_name: "Roy", role: "Doctor" } });
  assert.equal(promote.status, 409, JSON.stringify(promote.data));
});

test("SEAT-03 an added seat costs only the days left and keeps the end date", async () => {
  await sql("UPDATE hospital_subscriptions SET ends_at = CURRENT_TIMESTAMP + INTERVAL '73 days' WHERE hospital_id = $1 AND status = 'active'", [h]);
  const before = (await sql("SELECT ends_at FROM hospital_subscriptions WHERE hospital_id = $1 AND status = 'active'", [h]))[0].ends_at;
  const added = await subscribe(boss, "CLINIC_Y", 6);
  assert.equal(added.status, 201, JSON.stringify(added.data));
  const sub = added.data.data.subscription;
  assert.ok(Math.abs(Number(sub.amount_paid) - 7191 / 5) < 5, sub.amount_paid);
  const now = (await sql("SELECT ends_at, doctor_seats FROM hospital_subscriptions WHERE subscription_id = $1", [sub.subscription_id]))[0];
  assert.equal(now.ends_at.getTime(), before.getTime());
  assert.equal(now.doctor_seats, 6);
  assert.equal((await doctor(3, "Consultant Doctor")).status, 201);
  assert.equal((await subscribe(boss, "CLINIC_Y", 1)).status, 400, "fewer than the doctors there are");
  const list = (await api("GET", "/api/plans/subscriptions", { token: boss })).data.data.find((s) => s.status === "active");
  assert.deepEqual([list.active_doctors, list.doctor_seats], [6, 6]);
});

test("SEAT-04 the team plan charges what the pricing page shows, from one doctor", async () => {
  const solo = await api("POST", "/api/hospital-info", { token: boss, body: { country_id: 1, hospital_name: "Solo Clinic", facility_type: "clinic", email: "solo@example.test", password: "E2e-Passw0rd!", admin_first_name: "So", admin_last_name: "Lo" } });
  const one = await api("POST", "/api/plans/subscribe", { token: boss, body: { hospital_id: solo.data.data.hospital.id, plan_id: plan("TEAM_Y"), seats: 1 } });
  assert.equal(one.status, 201, JSON.stringify(one.data));
  assert.equal(Number(one.data.data.subscription.amount_paid), 999 * 12);
  const seven = await subscribe(boss, "TEAM_Y", 7);
  assert.equal(seven.status, 201, JSON.stringify(seven.data));
  assert.equal(Number(seven.data.data.subscription.amount_paid), (999 + 4 * 500 + 2 * 300) * 12);
  await sql("UPDATE hospital_subscriptions SET ends_at = CURRENT_TIMESTAMP + INTERVAL '73 days' WHERE hospital_id = $1 AND status = 'active'", [h]);
  const eighth = await subscribe(boss, "TEAM_Y", 8);
  assert.ok(Math.abs(Number(eighth.data.data.subscription.amount_paid) - (300 * 12) / 5) < 5, JSON.stringify(eighth.data));
});
