// Surgery orders -> fitness -> booking -> theatre -> recovery -> billing, plus the rules around them and hospital separation.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";
import { aldrete, charges, canLeaveRecovery } from "../../utils/surgery.js";

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (q, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(q, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function hosp(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ad", admin_last_name: "Min" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const hid = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: hid, FirstName: "Asha", LastName: "Rao", Gender: "Female", DateOfBirth: "1980-01-01", PhoneNumber: "9876543210" } });
  const patient_id = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  assert.ok(patient_id, "patient " + JSON.stringify(p.data).slice(0, 200));
  const emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [hid])).rows[0].employee_id;
  return { token, patient_id, emp };
}
const A = await hosp("Surgery A", "sa@example.test"), B = await hosp("Surgery B", "sb@example.test");
const S = (T, m, p, body) => api(m, `/api/surgery${p}`, { token: T.token, body });
const when = (h, d = 0) => new Date(Date.now() + d * 864e5 + h * 36e5).toISOString();

test("SO-01 rules: Aldrete, recovery exit, charges", () => {
  assert.equal(aldrete({ activity: 2, respiration: 2, circulation: 2, consciousness: 2, colour: 1 }).ready, true);
  assert.equal(aldrete({ activity: 1, respiration: 1, circulation: 2, consciousness: 2, colour: 2 }).ready, false);
  assert.ok(aldrete({ activity: 3 }).error);
  assert.ok(canLeaveRecovery([{ score: 6, ready: false }], "").error);
  assert.ok(canLeaveRecovery([{ score: 6, ready: false }], "Sent to ICU on ventilator").ok);
  // 70 minutes -> 1.25 h at 1000 = 1250, plus 2 h of a 300/h machine
  const c = charges({ started_at: "2026-01-01T10:00:00Z", ended_at: "2026-01-01T11:10:00Z" }, 1000, [{ name: "C-arm", hours: 2, rate: 300 }]);
  assert.deepEqual([c.hours, c.theatre, c.equipment, c.total], [1.25, 1250, 600, 1850]);
});

