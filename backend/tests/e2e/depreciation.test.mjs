// Depreciation: SLM and WDV maths, financial-year schedule, then the register through the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { DEFAULTS, validateTerms, validateStart, monthsUsed, accumulated, position, schedule } from "../../utils/depreciation.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("DP-01 maths", () => {
  assert.equal(monthsUsed("2024-04-10", "2024-04-30", 10), 1, "the month of start counts"); assert.equal(monthsUsed("2024-04-10", "2026-03-31", 10), 24);
  assert.equal(monthsUsed("2024-04-10", "2024-03-31", 10), 0, "before it starts"); assert.equal(monthsUsed("2024-04-10", "2090-01-01", 10), 120, "capped at the life");
  const slm = { method: "SLM", life_years: 10, salvage_pct: 5 };
  assert.equal(accumulated(100000, slm, 24), 19000); assert.equal(accumulated(100000, slm, 120), 95000); assert.equal(accumulated(100000, slm, 0), 0);
  const wdv = { method: "WDV", life_years: 5, salvage_pct: 10 }, rate = 1 - Math.pow(0.1, 1 / 5);
  assert.ok(Math.abs(accumulated(100000, wdv, 12) - 100000 * rate) < 1, "one year at the WDV rate"); assert.equal(accumulated(100000, wdv, 60), 90000, "ends exactly at scrap value");
  assert.ok(accumulated(100000, wdv, 12) > accumulated(100000, slm, 12), "WDV charges more early");
  const none = { method: "WDV", life_years: 5, salvage_pct: 0 }; assert.ok(accumulated(100000, none, 6) > 0 && accumulated(100000, none, 59) < 100000);
  const a = { purchase_cost: 100000, installation_date: "2024-04-10" };
  assert.deepEqual([position(a, DEFAULTS, "2026-03-31").accumulated, position(a, DEFAULTS, "2026-03-31").bookValue], [19000, 81000]);
  assert.equal(position({ purchase_cost: 5000 }, DEFAULTS, "2026-03-31").missing, "start date"); assert.equal(position({ installation_date: "2024-04-01" }, DEFAULTS, "2026-03-31").missing, "cost");
  assert.equal(position({ ...a, dep_method: "WDV", dep_life_years: 5, dep_salvage_pct: 0 }, DEFAULTS, "2026-03-31").method, "WDV", "the asset's own terms win");
  const s = schedule(a, { method: "SLM", life_years: 5, salvage_pct: 0 });
  assert.deepEqual(s.map((r) => r.year), ["2024-25", "2025-26", "2026-27", "2027-28", "2028-29"]); assert.ok(s.every((r) => r.charge === 20000)); assert.equal(s[4].closing, 0);
  const odd = schedule({ purchase_cost: 120000, purchase_date: "2024-10-05" }, { method: "SLM", life_years: 5, salvage_pct: 0 }); assert.equal(odd[0].charge, 12000, "Oct to Mar is 6 months"); assert.equal(odd.at(-1).year, "2029-30"); assert.equal(odd.reduce((x, r) => x + r.charge, 0), 120000);
  assert.deepEqual(s.map((r) => r.opening - r.charge - r.closing), [0, 0, 0, 0, 0]);
  assert.match(validateTerms({ method: "X", life_years: 5, salvage_pct: 5 }).error, /SLM/); assert.match(validateTerms({ method: "SLM", life_years: 0, salvage_pct: 5 }).error, /1 to 50/); assert.match(validateTerms({ method: "SLM", life_years: 5, salvage_pct: 60 }).error, /0 and 50/);
  assert.equal(validateStart("").value, null); assert.match(validateStart("tomorrow").error, /date/);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Asha", admin_last_name: "Rao" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Asset Clinic", "d1@example.test"), B = await mk("Other Asset Clinic", "d2@example.test");
