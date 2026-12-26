// Purchase workflow: rules, then requisition -> approval -> order -> approval through the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { validateRequisition, validateOrder, lineTotal, canDecide, validateSettings } from "../../utils/purchase.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("PW-01 rules", () => {
  const ok = { department_id: 1, priority: "High", items: [{ item_id: 5, qty: 10, pack_size: "Box of 10" }] };
  assert.equal(validateRequisition(ok).value.items[0].qty, 10);
  assert.match(validateRequisition({ ...ok, priority: "Whenever" }).error, /priority/); assert.match(validateRequisition({ ...ok, items: [] }).error, /at least one/);
  assert.match(validateRequisition({ ...ok, items: [{ item_id: 5, qty: 0, pack_size: "x" }] }).error, /more than 0/); assert.match(validateRequisition({ ...ok, items: [{ item_id: 5, qty: 1, pack_size: " " }] }).error, /pack size/);
  assert.match(validateRequisition({ ...ok, items: [ok.items[0], ok.items[0]] }).error, /twice/); assert.match(validateRequisition({ ...ok, department_id: "" }).error, /department/);
  assert.equal(lineTotal({ qty: 10, rate: 100, discount: 100, tax_percent: 10 }), 990);
  const o = validateOrder({ items: [{ item_id: 5, vendor_id: 1, qty: 10, rate: 100, discount: 100, tax_percent: 10 }, { item_id: 6, vendor_id: 2, qty: 1, rate: 50.5 }] });
  assert.equal(o.value.total, 1040.5);
  assert.match(validateOrder({ items: [{ item_id: 5, vendor_id: 1, qty: 1, rate: 0 }] }).error, /rate/); assert.match(validateOrder({ items: [{ item_id: 5, qty: 1, rate: 1 }] }).error, /supplier/);
  assert.match(validateOrder({ items: [{ item_id: 5, vendor_id: 1, qty: 1, rate: 10, discount: 11 }] }).error, /discount/); assert.match(validateOrder({ items: [{ item_id: 5, vendor_id: 1, qty: 1, rate: 10, tax_percent: 101 }] }).error, /tax/);
  const cfg = { po_limit: 1000, allow_self_approval: false }, mgr = { id: 2, role: "manager" }, adm = { id: 3, role: "admin" }, doc = { status: "Pending", created_by_user: 9, total_amount: 500 };
  assert.equal(canDecide(mgr, doc, "PO", cfg).ok, true); assert.match(canDecide({ id: 4, role: "nurse" }, doc, "PO", cfg).error, /not set up/);
  assert.match(canDecide({ id: 9, role: "manager" }, doc, "PO", cfg).error, /yourself/); assert.equal(canDecide({ id: 9, role: "manager" }, doc, "PO", { ...cfg, allow_self_approval: true }).ok, true);
  assert.match(canDecide(mgr, { ...doc, total_amount: 1500 }, "PO", cfg).error, /need an admin/); assert.equal(canDecide(adm, { ...doc, total_amount: 1500 }, "PO", cfg).ok, true);
  assert.equal(canDecide(mgr, { ...doc, total_amount: 1500 }, "PR", cfg).ok, true, "limit applies to orders only");
  assert.match(canDecide(adm, { ...doc, status: "Approved" }, "PR", cfg).error, /already approved/);
  assert.match(validateSettings({ po_limit: -1 }).error, /limit/); assert.deepEqual(validateSettings({ po_limit: "2500", allow_self_approval: 1 }).value, { po_limit: 2500, allow_self_approval: true });
});

await resetDb();
const server = await startServer();
after(() => { const m = server.log.match(/PURCHASE:.*/g); if (m) console.log(m.slice(0, 3).join("\n")); server.stop(); });
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Asha", admin_last_name: "Rao" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Buy Clinic", "p1@example.test"), B = await mk("Other Buy Clinic", "p2@example.test");
const dept = (await sql("INSERT INTO departments (hospital_id, department) VALUES ($1,'Surgery') RETURNING dept_id", [A.id])).rows[0].dept_id;
const uom = (await sql("INSERT INTO uom_master (hospital_id, uom_name, unit) VALUES ($1,'Carton','CARTON') RETURNING uom_id", [A.id])).rows[0].uom_id;
const item = async (code) => (await sql("INSERT INTO item_master (hospital_id, item_code, item_name, category_id, uom_id, hsn_code) VALUES ($1,$2,$3,1,$4,'3004') RETURNING item_id", [A.id, code, "Gloves " + code, uom])).rows[0].item_id;
const [i1, i2] = [await item("G1"), await item("G2")];
const vend = async (h, n) => (await sql("INSERT INTO vendor_master (hospital_id, company_name, vendor_name) VALUES ($1,$2,$2) RETURNING vendor_id", [h, n])).rows[0].vendor_id;
const v1 = await vend(A.id, "MedSupply"), vOther = await vend(B.id, "Their Vendor");
const user = (id, role, name) => jwt.sign({ id, hospital_id: A.id, role, name }, env.JWT_SECRET, { expiresIn: "1h" });
const clerk = user(21, "store", "Clerk C"), mgr = user(22, "manager", "Manager M"), nurse = user(23, "nurse", "Nurse N"), pat = user(24, "patient", "P");
const PR = "/api/purchase-requisitions", PO = "/api/Inventory_Purchase_Stores_purchase-orders";

