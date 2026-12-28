// Purchase analytics: helpers, then real orders through the server and the totals they should give.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { rangeOf, fillMonths, withShare } from "../../utils/purchaseAnalytics.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("PA-01 helpers", () => {
  const r = rangeOf({}, new Date("2026-12-25T10:00:00Z")); assert.deepEqual(r, { from: "2026-01-01", to: "2026-12-25" });
  assert.match(rangeOf({ from: "2026-05-01", to: "2026-01-01" }).error, /after/); assert.match(rangeOf({ from: "2000-01-01", to: "2026-01-01" }).error, /10 years/); assert.equal(rangeOf({ from: "bad", to: "2026-03-10" }).from, "2025-04-01");
  assert.deepEqual(fillMonths("2026-10-15", "2027-01-03", [{ month: "2026-11", spend: "500" }]), [{ month: "2026-10", spend: 0 }, { month: "2026-11", spend: 500 }, { month: "2026-12", spend: 0 }, { month: "2027-01", spend: 0 }]);
  assert.deepEqual(withShare([{ name: "a", spend: "750" }, { name: "b", spend: "250" }]).map((x) => x.share), [75, 25]); assert.equal(withShare([{ spend: 0 }])[0].share, 0);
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
const A = await mk("Analytics Clinic", "a1@example.test"), B = await mk("Other Analytics Clinic", "a2@example.test");
const d1 = (await sql("INSERT INTO departments (hospital_id, department) VALUES ($1,'Surgery') RETURNING dept_id", [A.id])).rows[0].dept_id;
const d2 = (await sql("INSERT INTO departments (hospital_id, department) VALUES ($1,'Pharmacy') RETURNING dept_id", [A.id])).rows[0].dept_id;
const uom = (await sql("INSERT INTO uom_master (hospital_id, uom_name, unit) VALUES ($1,'Carton','CARTON') RETURNING uom_id", [A.id])).rows[0].uom_id;
const item = async (c, n) => (await sql("INSERT INTO item_master (hospital_id, item_code, item_name, category_id, uom_id, hsn_code) VALUES ($1,$2,$3,1,$4,'3004') RETURNING item_id", [A.id, c, n, uom])).rows[0].item_id;
const [gl, sy] = [await item("G", "Gloves"), await item("S", "Syringes")];
const vend = async (n) => (await sql("INSERT INTO vendor_master (hospital_id, company_name, vendor_name) VALUES ($1,$2,$2) RETURNING vendor_id", [A.id, n])).rows[0].vendor_id;
const [vA, vB] = [await vend("MedSupply"), await vend("CareCo")];
const as = (id, role, name) => jwt.sign({ id, hospital_id: A.id, role, name }, env.JWT_SECRET, { expiresIn: "1h" });
const clerk = as(31, "store", "Clerk"), mgr = as(32, "manager", "Mgr"), nurse = as(33, "nurse", "N");
const AN = "/api/purchase-analytics", PR = "/api/purchase-requisitions", PO = "/api/Inventory_Purchase_Stores_purchase-orders";

// make an approved order: department, lines
const order = async (dept, lines, approve = true) => {
  const pr = (await api("POST", PR, { token: clerk, body: { department_id: dept, priority: "Low", items: lines.map((l) => ({ item_id: l.item_id, uom_id: uom, pack_size: "x", qty: l.qty })) } })).data.data;
  await api("POST", `${PR}/approve/${pr.pr_id}`, { token: mgr, body: {} });
  const po = (await api("POST", PO, { token: clerk, body: { pr_id: pr.pr_id, items: lines } })).data.data;
  if (approve) assert.equal((await api("POST", `${PO}/approve/${po.po_id}`, { token: mgr, body: {} })).status, 200);
  return po;
};

test("PA-02 server: totals, breakdowns, waiting, access", async () => {
  assert.equal((await api("GET", AN)).status, 401); assert.equal((await api("GET", AN, { token: nurse })).status, 403);
  const empty = (await api("GET", AN, { token: A.token })).data.data; assert.equal(empty.totals.spend, 0); assert.deepEqual(empty.bySupplier, []); assert.equal(empty.approvalDays.order, null); assert.equal(empty.byMonth.length, 12);

  const o1 = await order(d1, [{ item_id: gl, vendor_id: vA, qty: 10, rate: 100 }, { item_id: sy, vendor_id: vB, qty: 10, rate: 50 }]);      // 1,500
  const o2 = await order(d2, [{ item_id: gl, vendor_id: vA, qty: 5, rate: 100, tax_percent: 10 }]);                                          //   550
  const o3 = await order(d1, [{ item_id: sy, vendor_id: vB, qty: 4, rate: 25 }], false);                                                     //   100 pending
  const o4 = await order(d1, [{ item_id: sy, vendor_id: vB, qty: 2, rate: 10 }], false); await api("POST", `${PO}/reject/${o4.po_id}`, { token: A.token, body: { remarks: "no" } });
  await sql("UPDATE purchase_order SET created_at = NOW() - INTERVAL '40 days' WHERE po_id = $1", [o2.po_id]);
  await sql("UPDATE purchase_order SET created_at = NOW() - INTERVAL '10 days' WHERE po_id = $1", [o3.po_id]);

  const r = (await api("GET", AN, { token: store() })).data.data;
  assert.deepEqual([r.totals.spend, r.totals.orders, r.totals.avgOrder], [2050, 2, 1025]);
  assert.deepEqual([r.totals.pendingValue, r.totals.pendingOrders, r.totals.rejectedOrders], [100, 1, 1]);
  assert.deepEqual(r.bySupplier.map((s) => [s.name, s.spend]), [["MedSupply", 1550], ["CareCo", 500]]); assert.equal(r.bySupplier[0].share, 75.6);
  assert.deepEqual(r.byDepartment.map((s) => [s.name, s.spend]), [["Surgery", 1500], ["Pharmacy", 550]]);
  assert.deepEqual(r.topItems.map((s) => [s.name, s.spend, s.qty]), [["Gloves", 1550, 15], ["Syringes", 500, 10]]);
  assert.equal(r.byMonth.length, 12); assert.equal(r.byMonth.reduce((s, m) => s + m.spend, 0), 2050); assert.equal(r.byMonth.filter((m) => m.spend > 0).length, 2, "order 2 is a month or more earlier");
  assert.equal(r.waitingOverWeek.orders, 1); assert.ok(r.approvalDays.order >= 0);
  const narrow = (await api("GET", `${AN}?from=${new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10)}`, { token: A.token })).data.data; assert.equal(narrow.totals.spend, 1500, "the 40-day-old order is outside the range");
  assert.equal((await api("GET", `${AN}?from=2026-05-01&to=2026-01-01`, { token: A.token })).status, 400);
  assert.equal((await api("GET", AN, { token: B.token })).data.data.totals.spend, 0, "other clinic sees nothing");
});
function store() { return as(34, "purchase", "Buyer"); }