const asset = async (h, code, cost, install, status = "Active") => (await sql("INSERT INTO asset_master (hospital_id, asset_item_id, asset_code, asset_name, vendor_id, model, serial_number, purchase_cost, installation_date, asset_status) VALUES ($1,1,$2,$3,1,'M',$2,$4,$5,$6) RETURNING asset_id", [h, code, "Asset " + code, cost, install, status])).rows[0].asset_id;
const a1 = await asset(A.id, "XR-1", 100000, "2024-04-10"), a2 = await asset(A.id, "US-1", 50000, null), a3 = await asset(A.id, "OLD-1", 20000, "2020-04-01", "Disposed"), b1 = await asset(B.id, "B-1", 99999, "2024-04-10");
await sql("UPDATE asset_master SET purchase_date = '2024-05-01' WHERE asset_id = $1", [a2]);
const fin = jwt.sign({ id: 5, hospital_id: A.id, role: "accountant", name: "Acc" }, env.JWT_SECRET, { expiresIn: "1h" });
const store = jwt.sign({ id: 6, hospital_id: A.id, role: "store", name: "Stores" }, env.JWT_SECRET, { expiresIn: "1h" });
const nurse = jwt.sign({ id: 7, hospital_id: A.id, role: "nurse" }, env.JWT_SECRET, { expiresIn: "1h" });
const D = "/api/depreciation";

test("DP-02 server: register, schedule, terms, settings, access", async () => {
  assert.equal((await api("GET", `${D}/register`)).status, 401); assert.equal((await api("GET", `${D}/register`, { token: nurse })).status, 403);
  const r = (await api("GET", `${D}/register?asOf=2026-03-31`, { token: A.token })).data;
  assert.equal(r.data.length, 3, "own clinic only"); const x = r.data.find((q) => q.code === "XR-1");
  assert.deepEqual([x.accumulated, x.bookValue, x.months], [19000, 81000, 24]);
  const u = r.data.find((q) => q.code === "US-1"); assert.equal(u.start, "2024-05-01", "falls back to purchase date"); assert.equal(u.months, 23);
  assert.deepEqual([r.totals.cost, r.totals.counted], [150000, 2], "disposed asset is left out of the totals");
  assert.equal(r.data.find((q) => q.code === "OLD-1").status, "Disposed");
  assert.equal((await api("GET", `${D}/register?asOf=2020-01-01`, { token: store })).data.totals.accumulated, 0, "as on a date before purchase");

  const s = (await api("GET", `${D}/asset/${a1}?asOf=2026-03-31`, { token: fin })).data.data; assert.equal(s.schedule.length, 10); assert.equal(s.schedule[0].year, "2024-25"); assert.equal(s.now.bookValue, 81000); assert.equal(s.schedule.at(-1).closing, 5000);
  assert.equal((await api("GET", `${D}/asset/${b1}`, { token: A.token })).status, 404, "other clinic");

  assert.equal((await api("PUT", `${D}/asset/${a1}`, { token: store, body: { method: "SLM", life_years: 5, salvage_pct: 0 } })).status, 403, "store can look, not change");
  assert.equal((await api("PUT", `${D}/asset/${a1}`, { token: fin, body: { method: "SLM", life_years: 0, salvage_pct: 0 } })).status, 400);
  assert.equal((await api("PUT", `${D}/asset/${a1}`, { token: fin, body: { method: "SLM", life_years: 5, salvage_pct: 0, start_date: "2024-04-01" } })).status, 200);
  const x2 = (await api("GET", `${D}/register?asOf=2026-03-31`, { token: A.token })).data.data.find((q) => q.code === "XR-1"); assert.deepEqual([x2.accumulated, x2.customTerms], [40000, true]);
  assert.equal((await api("PUT", `${D}/asset/${a1}`, { token: fin, body: {} })).status, 200, "empty goes back to defaults");
  assert.equal((await api("GET", `${D}/register?asOf=2026-03-31`, { token: A.token })).data.data.find((q) => q.code === "XR-1").accumulated, 19000);
  assert.equal((await api("PUT", `${D}/asset/${b1}`, { token: fin, body: {} })).status, 404);

  assert.equal((await api("PUT", `${D}/settings`, { token: fin, body: { method: "WDV", life_years: 8, salvage_pct: 5 } })).status, 403, "admin only");
  assert.equal((await api("PUT", `${D}/settings`, { token: A.token, body: { method: "WDV", life_years: 8, salvage_pct: 5 } })).status, 200);
  assert.equal((await api("PUT", `${D}/settings`, { token: A.token, body: { method: "WDV", life_years: 9, salvage_pct: 5 } })).status, 200, "saving twice works");
  assert.deepEqual((await api("GET", `${D}/settings`, { token: store })).data.data, { method: "WDV", life_years: 9, salvage_pct: 5 });
  assert.equal((await api("GET", `${D}/register?asOf=2026-03-31`, { token: A.token })).data.data[0].method, "WDV");
});
