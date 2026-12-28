// Operation theatre: no double booking, safety gates before start and before signing, implant log, locked note, clinic isolation.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

let server;
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const password = "E2e-Passw0rd!";
const A = {}, B = {};
async function clinic(name, email, out) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password, admin_first_name: "Su", admin_last_name: "Rgeon" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  out.h = made.data.data.hospital.id;
  out.token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  out.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [out.h])).rows[0].employee_id;
  const p = await api("POST", "/api/patients", { token: out.token, body: { hospital_id: out.h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500077" } });
  out.patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
}
before(async () => {
  await resetDb();
  server = await startServer();
  await clinic("OT Clinic A", "ota@example.test", A);
  await clinic("OT Clinic B", "otb@example.test", B);
}, { timeout: 600000 });
after(() => { if (process.env.VF_LOG) console.log(server?.log.slice(-1500)); server?.stop(); });

const call = (t, method, path, body) => fetch(`${BASE}${path}`, { method, headers: { Authorization: `Bearer ${t.token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, body: body && JSON.stringify(body) })
  .then(async (r) => ({ status: r.status, data: await r.json().catch(() => null) }));
const at = (h, m = 0) => `2027-03-01T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00+05:30`;

test("OT-01 booking: no double booking of the theatre or the surgeon; a cancelled case frees the slot", async () => {
  A.t1 = (await call(A, "POST", "/api/ot/theatres", { name: "OT 1" })).data.data.theatre_id;
  A.t2 = (await call(A, "POST", "/api/ot/theatres", { name: "OT 2" })).data.data.theatre_id;
  const book = (theatre, from, to) => call(A, "POST", "/api/ot/cases", { patient_id: A.patient, theatre_id: theatre, surgeon_id: A.emp, procedure_name: "Appendectomy", scheduled_start: at(...from), scheduled_end: at(...to) });
  const first = await book(A.t1, [9], [11]);
  assert.equal(first.status, 201, JSON.stringify(first.data));
  A.case = first.data.data.case_id;
  assert.equal((await book(A.t1, [10], [12])).status, 409, "same theatre overlaps");
  const sameSurgeon = await book(A.t2, [10], [12]);
  assert.equal(sameSurgeon.status, 409, "same surgeon overlaps");
  assert.match(sameSurgeon.data.message, /surgeon/);
  assert.equal((await book(A.t1, [11], [12])).status, 201, "back to back is allowed");
  assert.equal((await call(A, "POST", "/api/ot/cases", { patient_id: A.patient, theatre_id: A.t1, surgeon_id: A.emp, procedure_name: "x", scheduled_start: at(14), scheduled_end: at(13) })).status, 400, "end before start");
  assert.equal((await call(A, "POST", `/api/ot/cases/${A.case}/cancel`, { reason: "Patient unwell" })).status, 200);
  assert.equal((await book(A.t1, [10], [10, 30])).status, 201, "cancelled case frees the slot");
  const day = await call(A, "GET", "/api/ot/cases?date=2027-03-01");
  assert.equal(day.data.data.length, 3);
  assert.equal(day.data.data[0].patient_name, "Meena Rao");
});

test("OT-02 safety gates, implant log and the locked signed note", async () => {
  const c = (await call(A, "POST", "/api/ot/cases", { patient_id: A.patient, theatre_id: A.t2, surgeon_id: A.emp, procedure_name: "Knee replacement", scheduled_start: at(15), scheduled_end: at(18) })).data.data.case_id;
  const url = (p) => `/api/ot/cases/${c}${p}`;
  assert.equal((await call(A, "POST", url("/start"))).status, 409, "no consent");
  assert.equal((await call(A, "PUT", url(""), { consent_surgery: true, anaesthesia_type: "Spinal", preop: { fasting: true, allergies_checked: true } })).status, 200);
  assert.equal((await call(A, "POST", url("/start"))).status, 409, "anaesthesia consent missing");
  assert.equal((await call(A, "PUT", url(""), { consent_anaesthesia: true })).status, 200);
  assert.equal((await call(A, "POST", url("/start"))).status, 409, "WHO sign in missing");
  assert.equal((await call(A, "POST", url("/who/sign_in"))).status, 200);
  assert.equal((await call(A, "POST", url("/who/lunch"))).status, 400);
  assert.equal((await call(A, "POST", url("/start"))).status, 200);
  assert.equal((await call(A, "POST", url("/complete"))).status, 409, "time out and sign out missing");
  await call(A, "POST", url("/who/time_out")); await call(A, "POST", url("/who/sign_out"));
  assert.equal((await call(A, "POST", url("/complete"))).status, 409, "no operation note");
  assert.equal((await call(A, "POST", url("/implants"), { name: "Knee prosthesis" })).status, 400, "implant needs a batch or serial number");
  assert.equal((await call(A, "POST", url("/implants"), { name: "Knee prosthesis", manufacturer: "Acme Ortho", size: "4", batch_no: "B-7781", serial_no: "SN-1" })).status, 201);
  await call(A, "PUT", url(""), { procedure_done: "Total knee replacement, right", findings: "Severe arthritis", blood_loss_ml: 300, postop_instructions: "Physio day 1" });
  assert.equal((await call(A, "POST", url("/complete"))).status, 409, "counts missing");
  await call(A, "PUT", url(""), { swab_count_ok: true, instrument_count_ok: true });
  assert.equal((await call(A, "POST", url("/complete"))).status, 200);
  const done = (await call(A, "GET", url(""))).data.data;
  assert.equal(done.status, "Completed");
  assert.equal(done.implants.length, 1);
  assert.equal(done.implants[0].batch_no, "B-7781");
  assert.ok(done.signed_by_name && done.signed_at);
  assert.equal((await call(A, "PUT", url(""), { findings: "changed" })).status, 409, "signed note is locked");
  assert.equal((await call(A, "POST", url("/implants"), { name: "Screw", batch_no: "9" })).status, 409, "no implants after signing");
});

test("OT-03 another clinic cannot see the cases or theatres", async () => {
  assert.equal((await call(B, "GET", `/api/ot/cases/${A.case}`)).status, 404);
  assert.equal((await call(B, "GET", "/api/ot/cases")).data.data.length, 0);
  assert.equal((await call(B, "GET", "/api/ot/theatres")).data.data.length, 0);
  assert.equal((await call(B, "POST", `/api/ot/cases/${A.case}/cancel`)).status, 404);
});
