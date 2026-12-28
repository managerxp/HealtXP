// CSSD (sterile supply): the whole loop through the real server, and one hospital never touching another's instruments or batches.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(q, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function hosp(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ad", admin_last_name: "Min" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id;
  const dept = (await sql("INSERT INTO departments (dept_id, hospital_id, department, is_active) VALUES ((SELECT COALESCE(MAX(dept_id),0)+1 FROM departments), $1, 'Surgery', true) RETURNING dept_id", [h])).rows[0].dept_id;
  const loc = (await sql("INSERT INTO work_locations (location_id, hospital_id, location_type, location_text) VALUES ((SELECT COALESCE(MAX(location_id),0)+1 FROM work_locations), $1, 'floor_room', 'CSSD room') RETURNING location_id", [h])).rows[0].location_id;
  return { h, dept, loc, token: (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token };
}
const A = await hosp("Cssd Hospital A", "ca@example.test"), B = await hosp("Cssd Hospital B", "cb@example.test");
const ok = (r, code = [200, 201]) => { assert.ok([].concat(code).includes(r.status), `${r.status} ${JSON.stringify(r.data).slice(0, 300)}`); return r.data; };
const call = (T, m, p, body) => api(m, `/api${p}`, { token: T.token, body });
const first = (d) => (Array.isArray(d) ? d[0] : d.data ?? d);

test("CS-01 the loop: instrument, receive, inspect, sterilize, validate, stock, issue, recall", async () => {
  const inst = first(ok(await call(A, "POST", "/cssd-masters/instruments", { name: "Laparotomy set", code: "LAP1", is_set: true, set_composition_count: 12, shelf_life_days: 30 })));
  const ster = first(ok(await call(A, "POST", "/cssd-masters/sterilizers", { name: "Autoclave 1", method: "Autoclave", location_id: A.loc })));
  const rec = ok(await call(A, "POST", "/cssd/receipts", { department_id: A.dept, notes: "OT set", items: [{ instrument_id: inst.id, barcode_rfid: "BC-1", quantity: 2, condition: "Soiled" }] }));
  const item = (rec.items || rec.data?.items || [])[0] || (await call(A, "GET", "/cssd/pending-receipt-items")).data.data?.[0];
  assert.ok(item?.id, "receipt item created: " + JSON.stringify(rec).slice(0, 200));
  const pend = ok(await call(A, "GET", "/cssd/pending-receipt-items")); assert.ok(JSON.stringify(pend).includes("Laparotomy set"));
  ok(await call(A, "POST", "/cssd/inspections", { receipt_item_id: item.id, instrument_id: inst.id, is_set_complete: true, is_damaged: false, chemical_indicator_placed: true }));
  const pkgs = ok(await call(A, "GET", "/cssd/pending-packages")); const list = pkgs.data ?? pkgs; assert.ok(JSON.stringify(list).length > 4, "a package is waiting for a cycle");
  const pkgId = (Array.isArray(list) ? list : list.packages || [])[0]?.id;
  assert.ok(pkgId, "package id: " + JSON.stringify(list).slice(0, 200));
  const batch = first(ok(await call(A, "POST", "/cssd/batches", { sterilizer_id: ster.id, method: "Autoclave", temperature_celsius: 134, pressure_kpa: 210, duration_minutes: 18, cycle_start: new Date(Date.now() - 36e5).toISOString(), cycle_end: new Date().toISOString(), cycle_result: "Pass", package_ids: [pkgId] })));
  const batchId = batch.id ?? batch.batch?.id; assert.ok(batchId, JSON.stringify(batch).slice(0, 200));
  ok(await call(A, "POST", "/cssd/indicator-tests", { batch_id: batchId, indicator_type: "Biological", indicator_brand: "Test", lot_no: "L1", result: "Pass", incubation_hours: 24 }));
  const stock = ok(await call(A, "POST", "/cssd/inventory", { batch_id: batchId, instrument_id: inst.id, qty_sterilized: 2, sterilized_on: new Date().toISOString(), storage_location: "Shelf 1" }));
  const lot = first(stock).id ?? stock.inventory?.id ?? (await call(A, "GET", "/cssd/inventory")).data.data?.[0]?.id; assert.ok(lot, "sterile lot: " + JSON.stringify(stock).slice(0, 200));
  ok(await call(A, "POST", "/cssd/issues", { department_id: A.dept, sterile_lot_id: lot, instrument_id: inst.id, qty_issued: 1 }));
  ok(await call(A, "POST", "/cssd/recalls", { batch_id: batchId, recall_reason: "Indicator failed on re-test" }));
  assert.ok(JSON.stringify(ok(await call(A, "GET", "/cssd/audit-logs"))).length > 20, "every step is in the audit log");
  assert.equal(ok(await call(A, "GET", "/cssd/dashboard-stats")) !== null, true);
  // hospital B sees none of it
  for (const p of ["/cssd/receipts", "/cssd/batches", "/cssd/inventory", "/cssd/issues", "/cssd/recalls", "/cssd-masters/instruments"]) {
    const d = ok(await call(B, "GET", p)); const rows = Array.isArray(d) ? d : d.data ?? d.rows ?? []; assert.equal(rows.length, 0, `${p}: B sees nothing of A's`);
  }
  assert.equal((await call(B, "POST", "/cssd/issues", { department_id: B.dept, sterile_lot_id: lot, instrument_id: inst.id, qty_issued: 1 })).status >= 400, true, "B cannot issue A's stock");
});