test("PW-02 server: requisition, approval, order, approval", async () => {
  assert.equal((await api("GET", PR)).status, 401); assert.equal((await api("GET", PR, { token: pat })).status, 403);
  const body = { department_id: dept, priority: "High", justification: "Stock low", items: [{ item_id: i1, uom_id: uom, pack_size: "10s", qty: 20 }, { item_id: i2, uom_id: uom, pack_size: "10s", qty: 5 }] };
  assert.equal((await api("POST", PR, { token: clerk, body: { ...body, items: [] } })).status, 400);
  const c = await api("POST", PR, { token: clerk, body }); assert.equal(c.status, 201, JSON.stringify(c.data)); const pr = c.data.data;
  assert.match(pr.pr_no, new RegExp(`^PR-${A.id}-0001$`)); assert.equal((await api("POST", PR, { token: clerk, body })).data.data.pr_no, `PR-${A.id}-0002`);
  const one = (await api("GET", `${PR}/${pr.pr_id}`, { token: clerk })).data.data; assert.equal(one.department_name, "Surgery"); assert.equal(one.status, "Pending"); assert.equal(one.items.length, 2); assert.equal(one.items[0].item_name, "Gloves G1"); assert.equal(Number(one.items[0].requested_qty), 20);
  assert.equal((await api("GET", `${PR}/${pr.pr_id}`, { token: B.token })).status, 404, "other clinic");
  assert.equal((await api("PUT", `${PR}/${pr.pr_id}`, { token: clerk, body: { ...body, priority: "Urgent" } })).status, 200); assert.equal((await api("GET", `${PR}/${pr.pr_id}`, { token: clerk })).data.data.priority, "Urgent");

  const ap = (t, id) => api("POST", `${PR}/approve/${id}`, { token: t, body: {} });
  assert.equal((await ap(nurse, pr.pr_id)).status, 403, "not an approver"); assert.equal((await ap(B.token, pr.pr_id)).status, 404);
  assert.equal((await api("POST", `${PR}/reject/${pr.pr_id}`, { token: mgr, body: {} })).status, 400, "reason needed");
  assert.equal((await api("POST", `${PO}`, { token: clerk, body: { pr_id: pr.pr_id, items: [{ item_id: i1, vendor_id: v1, qty: 1, rate: 1 }] } })).status, 409, "not approved yet");
  assert.equal((await api("GET", `${PR}/pending`, { token: mgr })).data.length, 2);
  assert.equal((await ap(mgr, pr.pr_id)).status, 200); assert.equal((await ap(mgr, pr.pr_id)).status, 403, "already decided");
  assert.equal((await api("PUT", `${PR}/${pr.pr_id}`, { token: clerk, body })).status, 409, "approved cannot be edited");
  assert.equal((await api("DELETE", `${PR}/${pr.pr_id}`, { token: clerk })).status, 409);
  assert.deepEqual((await api("GET", `${PR}/approved`, { token: clerk })).data.map((r) => r.pr_id), [pr.pr_id]);

  const lines = [{ item_id: i1, vendor_id: v1, qty: 20, rate: 3000, discount: 0, tax_percent: 12 }, { item_id: i2, vendor_id: v1, qty: 5, rate: 100 }];
  assert.equal((await api("POST", PO, { token: clerk, body: { pr_id: pr.pr_id, items: [{ ...lines[0], vendor_id: vOther }] } })).status, 400, "other clinic's vendor");
  const o = await api("POST", PO, { token: clerk, body: { pr_id: pr.pr_id, total_amount: 1, items: lines } }); assert.equal(o.status, 201, JSON.stringify(o.data)); const po = o.data.data;
  assert.equal(po.po_no, `PO-${A.id}-0001`);
  assert.equal((await api("POST", PO, { token: clerk, body: { pr_id: pr.pr_id, items: lines } })).status, 409, "one order per requisition");
  assert.deepEqual((await api("GET", `${PR}/approved`, { token: clerk })).data, []);
  const od = (await api("GET", `${PO}/${po.po_id}`, { token: clerk })).data.data; assert.equal(Number(od.total_amount), 67700, "server works out the total: 20x3000x1.12 + 500"); assert.equal(od.pr_no, pr.pr_no); assert.equal(od.items[0].vendor_name, "MedSupply"); assert.equal(Number(od.items[0].total), 67200);
  assert.equal((await api("PUT", `${PO}/${po.po_id}`, { token: clerk, body: { items: [{ ...lines[0], qty: 10 }, lines[1]] } })).status, 200); assert.equal(Number((await api("GET", `${PO}/${po.po_id}`, { token: clerk })).data.data.total_amount), 34100);

  const pa = (t, id) => api("POST", `${PO}/approve/${id}`, { token: t, body: {} });
  assert.equal((await pa(clerk, po.po_id)).status, 403, "clerk made this order"); assert.equal((await pa(mgr, po.po_id)).status, 200, "34,100 is under the 50,000 limit");
  await api("PUT", `${PR}/settings`, { token: A.token, body: { po_limit: 1000, allow_self_approval: false } });
  const o2 = await api("POST", PO, { token: mgr, body: { pr_id: (await api("POST", PR, { token: clerk, body })).data.data.pr_id, items: lines } }); assert.equal(o2.status, 409, "second requisition is not approved yet");
});

