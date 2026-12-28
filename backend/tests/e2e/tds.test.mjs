// TDS on salary: the tax maths, then payroll through the real server and the yearly statement.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { annualTax, monthTds, monthsLeft } from "../../services/tds.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("TD-01 new-regime tax: nothing up to 12 lakh, marginal relief just above, slabs and cess higher up", () => {
  assert.equal(annualTax(400000).total, 0);
  assert.equal(annualTax(1200000).total, 0, "rebate wipes the tax");
  assert.deepEqual(annualTax(1210000), { slab: 61500, rebate: 51500, cess: 400, total: 10400 }, "tax cannot exceed income over 12 lakh");
  assert.equal(annualTax(1500000).total, 109200, "(20k+40k+45k) + 4% cess");
  assert.equal(annualTax(2500000).total, 343200, "330,000 + 4% cess");
});
test("TD-02 months left count to March, and the last month settles the balance", () => {
  assert.deepEqual([4, 12, 1, 3].map(monthsLeft), [12, 4, 3, 1]);
  assert.equal(monthTds({ priorGross: 0, priorTds: 0, gross: 100000, month: 4 }), 0, "12 lakh a year, no tax");
  assert.equal(monthTds({ priorGross: 1100000, priorTds: 0, gross: 100000, month: 3 }), annualTax(1200000 - 75000).total, "last month: whatever tax is still owed");
});

let server;
const url = () => Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: url() }); await c.connect(); try { return await c.query(t, v); } finally { await c.end(); } };
const A = {};
before(async () => {
  await resetDb(); server = await startServer();
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Tax Clinic", email: "tds@example.test", password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  A.h = made.data.data.hospital.id;
  A.token = (await api("POST", "/api/auth/login", { body: { email: "tds@example.test", password: "E2e-Passw0rd!" } })).data.token;
  A.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [A.h])).rows[0].employee_id;
}, { timeout: 600000 });
after(() => server?.stop());
const call = (m, p, b) => fetch(`${BASE}${p}`, { method: m, headers: { Authorization: `Bearer ${A.token}`, ...(b ? { "Content-Type": "application/json" } : {}) }, body: b && JSON.stringify(b) });
const json = async (m, p, b) => (await call(m, p, b)).json();

test("TD-03 payroll takes TDS only when switched on, and the statement adds the year up", async () => {
  const h = A.h, e = A.emp;
  await sql(`SET session_replication_role = replica;
    INSERT INTO attendance (hospital_id, employee_id, date, status)
      SELECT ${h}, ${e}, d::date, 'Present' FROM generate_series('2026-10-01'::date, '2026-11-30'::date, '1 day') d WHERE EXTRACT(DOW FROM d) <> 0;`);
  assert.equal((await call("POST", "/api/payroll/salary-structure", { employee_id: e, basic: 300000, hra: 0, allowances: 0, deductions: 0, pan: "ABCDE1234F" })).status, 200);

  assert.equal((await call("POST", "/api/payroll/generate", { month: 9, year: 2026 })).status, 200);
  assert.equal((await call("PUT", "/api/tds/settings", { tds_enabled: false })).status, 200);
  await sql("DELETE FROM payroll");
  await call("POST", "/api/payroll/generate", { month: 10, year: 2026 });
  assert.equal(Number((await json("GET", "/api/payroll?month=10&year=2026")).data[0].tds), 0, "off by default");

  assert.equal((await call("PUT", "/api/tds/settings", { tds_enabled: true, tan: "abcd12345e", employer_pan: "AAACT1234F" })).status, 200);
  assert.equal((await call("PUT", "/api/tds/settings", { tan: "BAD" })).status, 400);
  await call("POST", "/api/payroll/generate", { month: 10, year: 2026 });
  const oct = (await json("GET", "/api/payroll?month=10&year=2026")).data[0];
  assert.equal(Number(oct.tds), 25133, "150,800 tax on 18 lakh projected, over 6 months");
  assert.equal(Number(oct.net_salary), 300000 - 25133);
  await call("POST", "/api/payroll/generate", { month: 11, year: 2026 });
  const nov = (await json("GET", "/api/payroll?month=11&year=2026")).data[0];
  assert.equal(Number(nov.tds), 25133, "same pay each month: (150,800 - 25,133) over the 5 months left");

  const st = (await json("GET", `/api/tds/statement?fy=2026&employee_id=${e}`)).data;
  assert.equal(st.fy, "2026-27"); assert.equal(st.ay, "2027-28"); assert.equal(st.gross, 600000);
  assert.equal(st.taxable, 525000); assert.equal(st.tdsDeducted, 25133 * 2);
  assert.equal(st.totalTax, annualTax(525000).total); assert.equal(st.balance, st.totalTax - st.tdsDeducted);
  assert.equal(st.employer.tan, "ABCD12345E"); assert.equal(st.employee.pan, "ABCDE1234F");
  assert.equal(st.months.length, 12); assert.equal(st.months[6].tds, 25133, "Oct is the 7th month of the year");
  assert.match(st.warnings.join(" "), /no payroll yet/);

  const q = (await json("GET", "/api/tds/quarterly?fy=2026")).data[0];
  assert.equal(Number(q.q3), 25133 * 2, "Oct to Dec is the 3rd quarter"); assert.equal(Number(q.q1), 0);
});
test("TD-04 only an admin can see it", async () => {
  assert.equal((await fetch(`${BASE}/api/tds/settings`)).status, 401);
  assert.equal((await call("GET", "/api/tds/statement?fy=abc&employee_id=1")).status, 400);
});
