// Payroll: leave and holiday pay, PF, ESI, professional tax, doctor fee share, statutory totals and the bank file.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { calcPay } from "../../services/payrollCalc.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

// ---- the maths, no server needed
const base = { basic: 20000, hra: 5000, allowances: 1000, deductions: 500 };
const rules = { pf_enabled: true, esi_enabled: true, pt_slabs: [{ from: 15000, amount: 200 }] };
const pay = (structure, extra = {}, settings = rules) => calcPay({ structure, settings, paidDays: 26, workingDays: 26, ...extra });

test("PY-01 PF is charged on basic up to the wage ceiling, both shares", () => {
  const p = pay(base);
  assert.equal(p.pf_wage, 15000);
  assert.equal(p.pf_employee, 1800);
  assert.equal(p.pf_employer, 1800);
  assert.equal(p.professional_tax, 200);
  assert.equal(p.esi_employee, 0, "pay above the ESI ceiling");
  assert.equal(p.net_salary, 26000 - (500 + 1800 + 200));
  assert.equal(pay({ basic: 12000, hra: 0, allowances: 0 }).pf_employee, 1440, "below the ceiling PF is on the whole basic");
  assert.equal(pay({ ...base, pf_applicable: false }).pf_employee, 0, "employee opted out");
  assert.equal(pay(base, {}, { ...rules, pf_enabled: false }).pf_employee, 0, "clinic has PF off");
  assert.equal(pay(base, {}, { ...rules, pf_wage_ceiling: 25000 }).pf_employee, 2400, "the ceiling is a setting");
});

test("PY-02 ESI applies within the ceiling and is rounded up to the next rupee", () => {
  const p = pay({ basic: 12000, hra: 3000, allowances: 3000 });
  assert.equal(p.esi_employee, 135);
  assert.equal(p.esi_employer, 585);
  const odd = pay({ basic: 18001, hra: 0, allowances: 0 });
  assert.equal(odd.esi_employee, 136);
  assert.equal(odd.esi_employer, 586);
  assert.equal(pay({ basic: 22000, hra: 0, allowances: 0 }).esi_employee, 0);
  assert.equal(pay({ basic: 12000, hra: 3000, allowances: 3000, esi_applicable: false }).esi_employee, 0);
});

test("PY-03 part months, over-attendance and a pay that cannot go below zero", () => {
  assert.equal(calcPay({ structure: { basic: 20000 }, settings: {}, paidDays: 13, workingDays: 26 }).basic, 10000);
  assert.equal(calcPay({ structure: { basic: 20000 }, settings: {}, paidDays: 28, workingDays: 26 }).basic, 20000, "never more than the full month");
  assert.equal(calcPay({ structure: { basic: 1000, deductions: 5000 }, settings: {}, paidDays: 26, workingDays: 26 }).net_salary, 0);
});

test("PY-04 doctor fee share is a percentage of the consultation fees collected", () => {
  const p = pay({ basic: 30000, hra: 0, allowances: 0, fee_share_pct: 30 }, { feeBase: 100000 });
  assert.equal(p.fee_share_amount, 30000);
  assert.equal(p.gross_salary, 60000);
  assert.equal(pay({ basic: 30000, hra: 0, allowances: 0 }, { feeBase: 100000 }).fee_share_amount, 0, "no share set, no pay");
});

