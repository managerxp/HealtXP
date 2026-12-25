// Staff meals: rules, register, month totals with cap and waiver, and the payroll deduction.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { validateSettings, validateMark, monthRange, summarize } from "../../utils/staffMeals.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("SM-01 rules", () => {
  assert.match(validateSettings({}).error, /at least one meal/); assert.match(validateSettings({ prices: { lunch: -1 } }).error, /between 0 and 5000/); assert.match(validateSettings({ prices: { lunch: 50 }, monthly_cap: -5 }).error, /limit/);
  assert.deepEqual(validateSettings({ prices: { lunch: "60", tea: "" }, monthly_cap: "" }).value, { prices: { lunch: 60 }, monthly_cap: null });
  const today = new Date("2026-12-25T10:00:00Z"), p = { lunch: 60 };
  assert.match(validateMark({ meal_type: "supper" }, p, today).error, /Choose the meal/); assert.match(validateMark({ meal_type: "dinner", meal_date: "2026-12-01", employee_ids: [1] }, p, today).error, /No staff price/);
  assert.match(validateMark({ meal_type: "lunch", meal_date: "2026-12-30", employee_ids: [1] }, p, today).error, /future/); assert.match(validateMark({ meal_type: "lunch", meal_date: "2026-12-01", employee_ids: [] }, p, today).error, /Tick/);
  assert.deepEqual(validateMark({ meal_type: "lunch", meal_date: "2026-12-25", employee_ids: [3, "3", 4] }, p, today).value, { ids: [3, 4], day: "2026-12-25", meal_type: "lunch", price: 60 });
  assert.deepEqual(monthRange("2026-12"), { from: "2026-12-01", to: "2027-01-01", month: 12, year: 2026 }); assert.equal(monthRange("2026-13"), null);
  const e = [{ employee_id: 1, meal_type: "lunch", unit_price: 60 }, { employee_id: 1, meal_type: "lunch", unit_price: 60 }, { employee_id: 1, meal_type: "tea", unit_price: 10, waived: true }, { employee_id: 2, meal_type: "lunch", unit_price: 60 }];
  assert.deepEqual(summarize(e).map((x) => [x.employee_id, x.meals, x.waived, x.total, x.deduction]), [[1, 3, 1, 120, 120], [2, 1, 0, 60, 60]]);
  assert.deepEqual(summarize(e, 100).map((x) => [x.deduction, x.capped]), [[100, true], [60, false]]);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Meal Clinic", email: "meal@example.test", password: pw, admin_first_name: "Ma", admin_last_name: "Nager" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const h = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email: "meal@example.test", password: pw } })).data.token;