test("SO-02 the whole path", async () => {
  const o = await S(A, "POST", "/orders", { patient_id: A.patient_id, procedure_name: "Lap cholecystectomy", priority: "Elective", planned_date: when(0, 2).slice(0, 10), est_duration_min: 90 });
  assert.equal(o.status, 201, JSON.stringify(o.data)); const oid = o.data.data.order_id;
  assert.equal((await S(A, "POST", "/orders", { patient_id: A.patient_id })).status, 400);
  // cannot book before the fitness check
  const th = (await api("POST", "/api/ot/theatres", { token: A.token, body: { name: "OT 1" } })).data.data.theatre_id;
  const slot = { theatre_id: th, surgeon_id: A.emp, scheduled_start: when(48), scheduled_end: when(50) };
  assert.equal((await S(A, "POST", `/orders/${oid}/schedule`, slot)).status, 409);
  // unfit needs a reason, then blocks booking
  assert.equal((await S(A, "PUT", `/orders/${oid}/fitness`, { asa_grade: 3, decision: "Unfit, defer" })).status, 400);
  assert.equal((await S(A, "PUT", `/orders/${oid}/fitness`, { asa_grade: 3, decision: "Unfit, defer", conditions: "Chest infection" })).status, 200);
  assert.equal((await S(A, "POST", `/orders/${oid}/schedule`, slot)).status, 409);
  assert.equal((await S(A, "PUT", `/orders/${oid}/fitness`, { asa_grade: 2, mallampati: 2, decision: "Fit" })).status, 200);
  assert.equal((await S(A, "POST", `/orders/${oid}/vitals`, { bp_sys: 80, bp_dia: 90 })).status, 400);
  assert.equal((await S(A, "POST", `/orders/${oid}/vitals`, { bp_sys: 120, bp_dia: 80, pulse: 72, spo2: 98, weight: 60 })).status, 201);
  const sch = await S(A, "POST", `/orders/${oid}/schedule`, slot); assert.equal(sch.status, 201, JSON.stringify(sch.data));
  const caseId = sch.data.data.case_id;
  assert.equal((await S(A, "POST", `/orders/${oid}/schedule`, slot)).status, 409, "no double booking of one order");
  const det = (await S(A, "GET", `/orders/${oid}`)).data.data;
  assert.equal(det.status, "Scheduled"); assert.equal(det.vitals.length, 1); assert.equal(det.fitness.decision, "Fit");
  // run the case through the existing OT endpoints
  const ot = (m, p, b) => api(m, `/api/ot${p}`, { token: A.token, body: b });
  await sql("UPDATE ot_cases SET started_at = NOW() - INTERVAL '70 minutes', status = 'In theatre', who = $2, procedure_done = 'Done', swab_count_ok = true, instrument_count_ok = true WHERE case_id = $1", [caseId, JSON.stringify({ sign_in: 1, time_out: 1, sign_out: 1 })]);
  assert.equal((await ot("POST", `/cases/${caseId}/complete`)).status, 200);
  // billing: nothing to bill without rates
  assert.equal((await S(A, "POST", `/cases/${caseId}/invoice`)).status, 409);
  assert.equal((await S(A, "PUT", `/theatres/${th}/rate`, { rate_per_hour: -1 })).status, 400);
  assert.equal((await S(A, "PUT", `/theatres/${th}/rate`, { rate_per_hour: 1000 })).status, 200);
  const eq = await S(A, "POST", "/equipment", { name: "C-arm", rate_per_hour: 300, theatre_id: th, next_service: when(0, 5).slice(0, 10) }); assert.equal(eq.status, 201);
  assert.equal((await S(A, "POST", `/cases/${caseId}/equipment`, { equipment_id: eq.data.data.equipment_id, hours: 0 })).status, 400);
  assert.equal((await S(A, "POST", `/cases/${caseId}/equipment`, { equipment_id: eq.data.data.equipment_id, hours: 2 })).status, 201);
  const res = (await S(A, "GET", "/resources")).data.data; assert.equal(res.equipment[0].service_due, true);
  const rec = (await S(A, "GET", "/reconciliation")).data; assert.equal(rec.data[0].state, "Not billed"); assert.equal(rec.data[0].should_bill, 1250 + 600);
  const inv = await S(A, "POST", `/cases/${caseId}/invoice`); assert.equal(inv.status, 201, JSON.stringify(inv.data)); assert.equal(inv.data.data.total, 1850);
  assert.equal((await S(A, "POST", `/cases/${caseId}/invoice`)).status, 409, "billed once");
  assert.equal((await S(A, "POST", `/cases/${caseId}/equipment`, { equipment_id: eq.data.data.equipment_id, hours: 1 })).status, 409, "no new charges after invoice");
  assert.equal((await S(A, "GET", "/reconciliation")).data.data[0].state, "Billed");
  // recovery
  assert.equal((await S(A, "POST", `/recovery/${caseId}/arrive`, { bay: "R1" })).status, 201);
  assert.equal((await S(A, "POST", `/recovery/${caseId}/arrive`, {})).status, 409);
  assert.equal((await S(A, "POST", `/recovery/${caseId}/discharge`, { to: "Ward" })).status, 409, "needs a score");
  await S(A, "POST", `/recovery/${caseId}/score`, { activity: 1, respiration: 1, circulation: 1, consciousness: 1, colour: 1 });
  assert.equal((await S(A, "POST", `/recovery/${caseId}/discharge`, { to: "Ward" })).status, 409, "score 5 is too low");
  await S(A, "POST", `/recovery/${caseId}/score`, { activity: 2, respiration: 2, circulation: 2, consciousness: 2, colour: 1 });
  assert.equal((await S(A, "POST", `/recovery/${caseId}/discharge`, { to: "Ward" })).status, 200);
  const a = (await S(A, "GET", "/analytics?range=30")).data.data;
  assert.equal(a.totals.completed, 1); assert.equal(a.today.in_recovery, 0); assert.ok(a.totals.avg_duration_min >= 69);
  // done orders are closed
  assert.equal((await S(A, "POST", `/orders/${oid}/cancel`, { reason: "x" })).status, 409);
});

test("SO-03 cancel releases the booking; hospitals are separate", async () => {
  const o = (await S(A, "POST", "/orders", { patient_id: A.patient_id, procedure_name: "Hernia repair", priority: "Emergency" })).data.data.order_id;
  const th = (await S(A, "GET", "/resources")).data.data.theatres[0].theatre_id;
  const sch = await S(A, "POST", `/orders/${o}/schedule`, { theatre_id: th, surgeon_id: A.emp, scheduled_start: when(72), scheduled_end: when(73) });
  assert.equal(sch.status, 201, "an emergency may be booked without a fitness check");
  assert.equal((await S(A, "POST", `/orders/${o}/cancel`, {})).status, 400);
  assert.equal((await S(A, "POST", `/orders/${o}/cancel`, { reason: "Patient declined" })).status, 200);
  assert.equal((await api("GET", `/api/ot/cases/${sch.data.data.case_id}`, { token: A.token })).data.data.status, "Cancelled");
  assert.equal((await S(B, "GET", `/orders/${o}`)).status, 404);
  assert.equal((await S(B, "GET", "/orders")).data.data.length, 0);
  assert.equal((await S(B, "POST", "/orders", { patient_id: A.patient_id, procedure_name: "X" })).status, 404, "B cannot order for A's patient");
  assert.equal((await S(B, "POST", `/orders/${o}/vitals`, { pulse: 70 })).status, 404);
  assert.equal((await S(B, "GET", "/resources")).data.data.equipment.length, 0);
});