// ---- through the real server and database
let server;
const url = () => Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (text, values) => { const c = new pg.Client({ connectionString: url() }); await c.connect(); try { return await c.query(text, values); } finally { await c.end(); } };
const A = {};
before(async () => {
  await resetDb();
  server = await startServer();
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Pay Clinic", email: "pay@example.test", password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  A.h = made.data.data.hospital.id;
  A.token = (await api("POST", "/api/auth/login", { body: { email: "pay@example.test", password: "E2e-Passw0rd!" } })).data.token;
  A.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [A.h])).rows[0].employee_id;
}, { timeout: 600000 });
after(() => { if (process.env.VF_LOG) console.log(server?.log.slice(-1500)); server?.stop(); });
const call = (method, path, body) => fetch(`${BASE}${path}`, { method, headers: { Authorization: `Bearer ${A.token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body && JSON.stringify(body) });

test("PY-05 a month's payroll pays leave and holidays, takes PF and tax, adds the doctor's fee share, and builds the bank file", async () => {
  // November 2026: 25 working days (every day but Sunday). 20 present, 2 on leave, 1 holiday = 23 paid days.
  const h = A.h, e = A.emp;
  await sql(`SET session_replication_role = replica;
    INSERT INTO attendance (hospital_id, employee_id, date, status)
      SELECT ${h}, ${e}, d::date, CASE WHEN row_number() OVER (ORDER BY d) <= 20 THEN 'Present' ELSE 'On-Leave' END
        FROM (SELECT d FROM generate_series('2026-11-01'::date, '2026-11-30'::date, '1 day') d WHERE EXTRACT(DOW FROM d) <> 0 ORDER BY d LIMIT 22) x;
    INSERT INTO holidays (hospital_id, holiday_date, name) VALUES (${h}, '2026-11-30', 'Test holiday');
    INSERT INTO opd_visits (visit_id, patient_id, hospital_id) VALUES ('V-PAY-1', 1, ${h}), ('V-PAY-2', 1, ${h});
    INSERT INTO preferred_departments (hospital_id, patient_id, visit_id, department_name, employee_id) VALUES (${h}, 1, 'V-PAY-1', 'General', ${e}), (${h}, 1, 'V-PAY-2', 'General', ${e});
    INSERT INTO billing_invoice (patient_id, hospital_id, visits_id, invoice_number, invoice_date, total_amount, final_amount, is_paid) VALUES
      (1, ${h}, 'V-PAY-1', 'INV-PAY-1', '2026-11-10', 1100, 1100, true), (1, ${h}, 'V-PAY-2', 'INV-PAY-2', '2026-11-11', 500, 500, false);
    INSERT INTO billing_invoice_items (invoice_id, service_name, quantity, unit_price, total_price)
      SELECT id, 'Consultation', 1, 1000, 1000 FROM billing_invoice WHERE invoice_number = 'INV-PAY-1'
      UNION ALL SELECT id, 'First-visit (registration) fee', 1, 100, 100 FROM billing_invoice WHERE invoice_number = 'INV-PAY-1'
      UNION ALL SELECT id, 'Consultation', 1, 500, 500 FROM billing_invoice WHERE invoice_number = 'INV-PAY-2';
    INSERT INTO employee_bank_details (employee_id, account_holder_name, bank_name, account_number, ifsc_code) VALUES (${e}, 'Doc Tor', 'Test Bank', '1234567890', 'TEST0000001');`);

  assert.equal((await call("PUT", "/api/payroll/settings", { pf_enabled: true, pt_slabs: [{ from: 15000, amount: 200 }] })).status, 200);
  const saved = await (await call("GET", "/api/payroll/settings")).json();
  assert.equal(saved.data.pf_enabled, true);
  assert.equal(saved.data.esi_enabled, false);
  assert.equal(Number(saved.data.pf_wage_ceiling), 15000);

  const s = await call("POST", "/api/payroll/salary-structure", { employee_id: e, basic: 20000, hra: 0, allowances: 0, deductions: 0, fee_share_pct: 30, uan: "100200300400", pan: "ABCDE1234F" });
  assert.equal(s.status, 200, await s.clone().text());
  const g = await call("POST", "/api/payroll/generate", { month: 11, year: 2026 });
  assert.equal(g.status, 200, await g.clone().text());
  const row = (await (await call("GET", "/api/payroll?month=11&year=2026")).json()).data[0];
  assert.equal(Number(row.paid_days), 23, "present + leave + holiday");
  assert.equal(Number(row.basic), 18400, "20000 x 23/25");
  assert.equal(Number(row.fee_share_base), 1000, "paid consultation only: not the first-visit fee, not the unpaid bill");
  assert.equal(Number(row.fee_share_amount), 300);
  assert.equal(Number(row.pf_employee), 1800);
  assert.equal(Number(row.professional_tax), 200);
  assert.equal(Number(row.gross_salary), 18700);
  assert.equal(Number(row.net_salary), 18700 - 1800 - 200);

  const stat = await (await call("GET", "/api/payroll/statutory?month=11&year=2026")).json();
  assert.equal(stat.totals.pf_employee, 1800);
  assert.equal(stat.data[0].uan, "100200300400");

  const file = await call("GET", "/api/payroll/bank-file?month=11&year=2026");
  assert.equal(file.status, 200);
  assert.match(file.headers.get("content-type"), /text\/csv/);
  const text = await file.text();
  assert.match(text, /"1234567890","TEST0000001","16700.00"/);

  // a paid month is never rewritten
  await call("PATCH", `/api/payroll/${row.payroll_id}/paid`);
  await call("PUT", "/api/payroll/settings", { pf_enabled: false });
  await call("POST", "/api/payroll/generate", { month: 11, year: 2026 });
  const again = (await (await call("GET", "/api/payroll?month=11&year=2026")).json()).data[0];
  assert.equal(again.status, "paid");
  assert.equal(Number(again.pf_employee), 1800, "paid record untouched");
});
