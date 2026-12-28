// IVF: rules, embryo flow, cryobank slots, two-person check, transfer, outcome.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { validateCycle, validateMonitor, monitorHints, validateRetrieval, validateEmbryo, validateLocation, checkWitness, validateTransfer, validateOutcome, canMove } from "../../utils/ivf.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("IV-01 rules", () => {
  assert.match(validateCycle({}).error, /cycle type/); assert.match(validateCycle({ cycle_type: "IVF" }).error, /start date/); assert.equal(validateCycle({ cycle_type: "ICSI", started_on: "2026-12-01" }).value.started_on, "2026-12-01");
  const m = validateMonitor({ day: 9, right: "18, 17 12", left: [19, 10], e2: 2100, endometrium: 9 }).value; assert.deepEqual(m.right, [18, 17, 12]);
  assert.match(validateMonitor({ day: 9, right: [50] }).error, /3 and 40/); assert.match(validateMonitor({ day: 0, right: [10] }).error, /1 and 40/); assert.match(validateMonitor({ day: 3 }).error, /at least/);
  assert.equal(monitorHints(m).lead, 3); assert.match(monitorHints(m).hints[0], /trigger/i); assert.equal(monitorHints({ right: [12], left: [], e2: 5200 }).hints.length, 1, "high E2 warns");
  assert.match(validateRetrieval({ retrieved: 5, mii: 6, fertilised: 3 }).error, /Mature/); assert.match(validateRetrieval({ retrieved: 5, mii: 4, fertilised: 9 }).error, /Fertilised/); assert.match(validateRetrieval({ retrieved: "x", mii: 1, fertilised: 1 }).error, /whole numbers/); assert.equal(validateRetrieval({ retrieved: 10, mii: 8, fertilised: 6 }).value.fertilised, 6);
  assert.equal(validateEmbryo({ label: "E1", day: 5, grade: "4aa" }).value.grade, "4AA"); assert.match(validateEmbryo({ label: "E1", day: 5, grade: "ZZ" }).error, /Grade/); assert.match(validateEmbryo({ label: "", day: 5 }).error, /label/); assert.match(validateEmbryo({ label: "E", day: 9 }).error, /day/);
  assert.match(validateLocation({ tank: "T1", canister: "C1" }).error, /straw/); assert.equal(validateLocation({ tank: "T1", canister: "C1", straw: "S2", position: "1" }).value.straw, "S2");
  assert.match(checkWitness(5, 5).error, /different/); assert.match(checkWitness(5, "").error, /Choose/); assert.equal(checkWitness(5, 6).value, 6);
  assert.match(validateTransfer({ embryo_ids: [1, 2, 3, 4] }).error, /At most 3/); assert.match(validateTransfer({}).error, /Choose/); assert.deepEqual(validateTransfer({ embryo_ids: [2, 2, 3] }).value.ids, [2, 3]);
  assert.equal(validateOutcome({ beta_hcg: 120, on: "2026-12-20" }).value.result, "positive"); assert.equal(validateOutcome({ beta_hcg: 2, on: "2026-12-20" }).value.result, "negative"); assert.equal(validateOutcome({ beta_hcg: 12, on: "2026-12-20" }).value.result, "repeat"); assert.match(validateOutcome({ on: "2026-12-20" }).error, /hCG/);
  assert.equal(canMove("culture", "frozen"), true); assert.equal(canMove("frozen", "transferred"), false); assert.equal(canMove("thawed", "frozen"), false); assert.equal(canMove("transferred", "discarded"), false);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function clinic(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Iv", admin_last_name: "Fa" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [h])).rows[0].employee_id;
  const mk = async (first) => (await sql("INSERT INTO employees (hospital_id, first_name, last_name, role, address_id, contact_id) SELECT hospital_id, $2, 'Emb', 'embryologist', address_id, contact_id FROM employees WHERE employee_id = $1 RETURNING employee_id", [emp, first])).rows[0].employee_id;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500066" } });
  return { h, token, emp, witness: await mk("Asha"), patient: p.data.patient?.patient_id ?? p.data.data?.patient_id };
}
const A = await clinic("IVF Clinic A", "ia@example.test"), B = await clinic("IVF Clinic B", "ib@example.test");
const clerk = jwt.sign({ id: 9, hospital_id: A.h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
const I = "/api/ivf", call = (m, p, body, t = A.token) => api(m, `${I}${p}`, { token: t, body });

test("IV-02 server: cycle, monitoring, retrieval, embryos, freeze with witness, slots, thaw, transfer, outcome", async () => {
  assert.equal((await api("GET", `${I}/cryobank`)).status, 401); assert.equal((await call("GET", "/cryobank", undefined, clerk)).status, 403);
  assert.equal((await call("POST", `/patient/${A.patient}/cycles`, { cycle_type: "IVF" })).status, 400); assert.equal((await call("POST", `/patient/${B.patient}/cycles`, { cycle_type: "IVF", started_on: "2026-12-01" })).status, 404, "other clinic's patient");
  const c = (await call("POST", `/patient/${A.patient}/cycles`, { cycle_type: "ICSI", started_on: "2026-12-01", partner_name: "R. Rao" })).data.data.cycle_id;
  const mon = await call("POST", `/cycles/${c}/monitor`, { day: 10, right: [18, 17], left: [18], e2: 2400, endometrium: 9 }); assert.equal(mon.status, 201); assert.match(mon.data.hints.hints[0], /trigger/i);
  assert.equal((await call("POST", `/cycles/${c}/retrieval`, { retrieved: 3, mii: 5, fertilised: 1 })).status, 400); assert.equal((await call("POST", `/cycles/${c}/retrieval`, { retrieved: 8, mii: 6, fertilised: 5 })).status, 201);
  const emb = async (label) => (await call("POST", `/cycles/${c}/embryos`, { label, day: 5, grade: "4AA" })).data.data.embryo_id;
  const e1 = await emb("E1"), e2 = await emb("E2"), e3 = await emb("E3"); assert.equal((await call("POST", `/cycles/${c}/embryos`, { label: "e1", day: 5 })).status, 409, "label reused");
  const loc = { tank: "T1", canister: "C1", straw: "S1", position: "1" };
  assert.equal((await call("PUT", `/embryos/${e1}/freeze`, { ...loc })).status, 400, "witness needed"); assert.equal((await call("PUT", `/embryos/${e1}/freeze`, { ...loc, witness_id: A.emp })).status, 400, "witness must be someone else");
  assert.equal((await call("PUT", `/embryos/${e1}/freeze`, { ...loc, witness_id: B.emp })).status, 404, "witness from another clinic");
  assert.equal((await call("PUT", `/embryos/${e1}/freeze`, { tank: "T1", witness_id: A.witness })).status, 400, "location needed");
  assert.equal((await call("PUT", `/embryos/${e1}/freeze`, { ...loc, witness_id: A.witness })).status, 200);
  assert.equal((await call("PUT", `/embryos/${e2}/freeze`, { ...loc, witness_id: A.witness })).status, 409, "slot taken");
  assert.equal((await call("PUT", `/embryos/${e2}/freeze`, { ...loc, position: "2", witness_id: A.witness })).status, 200);
  const bank = (await call("GET", "/cryobank")).data.data; assert.equal(bank.length, 2); assert.equal(bank[0].patient, "Meena Rao"); assert.equal((await call("GET", "/cryobank", undefined, B.token)).data.data.length, 0);
  assert.equal((await call("PUT", `/embryos/${e1}/freeze`, { ...loc, position: "9", witness_id: A.witness })).status, 409, "already frozen");
  assert.equal((await call("POST", `/cycles/${c}/transfer`, { embryo_ids: [e1], witness_id: A.witness })).status, 409, "frozen must be thawed first");
  assert.equal((await call("PUT", `/embryos/${e1}/thaw`, { witness_id: A.witness }, B.token)).status, 404, "other clinic");
  assert.equal((await call("PUT", `/embryos/${e1}/thaw`, { witness_id: A.witness })).status, 200);
  assert.equal((await call("GET", "/cryobank")).data.data.length, 1, "thawed leaves the bank, frees its slot");
  assert.equal((await call("PUT", `/embryos/${e3}/discard`, { witness_id: A.witness })).status, 400, "reason needed"); assert.equal((await call("PUT", `/embryos/${e3}/discard`, { reason: "Arrested development", witness_id: A.witness })).status, 200);
  assert.equal((await call("POST", `/cycles/${c}/transfer`, { embryo_ids: [e3], witness_id: A.witness })).status, 409, "discarded");
  assert.equal((await call("POST", `/cycles/${c}/transfer`, { embryo_ids: [e1], witness_id: A.emp })).status, 400, "witness must differ");
  assert.equal((await call("POST", `/cycles/${c}/transfer`, { embryo_ids: [e1], witness_id: A.witness, note: "Smooth" })).status, 200);
  assert.equal((await call("POST", `/cycles/${c}/transfer`, { embryo_ids: [e1], witness_id: A.witness })).status, 409, "already transferred");
  assert.equal((await call("POST", `/cycles/${c}/outcome`, { beta_hcg: 340, on: "2026-12-20", clinical: false })).status, 201);
  const d = (await call("GET", `/cycles/${c}`)).data.data;
  assert.deepEqual(d.embryos.map((x) => x.status), ["transferred", "frozen", "discarded"]); assert.deepEqual(d.events.map((x) => x.kind), ["monitor", "retrieval", "transfer", "outcome"]); assert.equal(d.events[3].details.result, "positive");
  assert.deepEqual(d.log.map((x) => x.action), ["created", "created", "created", "frozen", "frozen", "thawed", "discarded", "transferred"]); assert.equal(d.log[3].witness_name, "Asha Emb");
  assert.equal(d.banked.length, 0, "no frozen embryos from other cycles");
  assert.equal((await call("GET", `/cycles/${c}`, undefined, B.token)).status, 404);
  assert.equal((await call("PUT", `/cycles/${c}/status`, { status: "completed" })).status, 200); assert.equal((await call("POST", `/cycles/${c}/monitor`, { day: 1, e2: 50 })).status, 409, "closed");
});

test("IV-03 server: frozen embryo used in a later frozen-transfer cycle", async () => {
  const c1 = (await call("POST", `/patient/${A.patient}/cycles`, { cycle_type: "IVF", started_on: "2026-11-01" })).data.data.cycle_id;
  const e = (await call("POST", `/cycles/${c1}/embryos`, { label: "X1", day: 6, grade: "3BB" })).data.data.embryo_id;
  await call("PUT", `/embryos/${e}/freeze`, { tank: "T2", canister: "C1", straw: "S1", position: "1", witness_id: A.witness });
  const c2 = (await call("POST", `/patient/${A.patient}/cycles`, { cycle_type: "FET", started_on: "2026-12-10" })).data.data.cycle_id;
  assert.equal((await call("GET", `/cycles/${c2}`)).data.data.banked.map((b) => b.label).sort().join(), "E2,X1", "all this patient's frozen embryos from earlier cycles");
  assert.equal((await call("PUT", `/embryos/${e}/thaw`, { witness_id: A.witness })).status, 200);
  assert.equal((await call("POST", `/cycles/${c2}/transfer`, { embryo_ids: [e], witness_id: A.witness })).status, 200);
  const d = (await call("GET", `/cycles/${c2}`)).data.data; assert.equal(d.embryos.length, 1); assert.equal(d.embryos[0].label, "X1"); assert.equal(d.embryos[0].status, "transferred");
});
