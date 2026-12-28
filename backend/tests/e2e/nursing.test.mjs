// Nursing: NEWS2 score, medicine round slots, entry rules, then the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { news2, validateVitals, validateOrder, slots, slotStatus, validateDose, allergyWarning, validateCarePlan } from "../../utils/nursing.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

const normal = { rr: 16, spo2: 98, oxygen: false, sbp: 120, pulse: 70, consciousness: "alert", temp: 36.8 };
test("NS-01 NEWS2 early warning score and escalation", () => {
  assert.equal(news2(normal).score, 0); assert.equal(news2(normal).level, "low");
  const sick = news2({ rr: 26, spo2: 90, oxygen: true, sbp: 85, pulse: 135, consciousness: "confusion", temp: 39.5 });
  assert.equal(sick.score, 3 + 3 + 2 + 3 + 3 + 3 + 2); assert.equal(sick.level, "high"); assert.match(sick.action, /Emergency/);
  const mid = news2({ ...normal, rr: 22, pulse: 115, temp: 38.5 }); // 2 + 2 + 1
  assert.equal(mid.score, 5); assert.equal(mid.level, "medium");
  const one3 = news2({ ...normal, sbp: 88 }); assert.equal(one3.score, 3); assert.equal(one3.level, "low-medium");
  for (const [rr, pts] of [[8, 3], [9, 1], [11, 1], [12, 0], [20, 0], [21, 2], [24, 2], [25, 3]]) assert.equal(news2({ ...normal, rr }).parts.rr, pts, `rr ${rr}`);
  for (const [spo2, pts] of [[91, 3], [92, 2], [93, 2], [94, 1], [95, 1], [96, 0]]) assert.equal(news2({ ...normal, spo2 }).parts.spo2, pts, `spo2 ${spo2}`);
  for (const [sbp, pts] of [[90, 3], [91, 2], [100, 2], [101, 1], [110, 1], [111, 0], [219, 0], [220, 3]]) assert.equal(news2({ ...normal, sbp }).parts.sbp, pts, `sbp ${sbp}`);
  for (const [temp, pts] of [[35.0, 3], [35.1, 1], [36.0, 1], [36.1, 0], [38.0, 0], [38.1, 1], [39.0, 1], [39.1, 2]]) assert.equal(news2({ ...normal, temp }).parts.temp, pts, `temp ${temp}`);
  assert.equal(news2({ ...normal, pulse: 40 }).parts.pulse, 3); assert.equal(news2({ ...normal, pulse: 131 }).parts.pulse, 3); assert.equal(news2({ ...normal, consciousness: "pain" }).parts.consciousness, 3);
});
test("NS-02 vitals, order, dose and care plan rules", () => {
  const v = { temperature: 37, sbp: 120, dbp: 80, pulse: 72, rr: 16, spo2: 98 };
  assert.equal(validateVitals(v).value.consciousness, "alert");
  assert.match(validateVitals({ ...v, spo2: "" }).error, /early warning/); assert.match(validateVitals({ ...v, dbp: 130 }).error, /higher than the bottom/);
  assert.match(validateVitals({ ...v, temperature: 60 }).error, /Temperature/); assert.match(validateVitals({ ...v, consciousness: "asleep" }).error, /alert/);
  const o = { medicine: "Ceftriaxone", dose: "1 g", route: "IV", times: ["20:00", "08:00", "08:00"], start_date: "2026-12-25" };
  assert.deepEqual(validateOrder(o).value.times, ["08:00", "20:00"], "sorted, no repeats");
  assert.match(validateOrder({ ...o, times: ["8am"] }).error, /dose times/); assert.match(validateOrder({ ...o, times: [] }).error, /dose times/);
  assert.equal(validateOrder({ ...o, times: [], prn: true }).value.prn, true); assert.match(validateOrder({ ...o, route: "ear" }).error, /route/);
  assert.match(validateOrder({ ...o, end_date: "2026-12-01" }).error, /end date/);
  const ord = { ...validateOrder(o).value };
  const s = slots(ord, "2026-12-25", -330); assert.deepEqual(s.map((x) => x.at), ["2026-12-25T02:30:00.000Z", "2026-12-25T14:30:00.000Z"], "08:00 IST = 02:30 UTC");
  assert.equal(slots(ord, "2026-12-24", -330).length, 0, "before start"); assert.equal(slots({ ...ord, end_date: "2026-12-26" }, "2026-12-27", -330).length, 0, "after end");
  const now = new Date("2026-12-25T04:00:00Z"); // 09:30 IST
  assert.equal(slotStatus(s[0].at, null, now), "overdue"); assert.equal(slotStatus(s[1].at, null, now), "upcoming");
  assert.equal(slotStatus(s[1].at, null, new Date("2026-12-25T14:10:00Z")), "due"); assert.equal(slotStatus(s[0].at, { status: "given" }, now), "given");
  assert.match(validateDose({ status: "held" }, ord, -330).error, /reason/); assert.match(validateDose({ status: "given", scheduled_at: "2026-12-25T03:00:00Z" }, ord, -330, now).error, /not one of/);
  assert.match(validateDose({ status: "given", scheduled_at: s[1].at }, ord, -330, now).error, /hour away/);
  assert.equal(validateDose({ status: "given", scheduled_at: s[0].at }, ord, -330, now).value.scheduled_at, s[0].at);
  assert.equal(validateDose({ status: "refused", reason: "Patient declined", scheduled_at: s[0].at }, ord, -330, now).value.reason, "Patient declined");
  const prn = { ...ord, prn: true, times: [] }; assert.equal(validateDose({ status: "given" }, prn, -330, now).value.scheduled_at, now.toISOString()); assert.match(validateDose({ status: "held", reason: "x" }, prn, -330, now).error, /only recorded when given/);
  assert.match(allergyWarning("Penicillin, sulfa", "Penicillin V 250"), /penicillin/i); assert.equal(allergyWarning("None", "Paracetamol"), null); assert.equal(allergyWarning(null, "Paracetamol"), null);
  assert.match(validateCarePlan({ problem: "Pain", goal: "" }).error, /goal/); assert.equal(validateCarePlan({ problem: "Pain", goal: "Score under 3", interventions: "Analgesia, reposition" }).value.problem, "Pain");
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
const A = await mk("Ward Clinic", "n1@example.test"), B = await mk("Other Clinic", "n2@example.test");
{ const f = new FormData(); f.append("file", new Blob(["first_name,last_name,phone,allergies\nGita,Nair,9876500031,Penicillin\n"], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const pid = (await api("GET", "/api/diabetes/patients?q=Gita", { token: A.token })).data.data[0].patient_id;
const adm = (await sql("INSERT INTO admissions (hospital_id, patient_id, status) VALUES ($1,$2,'admitted') RETURNING admission_id", [A.id, pid])).rows[0].admission_id;
const old = (await sql("INSERT INTO admissions (hospital_id, patient_id, status) VALUES ($1,$2,'discharged') RETURNING admission_id", [A.id, pid])).rows[0].admission_id;
const nurse = jwt.sign({ id: 6, hospital_id: A.id, role: "nurse", name: "Nurse N" }, env.JWT_SECRET, { expiresIn: "1h" });
const recep = jwt.sign({ id: 5, hospital_id: A.id, role: "receptionist" }, env.JWT_SECRET, { expiresIn: "1h" });
const today = new Date(Date.now() + 330 * 60000).toISOString().slice(0, 10), TZ = -330;

test("NS-03 server: vitals score, medicine round, doses, care plans, access", async () => {
  assert.equal((await api("GET", "/api/nursing/ward")).status, 401); assert.equal((await api("GET", "/api/nursing/ward", { token: recep })).status, 403);
  const vit = (body, id = adm, token = nurse) => api("POST", `/api/nursing/admission/${id}/vitals`, { token, body });
  const ok = { temperature: 39.4, sbp: 88, dbp: 50, pulse: 118, rr: 23, spo2: 93, oxygen: true, consciousness: "alert" };
  const r = await vit(ok); assert.equal(r.status, 201, JSON.stringify(r.data)); assert.equal(r.data.data.news.score, 2 + 2 + 2 + 3 + 2 + 0 + 2); assert.equal(r.data.data.news.level, "high");
  assert.equal((await vit({ ...ok, spo2: "" })).status, 400); assert.equal((await vit(ok, old)).status, 409, "discharged"); assert.equal((await vit(ok, adm, B.token)).status, 404, "other clinic");

  let ward = (await api("GET", `/api/nursing/ward?tz=${TZ}`, { token: nurse })).data.data; assert.equal(ward.length, 1); assert.equal(ward[0].news.score, 13); assert.equal(ward[0].overdue, 0);
  assert.equal((await api("GET", "/api/nursing/ward", { token: B.token })).data.data.length, 0);

  const order = (body, token = nurse) => api("POST", `/api/nursing/admission/${adm}/orders`, { token, body });
  const earlier = `${String(Math.max(0, new Date(Date.now() + 330 * 60000).getUTCHours() - 3)).padStart(2, "0")}:00`; // three hours ago, local
  const o1 = await order({ medicine: "Penicillin V", dose: "250 mg", route: "oral", times: [earlier, "23:59"], start_date: today });
  assert.equal(o1.status, 201, JSON.stringify(o1.data)); assert.match(o1.data.warning, /Allergy/);
  assert.equal((await order({ medicine: "X", dose: "1", route: "oral", times: ["bad"], start_date: today })).status, 400);
  const o2 = await order({ medicine: "Paracetamol", dose: "650 mg", route: "oral", prn: true, start_date: today }); assert.equal(o2.status, 201); assert.equal(o2.data.warning, null);

  const sch = (await api("GET", `/api/nursing/admission/${adm}/schedule?tz=${TZ}&date=${today}`, { token: nurse })).data;
  assert.equal(sch.data.length, 2); assert.equal(sch.prn.length, 1);
  const first = sch.data.find((d) => d.time === earlier); assert.equal(first.status, "overdue"); assert.ok(["upcoming", "due"].includes(sch.data.find((d) => d.time === "23:59").status));
  ward = (await api("GET", `/api/nursing/ward?tz=${TZ}`, { token: nurse })).data.data; assert.equal(ward[0].overdue, 1, "the dose three hours ago is overdue");

  const dose = (id, body, token = nurse) => api("POST", `/api/nursing/orders/${id}/dose`, { token, body: { tz: TZ, ...body } });
  assert.equal((await dose(o1.data.data.order_id, { status: "held", scheduled_at: first.at })).status, 400, "reason needed");
  const g = await dose(o1.data.data.order_id, { status: "given", scheduled_at: first.at }); assert.equal(g.status, 201, JSON.stringify(g.data)); assert.match(g.data.warning, /Allergy/);
  assert.equal((await dose(o1.data.data.order_id, { status: "given", scheduled_at: first.at })).status, 409, "no double dose");
  assert.equal((await dose(o1.data.data.order_id, { status: "given", scheduled_at: "2026-01-01T00:00:00Z" })).status, 400);
  assert.equal((await dose(o1.data.data.order_id, { status: "given", scheduled_at: first.at }, B.token)).status, 404);
  assert.equal((await dose(o2.data.data.order_id, { status: "given" })).status, 201, "when-needed dose");
  const sch2 = (await api("GET", `/api/nursing/admission/${adm}/schedule?tz=${TZ}&date=${today}`, { token: nurse })).data;
  assert.equal(sch2.data.find((d) => d.time === earlier).status, "given"); assert.equal(sch2.data.find((d) => d.time === earlier).by, "Nurse N"); assert.ok(sch2.prn[0].last.given_at);

  assert.equal((await api("PATCH", `/api/nursing/orders/${o1.data.data.order_id}/stop`, { token: nurse })).status, 200);
  assert.equal((await dose(o1.data.data.order_id, { status: "given", scheduled_at: first.at })).status, 409, "stopped");
  assert.equal((await api("GET", `/api/nursing/admission/${adm}/schedule?tz=${TZ}&date=${today}`, { token: nurse })).data.data.length, 0);

  const plan = await api("POST", `/api/nursing/admission/${adm}/careplans`, { token: nurse, body: { problem: "Fever", goal: "Temperature under 38 in 24 hours", interventions: "Tepid sponging, paracetamol, 4-hourly temperature" } });
  assert.equal(plan.status, 201);
  assert.equal((await api("POST", `/api/nursing/admission/${adm}/careplans`, { token: nurse, body: { problem: "Fever" } })).status, 400);
  assert.equal((await api("PATCH", `/api/nursing/careplans/${plan.data.data.plan_id}`, { token: nurse, body: { status: "met" } })).status, 400, "needs an evaluation");
  assert.equal((await api("PATCH", `/api/nursing/careplans/${plan.data.data.plan_id}`, { token: nurse, body: { status: "met", evaluation: "Afebrile at 24 hours" } })).status, 200);
  assert.equal((await api("PATCH", `/api/nursing/careplans/${plan.data.data.plan_id}`, { token: B.token, body: { status: "cancelled", evaluation: "x" } })).status, 404);

  const full = (await api("GET", `/api/nursing/admission/${adm}`, { token: nurse })).data;
  assert.equal(full.vitals.length, 1); assert.equal(full.vitals[0].news.score, 13); assert.equal(full.plans[0].status, "met"); assert.equal(full.orders.length, 2);
  assert.equal((await api("GET", `/api/nursing/admission/${adm}`, { token: B.token })).status, 404);
  assert.equal((await api("DELETE", `/api/nursing/vitals/${full.vitals[0].vital_id}`, { token: jwt.sign({ id: 99, hospital_id: A.id, role: "nurse" }, env.JWT_SECRET) })).status, 403);
  assert.equal((await api("DELETE", `/api/nursing/vitals/${full.vitals[0].vital_id}`, { token: nurse })).status, 200);
});