test("PW-03 server: limits, self-approval, rejection, settings", async () => {
  const body = { department_id: dept, priority: "Low", items: [{ item_id: i1, uom_id: uom, pack_size: "x", qty: 1 }] };
  assert.equal((await api("PUT", `${PR}/settings`, { token: mgr, body: { po_limit: 5000 } })).status, 403, "admin only");
  assert.equal((await api("PUT", `${PR}/settings`, { token: A.token, body: { po_limit: -5 } })).status, 400);
  assert.equal((await api("PUT", `${PR}/settings`, { token: A.token, body: { po_limit: 5000, allow_self_approval: false } })).status, 200);
  assert.deepEqual((await api("GET", `${PR}/settings`, { token: mgr })).data.data, { po_limit: 5000, allow_self_approval: false });
  const pr = (await api("POST", PR, { token: mgr, body })).data.data;
  assert.equal((await api("POST", `${PR}/approve/${pr.pr_id}`, { token: mgr, body: {} })).status, 403, "cannot approve own requisition");
  assert.equal((await api("POST", `${PR}/approve/${pr.pr_id}`, { token: A.token, body: {} })).status, 200, "another approver can");
  const po = (await api("POST", PO, { token: mgr, body: { pr_id: pr.pr_id, items: [{ item_id: i1, vendor_id: v1, qty: 10, rate: 1000 }] } })).data.data;
  assert.equal((await api("POST", `${PO}/approve/${po.po_id}`, { token: clerk, body: {} })).status, 403, "10,000 is over the 5,000 limit: admin only");
  assert.equal((await api("POST", `${PO}/reject/${po.po_id}`, { token: A.token, body: {} })).status, 400, "reason needed");
  assert.equal((await api("POST", `${PO}/reject/${po.po_id}`, { token: A.token, body: { remarks: "Too expensive" } })).status, 200);
  const rej = (await api("GET", `${PO}/${po.po_id}`, { token: mgr })).data.data; assert.equal(rej.status, "Rejected"); assert.equal(rej.rejection_remarks, "Too expensive");
  assert.deepEqual((await api("GET", `${PR}/approved`, { token: mgr })).data.map((r) => r.pr_id), [pr.pr_id], "a rejected order frees the requisition for a new one");
  const pr2 = (await api("POST", PR, { token: clerk, body })).data.data;
  assert.equal((await api("POST", `${PR}/reject/${pr2.pr_id}`, { token: mgr, body: { reason: "Not needed" } })).status, 200);
  assert.equal((await api("GET", `${PR}/${pr2.pr_id}`, { token: mgr })).data.data.rejection_reason, "Not needed");
  assert.equal((await api("DELETE", `${PR}/${pr2.pr_id}`, { token: clerk })).status, 409, "rejected is closed");
});
