// Dental: tooth numbers, conditions, plan rules, and the chart/plan/visit flow through the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { isTooth, validateTooth, validateItem, canMove, totals, validateVisit, billable, itemLabel, PERMANENT, MILK } from "../../utils/dental.js";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("DN-01 rules", () => {
  assert.equal(PERMANENT.length, 32); assert.equal(MILK.length, 20); assert.deepEqual([isTooth(36), isTooth(55), isTooth(19), isTooth(9), isTooth("x")], [true, true, false, false, false]);
  assert.match(validateTooth({ tooth: 99, condition: "caries" }).error, /valid tooth/); assert.match(validateTooth({ tooth: 36, condition: "bad" }).error, /condition/); assert.equal(validateTooth({ tooth: "36", condition: "caries" }).value.tooth, 36);
  assert.match(validateItem({ procedure: "Wizardry" }).error, /Choose the procedure/); assert.match(validateItem({ procedure: "Filling" }).error, /needs a tooth/); assert.match(validateItem({ procedure: "Filling", tooth: 20 }).error, /valid tooth/); assert.match(validateItem({ procedure: "Filling", tooth: 36, cost: -1 }).error, /negative/);
  assert.equal(validateItem({ procedure: "Scaling and polishing", cost: "800" }).value.tooth, null, "whole-mouth needs no tooth");
  assert.match(validateItem({ procedure: "Root canal", tooth: 36 }, "extracted").error, /Only an implant or bridge/); assert.equal(validateItem({ procedure: "Implant", tooth: 36 }, "extracted").value.procedure, "Implant");
  assert.equal(canMove("planned", "accepted"), true); assert.equal(canMove("accepted", "done"), false, "done only through a visit"); assert.equal(canMove("done", "declined"), false); assert.equal(canMove("declined", "planned"), true);
  assert.deepEqual(totals([{ status: "planned", cost: 500 }, { status: "accepted", cost: 1500 }, { status: "done", cost: 700 }, { status: "declined", cost: 300 }]), { planned: 500, accepted: 1500, done: 700, declined: 300, toDo: 1500 });
  const today = new Date("2026-12-25T10:00:00Z");
  assert.match(validateVisit({ visit_date: "2026-12-30", complaint: "x" }, today).error, /future/); assert.match(validateVisit({ visit_date: "2026-12-20" }, today).error, /Write something/); assert.match(validateVisit({ visit_date: "2026-12-20", complaint: "Pain", next_visit_on: "2026-12-10" }, today).error, /next visit/);
  assert.deepEqual(validateVisit({ visit_date: "2026-12-20", done_item_ids: [2, "2"] }, today).value.ids, [2]);
  assert.match(billable([]).error, /at least one/); assert.match(billable([{ procedure: "Filling", status: "planned", cost: 5 }]).error, /Only accepted or done/); assert.match(billable([{ procedure: "Filling", status: "done", cost: 5, invoice_id: 1 }]).error, /already on an invoice/); assert.match(billable([{ procedure: "Filling", status: "done", cost: 0 }]).error, /no cost/);
  assert.equal(billable([{ status: "done", cost: "500" }, { status: "accepted", cost: 250 }]).total, 750); assert.equal(itemLabel({ procedure: "Root canal", tooth: 36 }), "Dental: Root canal (tooth 36)"); assert.equal(itemLabel({ procedure: "Whitening" }), "Dental: Whitening");
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(q, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function clinic(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "De", admin_last_name: "Ntal" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500044" } });
  return { h, token, patient: p.data.patient?.patient_id ?? p.data.data?.patient_id };
}
const A = await clinic("Dental Clinic A", "da@example.test"), B = await clinic("Dental Clinic B", "db@example.test");
const clerk = jwt.sign({ id: 9, hospital_id: A.h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
const D = "/api/dental", call = (m, p, body, t = A.token) => api(m, `${D}${p}`, { token: t, body });

test("DN-02 server: chart, plan, visit completes plan and updates chart", async () => {
  assert.equal((await api("GET", `${D}/options`)).status, 401); assert.equal((await call("GET", "/options", undefined, clerk)).status, 403);
  assert.equal((await call("GET", `/patient/${B.patient}`)).status, 404, "other clinic's patient");
  assert.equal((await call("PUT", `/patient/${A.patient}/teeth`, { tooth: 99, condition: "caries" })).status, 400);
  for (const [t, c] of [[36, "caries"], [46, "extracted"], [11, "healthy"]]) assert.equal((await call("PUT", `/patient/${A.patient}/teeth`, { tooth: t, condition: c })).status, 200);
  await call("PUT", `/patient/${A.patient}/teeth`, { tooth: 11, condition: "fractured", note: "Sports injury" });
  const d0 = (await call("GET", `/patient/${A.patient}`)).data.data; assert.deepEqual(d0.teeth.map((t) => [t.tooth, t.condition]), [[11, "fractured"], [36, "caries"], [46, "extracted"]], "one row per tooth, updated in place"); assert.equal(d0.teeth[0].note, "Sports injury");
  const add = (b) => call("POST", `/patient/${A.patient}/plan`, b);
  assert.equal((await add({ procedure: "Root canal", tooth: 46 })).status, 400, "tooth is gone"); assert.equal((await add({ procedure: "Filling" })).status, 400);
  const rct = (await add({ procedure: "Root canal", tooth: 36, cost: 6000 })).data.data.item_id, fill = (await add({ procedure: "Filling", tooth: 11, cost: 1200 })).data.data.item_id, scale = (await add({ procedure: "Scaling and polishing", cost: 800 })).data.data.item_id;
  const st = (id, status) => call("PUT", `/plan/${id}/status`, { status });
  assert.equal((await call("PUT", `/plan/${rct}/status`, { status: "done" })).status, 409, "done only through a visit"); assert.equal((await st(rct, "accepted")).status, 200); assert.equal((await st(scale, "accepted")).status, 200); assert.equal((await st(fill, "declined")).status, 200);
  assert.equal((await call("PUT", `/plan/${rct}/status`, { status: "accepted" }, B.token)).status, 404, "other clinic");
  assert.deepEqual((await call("GET", `/patient/${A.patient}`)).data.data.totals, { planned: 0, accepted: 6800, done: 0, declined: 1200, toDo: 6800 });
  assert.equal((await call("POST", `/patient/${A.patient}/visits`, { visit_date: "2026-12-01", done_item_ids: [fill] })).status, 409, "declined item cannot be done");
  assert.equal((await call("POST", `/patient/${A.patient}/visits`, { visit_date: "2026-12-01" })).status, 400);
  const v = await call("POST", `/patient/${A.patient}/visits`, { visit_date: "2026-12-01", complaint: "Pain lower left", findings: "Deep caries 36", procedure_notes: "RCT started", done_item_ids: [rct, scale], next_visit_on: "2026-12-15" }); assert.equal(v.status, 201, JSON.stringify(v.data)); assert.equal(v.data.chartUpdated, 1, "only the tooth procedure changes the chart");
  const d1 = (await call("GET", `/patient/${A.patient}`)).data.data; assert.equal(d1.teeth.find((t) => t.tooth === 36).condition, "root_canal"); assert.deepEqual(d1.plan.filter((p) => p.status === "done").map((p) => p.done_on), ["2026-12-01", "2026-12-01"]);
  assert.deepEqual([d1.totals.done, d1.totals.toDo], [6800, 0]); assert.equal(d1.visits.length, 1); assert.equal(d1.visits[0].next_visit_on, "2026-12-15");
  assert.equal((await call("POST", `/patient/${A.patient}/visits`, { visit_date: "2026-12-02", done_item_ids: [rct] })).status, 409, "already done");
  assert.equal((await st(fill, "planned")).status, 200, "a declined item can be offered again");
  await call("PUT", `/patient/${A.patient}/teeth`, { tooth: 46, condition: "extracted" }); assert.equal((await add({ procedure: "Implant", tooth: 46, cost: 30000 })).status, 201);
});

test("DN-03 server: billing makes one invoice, once", async () => {
  const P = A.patient, add = (b) => call("POST", `/patient/${P}/plan`, b), inv = (ids, tok = A.token) => call("POST", `/patient/${P}/invoice`, { item_ids: ids }, tok);
  const crown = (await add({ procedure: "Crown", tooth: 21, cost: 9000 })).data.data.item_id, whiten = (await add({ procedure: "Whitening", cost: 4000 })).data.data.item_id, free = (await add({ procedure: "Sealant", tooth: 16 })).data.data.item_id;
  const acc = (id) => call("PUT", `/plan/${id}/status`, { status: "accepted" });
  assert.equal((await inv([])).status, 409); assert.equal((await inv([crown])).status, 409, "offered, not accepted");
  await acc(crown); await acc(whiten); await acc(free);
  assert.equal((await inv([free])).status, 409, "no cost"); assert.equal((await inv([crown], B.token)).status, 404, "other clinic"); assert.equal((await inv([crown], clerk)).status, 403);
  const r = await inv([crown, whiten]); assert.equal(r.status, 201, JSON.stringify(r.data)); assert.equal(r.data.data.total, 13000); assert.match(r.data.data.invoice_number, /^INV-\d{6}-D\d{4}$/);
  const row = (await sql("SELECT total_amount, final_amount, is_paid, patient_id FROM billing_invoice WHERE id = $1", [r.data.data.invoice_id])).rows[0]; assert.deepEqual([Number(row.total_amount), Number(row.final_amount), row.is_paid, row.patient_id], [13000, 13000, false, P]);
  assert.equal((await sql("SELECT COUNT(*)::int AS n FROM billing_invoice_items WHERE invoice_id = $1", [r.data.data.invoice_id])).rows[0].n, 2);
  assert.equal((await inv([crown])).status, 409, "billed once"); assert.equal((await call("PUT", `/plan/${crown}/status`, { status: "declined" })).status, 409, "billed item is locked");
  const shown = (await call("GET", `/patient/${P}`)).data.data.plan.find((p) => p.item_id === crown); assert.equal(shown.invoice_number, r.data.data.invoice_number); assert.equal(shown.is_paid, false);
  const r2 = await inv([free].filter(() => false).concat([(await add({ procedure: "Filling", tooth: 22, cost: 700 })).data.data.item_id])); assert.equal(r2.status, 409, "that new one is only offered");
  assert.equal((await sql("SELECT COUNT(*)::int AS n FROM service_item_mapping WHERE service_type = 'Dental' AND service_name = 'Dental: Whitening'")).rows[0].n, 1, "service row made once");
});