const e1 = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [h])).rows[0].employee_id;
const e2 = (await sql("INSERT INTO employees (hospital_id, first_name, last_name, role, address_id, contact_id) SELECT hospital_id, 'Second', 'Staff', 'nurse', address_id, contact_id FROM employees WHERE employee_id = $1 RETURNING employee_id", [e1])).rows[0].employee_id;
const kitchen = jwt.sign({ id: 50, hospital_id: h, role: "kitchen", name: "Cook" }, env.JWT_SECRET, { expiresIn: "1h" });
const clerk = jwt.sign({ id: 51, hospital_id: h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
const M = "/api/staff-meals", call = (m, p, body, t = token) => api(m, `${M}${p}`, { token: t, body });

test("SM-02 server: prices, register, day view, month totals, cap, waive", async () => {
  assert.equal((await api("GET", `${M}/settings`)).status, 401); assert.equal((await call("GET", "/settings", undefined, clerk)).status, 403);
  assert.equal((await call("POST", "", { meal_type: "lunch", meal_date: "2026-11-02", employee_ids: [e1] })).status, 400, "no prices yet");
  assert.equal((await call("PUT", "/settings", { prices: { lunch: 60, breakfast: 30 } }, kitchen)).status, 403, "only admin or HR sets prices");
  assert.equal((await call("PUT", "/settings", { prices: { lunch: 60, breakfast: 30 }, monthly_cap: 200 })).status, 200);
  assert.deepEqual((await call("GET", "/settings")).data.data, { prices: { lunch: 60, breakfast: 30 }, monthly_cap: 200 });
  const mark = (body, t = kitchen) => call("POST", "", body, t);
  assert.equal((await mark({ meal_type: "lunch", meal_date: "2999-01-01", employee_ids: [e1] })).status, 400, "future");
  assert.equal((await mark({ meal_type: "lunch", meal_date: "2026-11-02", employee_ids: [e1, 999999] })).status, 404, "unknown staff");
  for (const d of ["02", "03", "04"]) assert.equal((await mark({ meal_type: "lunch", meal_date: `2026-11-${d}`, employee_ids: [e1] })).status, 201);
  assert.equal((await mark({ meal_type: "breakfast", meal_date: "2026-11-02", employee_ids: [e1] })).status, 201);
  const dup = await mark({ meal_type: "lunch", meal_date: "2026-11-02", employee_ids: [e1, e2] }); assert.deepEqual([dup.data.added, dup.data.alreadyRecorded], [1, 1], "no double charge");
  const day = (await call("GET", "/day?date=2026-11-02")).data; assert.equal(day.staff.length, 2); assert.equal(day.eaten.length, 3);
  let m = (await call("GET", "/monthly?month=2026-11")).data; const r1 = m.data.find((x) => x.employee_id === e1); assert.equal(r1.total, 210); assert.equal(r1.deduction, 200); assert.equal(r1.capped, true); assert.equal(m.data.find((x) => x.employee_id === e2).deduction, 60);
  assert.equal((await call("GET", "/monthly?month=bad")).status, 400);
  const lunchId = day.eaten.find((x) => x.employee_id === e1 && x.meal_type === "lunch").meal_id;
  assert.equal((await call("PUT", `/${lunchId}/waive`, {}, kitchen)).status, 403); assert.equal((await call("PUT", `/${lunchId}/waive`, {})).status, 200);
  m = (await call("GET", "/monthly?month=2026-11")).data; assert.deepEqual([m.data.find((x) => x.employee_id === e1).total, m.data.find((x) => x.employee_id === e1).deduction], [150, 150]);
  assert.equal((await call("GET", "/monthly?month=2026-10")).data.data.length, 0);
});

test("SM-03 server: payroll takes the meal deduction, then the month is closed", async () => {
  await sql(`INSERT INTO attendance (hospital_id, employee_id, date, status)
    SELECT ${h}, e, d::date, 'Present' FROM unnest(ARRAY[${e1},${e2}]) e, (SELECT d FROM generate_series('2026-11-01'::date, '2026-11-30'::date, '1 day') d WHERE EXTRACT(DOW FROM d) <> 0) x`);
  for (const e of [e1, e2]) assert.equal((await api("POST", "/api/payroll/salary-structure", { token, body: { employee_id: e, basic: 20000, hra: 0, allowances: 0, deductions: 0 } })).status, 200);
  const g = await api("POST", "/api/payroll/generate", { token, body: { month: 11, year: 2026 } }); assert.equal(g.status, 200, JSON.stringify(g.data));
  const rows = (await api("GET", "/api/payroll?month=11&year=2026", { token })).data.data, a = rows.find((r) => r.employee_id === e1), b = rows.find((r) => r.employee_id === e2);
  assert.equal(Number(a.meal_deduction), 150); assert.equal(Number(b.meal_deduction), 60);
  const raw = (await sql("SELECT employee_id, net_salary, meal_deduction FROM payroll WHERE month = 11 AND year = 2026")).rows, ra = raw.find((r) => r.employee_id === e1), rb = raw.find((r) => r.employee_id === e2);
  assert.equal(Number(ra.net_salary) + 150, Number(rb.net_salary) + 60, "same pay before meals, so the nets differ by exactly the difference in meals");
  assert.equal((await call("POST", "", { meal_type: "lunch", meal_date: "2026-11-05", employee_ids: [e1] }, kitchen)).status, 409, "month closed");
  const id = (await call("GET", "/day?date=2026-11-02")).data.eaten[0].meal_id;
  assert.equal((await call("DELETE", `/${id}`, undefined, kitchen)).status, 409); assert.equal((await call("PUT", `/${id}/waive`, {})).status, 409);
  assert.equal((await call("POST", "", { meal_type: "lunch", meal_date: "2026-12-02", employee_ids: [e1] }, kitchen)).status, 201, "next month is open");
  assert.equal((await call("DELETE", `/${(await call("GET", "/day?date=2026-12-02")).data.eaten[0].meal_id}`, undefined, kitchen)).status, 200);
});
