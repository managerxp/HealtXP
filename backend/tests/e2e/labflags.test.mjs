// Lab flags: high/low, critical limits and units, change since last result, auto-validation hints, then the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { flagParam, flagResult, validateLimit, numeric } from "../../utils/labFlags.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("LF-01 high, low, critical, units, change since last time", () => {
  const range = { min: "3.5", max: "5.1", unit: "mmol/L" }, limit = { low: 2.5, high: 6.5, unit: "mmol/L" };
  assert.equal(flagParam({ value: "4.2", range, limit }).status, "normal");
  assert.equal(flagParam({ value: "3.0", range, limit }).status, "low");
  assert.equal(flagParam({ value: "5.8", range, limit }).status, "high");
  assert.equal(flagParam({ value: "5.8", range, limit }).critical, null, "high but not critical");
  assert.equal(flagParam({ value: "6.6", range, limit }).critical, "high");
  assert.equal(flagParam({ value: "2.4", range, limit }).critical, "low");
  assert.equal(flagParam({ value: "6.5", range, limit }).critical, "high", "the limit itself counts");
  const wrong = flagParam({ value: "6.9", range: { ...range, unit: "mg/dL" }, limit });
  assert.equal(wrong.critical, null); assert.match(wrong.note, /unit/, "a limit in another unit is not applied");
  assert.equal(flagParam({ value: "5", range: { min: "", max: "" } }).status, "no_range");
  assert.equal(flagParam({ value: "Positive", range: null }).status, "text");
  assert.equal(flagParam({ value: "<0.5", range: { min: "0", max: "1" } }).status, "normal");
  const d = flagParam({ value: "12", range: { min: "10", max: "15" }, previous: "6" }).delta;
  assert.deepEqual([d.pct, d.flagged], [100, true]);
  assert.equal(flagParam({ value: "12", range: { min: "10", max: "15" }, previous: "11" }).delta.flagged, false);
  assert.equal(numeric("1,5"), null);
});
test("LF-02 auto-validation hint and limit rules", () => {
  const rng = { Hb: { min: "12", max: "16", unit: "g/dL" }, Urine: null }, lim = new Map([["hb", { low: 7, high: 20, unit: "g/dL" }]]);
  const ok = flagResult({ Hb: { value: "13" }, Urine: { value: "Negative" } }, rng, lim, { Hb: "12.5" });
  assert.equal(ok.autoValidatable, true); assert.equal(ok.abnormal, false);
  const hi = flagResult({ Hb: { value: "17" } }, rng, lim); assert.equal(hi.autoValidatable, false); assert.equal(hi.abnormal, true);
  const crit = flagResult({ Hb: { value: "6" } }, rng, lim); assert.equal(crit.critical.length, 1); assert.match(crit.reasons[0], /critical/);
  assert.equal(flagResult({ Hb: { value: "13" } }, rng, lim, { Hb: "5" }).autoValidatable, false, "big jump since last result");
  assert.match(flagResult({ Hb: { value: "13" }, Smear: { value: "Few cells seen" } }, rng, lim).reasons.join(), /Smear needs a person/);
  assert.equal(flagResult({}, {}, lim).autoValidatable, false);
  assert.match(validateLimit({ name: "", low: 1 }).error, /name/); assert.match(validateLimit({ name: "K" }).error, /low limit, a high/);
  assert.match(validateLimit({ name: "K", low: 7, high: 3 }).error, /below/); assert.match(validateLimit({ name: "K", low: "x" }).error, /numbers/);
  assert.deepEqual(validateLimit({ name: " K ", low: "2.5", high: "" , unit: "mmol/L" }).value, { name: "K", low: 2.5, high: null, unit: "mmol/L" });
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (text, values) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { return await c.query(text, values); } finally { await c.end(); } };
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Lab Clinic", "l1@example.test"), B = await mk("Other Clinic", "l2@example.test");
{ const f = new FormData(); f.append("file", new Blob(["first_name,last_name,phone\nRavi,Kumar,9876500021\n"], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const pid = (await api("GET", "/api/diabetes/patients?q=Ravi", { token: A.token })).data.data[0].patient_id;
const test_id = (await sql("INSERT INTO master_lab_tests (hospital_id, test_name, parameters) VALUES ($1,'Electrolytes','[]') RETURNING test_id", [A.id])).rows[0].test_id;
let n = 0;
const addResult = async (daysAgo, k, extra = {}) => {
  const ord = (await sql("INSERT INTO investigation_orders (hospital_id, test_id, patient_id, test_type, test_name) VALUES ($1,$2,$3,'lab','Electrolytes') RETURNING order_id", [A.id, test_id, pid])).rows[0].order_id;
  return (await sql(`INSERT INTO lab_test_result_entry (hospital_id, test_order_id, test_id, patient_id, umr_no, result_data, ranges_data, result_entry_date) VALUES ($1,$2,$3,$4,'U1',$5,$6, NOW() - ($7 || ' days')::interval) RETURNING result_id`,
    [A.id, ord, test_id, pid, JSON.stringify({ Potassium: { value: k }, ...extra }), JSON.stringify({ Potassium: { min: "3.5", max: "5.1", unit: "mmol/L" } }), String(daysAgo)])).rows[0].result_id;
};
const nurse = jwt.sign({ id: 6, hospital_id: A.id, role: "nurse", name: "Nurse N" }, env.JWT_SECRET, { expiresIn: "1h" });
const recep = jwt.sign({ id: 5, hospital_id: A.id, role: "receptionist" }, env.JWT_SECRET, { expiresIn: "1h" });

test("LF-03 server: limits, critical alerts with sign-off, review queue, access", async () => {
  assert.equal((await api("GET", "/api/lab-flags/limits")).status, 401);
  assert.equal((await api("GET", "/api/lab-flags/limits", { token: recep })).status, 403);
  const r1 = await addResult(20, "4.4"), r2 = await addResult(0, "6.9");
  assert.equal((await api("GET", "/api/lab-flags/critical", { token: A.token })).data.data.length, 0, "no limits set yet, nothing critical");
  assert.equal((await api("POST", "/api/lab-flags/limits", { token: nurse, body: { name: "Potassium", low: 2.5, high: 6.5, unit: "mmol/L" } })).status, 403, "admin only");
  assert.equal((await api("POST", "/api/lab-flags/limits", { token: A.token, body: { name: "Potassium", low: 7, high: 3 } })).status, 400);
  assert.equal((await api("POST", "/api/lab-flags/limits", { token: A.token, body: { name: "Potassium", low: 2.5, high: 6.5, unit: "mmol/L" } })).status, 201);
  assert.equal((await api("POST", "/api/lab-flags/limits", { token: A.token, body: { name: "potassium", low: 2.6, high: 6.5, unit: "mmol/L" } })).status, 201, "same name updates, not duplicates");
  const lim = (await api("GET", "/api/lab-flags/limits", { token: nurse })).data; assert.equal(lim.data.length, 1); assert.equal(lim.data[0].low, 2.6);
  const d = await api("POST", "/api/lab-flags/limits/defaults", { token: A.token }); assert.equal(d.data.added, 5, "Potassium already there");

  const open = (await api("GET", "/api/lab-flags/critical", { token: nurse })).data.data;
  assert.equal(open.length, 1); assert.equal(open[0].patient, "Ravi Kumar"); assert.equal(open[0].direction, "high"); assert.equal(open[0].result_id, r2);
  assert.equal((await api("GET", "/api/lab-flags/critical", { token: nurse })).data.data.length, 1, "scanning again does not duplicate");
  assert.equal((await api("GET", "/api/lab-flags/critical", { token: B.token })).data.data.length, 0, "other clinic sees none");
  const id = open[0].alert_id;
  assert.equal((await api("POST", `/api/lab-flags/critical/${id}/acknowledge`, { token: nurse, body: { informed_to: "" } })).status, 400, "must say who was told");
  assert.equal((await api("POST", `/api/lab-flags/critical/${id}/acknowledge`, { token: B.token, body: { informed_to: "Dr X" } })).status, 404);
  assert.equal((await api("POST", `/api/lab-flags/critical/${id}/acknowledge`, { token: nurse, body: { informed_to: "Dr Rao, ward doctor", note: "Repeat ordered" } })).status, 200);
  assert.equal((await api("POST", `/api/lab-flags/critical/${id}/acknowledge`, { token: nurse, body: { informed_to: "again" } })).status, 404, "closed once");
  assert.equal((await api("GET", "/api/lab-flags/critical", { token: nurse })).data.data.length, 0);
  const all = (await api("GET", "/api/lab-flags/critical?status=all", { token: nurse })).data.data; assert.equal(all[0].informed_to, "Dr Rao, ward doctor"); assert.equal(all[0].acknowledged_by, "Nurse N");

  const f = (await api("GET", `/api/lab-flags/result/${r2}`, { token: nurse })).data.data;
  assert.equal(f.params[0].status, "high"); assert.equal(f.params[0].critical, "high"); assert.equal(f.params[0].delta.previous, 4.4); assert.equal(f.params[0].delta.pct, 57);
  assert.equal((await api("GET", `/api/lab-flags/result/${r2}`, { token: B.token })).status, 404);
  const g = (await api("GET", `/api/lab-flags/result/${r1}`, { token: nurse })).data.data; assert.equal(g.autoValidatable, true, "normal, no earlier result");

  const q = (await api("GET", "/api/lab-flags/review", { token: nurse })).data.data;
  assert.equal(q.length, 2); assert.equal(q[0].result_id, r2, "critical first"); assert.equal(q[0].autoValidatable, false); assert.equal(q[1].autoValidatable, true);
  assert.equal((await api("DELETE", `/api/lab-flags/limits/${lim.data[0].limit_id}`, { token: A.token })).status, 200);
});
