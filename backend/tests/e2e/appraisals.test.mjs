// Appraisals: rules, then the full flow through the real server: assign, self review, manager review, final, acknowledge.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { DEFAULT_CRITERIA, validateCycle, validateRatings, score, grade, validateGoals } from "../../utils/appraisal.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("AP-01 rules", () => {
  assert.match(validateCycle({ name: "x" }).error, /name/); assert.match(validateCycle({ name: "FY 26-27" }).error, /dates/); assert.match(validateCycle({ name: "FY 26-27", period_start: "2026-04-01", period_end: "2026-03-01" }).error, /after/);
  const ok = validateCycle({ name: "FY 26-27", period_start: "2026-04-01", period_end: "2027-03-31" }).value; assert.equal(ok.criteria.length, 5, "default criteria"); assert.equal(ok.criteria.reduce((a, c) => a + c.weight, 0), 100);
  const base = { name: "FY 26-27", period_start: "2026-04-01", period_end: "2027-03-31" };
  assert.match(validateCycle({ ...base, criteria: [{ name: "A", weight: 60 }, { name: "B", weight: 30 }] }).error, /add up to 100/); assert.match(validateCycle({ ...base, criteria: [{ name: "A", weight: 50 }, { name: "a", weight: 50 }] }).error, /twice/); assert.match(validateCycle({ ...base, criteria: [{ name: "", weight: 100 }] }).error, /name and a weight/);
  const c = [{ name: "A", weight: 60 }, { name: "B", weight: 40 }];
  assert.match(validateRatings(c, { A: 4 }).error, /"B"/); assert.match(validateRatings(c, { A: 6, B: 3 }).error, /"A"/); assert.match(validateRatings(c, { A: 3.5, B: 3 }).error, /"A"/); assert.deepEqual(validateRatings(c, { A: "5", B: 3 }).value, { A: 5, B: 3 });
  assert.equal(score(c, { A: 5, B: 3 }), 4.2); assert.equal(score(DEFAULT_CRITERIA, Object.fromEntries(DEFAULT_CRITERIA.map((x) => [x.name, 4]))), 4);
  assert.deepEqual([4.5, 4.49, 3.5, 2.5, 1.5, 1.4].map(grade), ["Outstanding", "Exceeds expectations", "Exceeds expectations", "Meets expectations", "Needs improvement", "Unsatisfactory"]);
  assert.deepEqual(validateGoals([{ text: " Train juniors ", done: true }, { text: "" }]).value, [{ text: "Train juniors", done: true }]);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return await c.query(t, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function clinic(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ap", admin_last_name: "Praise" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, admin = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [h])).rows[0].employee_id;
  const mk = async (first, role) => (await sql("INSERT INTO employees (hospital_id, first_name, last_name, role, address_id, contact_id) SELECT hospital_id, $2, 'Test', $3, address_id, contact_id FROM employees WHERE employee_id = $1 RETURNING employee_id", [admin, first, role])).rows[0].employee_id;
  const tok = (id, role) => jwt.sign({ id, hospital_id: h, role, name: "x" }, env.JWT_SECRET, { expiresIn: "1h" });
  const nurse = await mk("Nita", "nurse"), boss = await mk("Boss", "doctor"), other = await mk("Other", "nurse");
  return { h, admin, nurse, boss, other, hr: tok(admin, "admin"), nurseT: tok(nurse, "nurse"), bossT: tok(boss, "doctor"), otherT: tok(other, "nurse"), patientT: tok(5, "patient") };
}
const A = await clinic("Appraisal Clinic A", "pa@example.test"), B = await clinic("Appraisal Clinic B", "pb@example.test");
const P = "/api/appraisals", call = (m, p, body, t = A.hr) => api(m, `${P}${p}`, { token: t, body });
const rate = (n) => Object.fromEntries(DEFAULT_CRITERIA.map((c) => [c.name, n]));

test("AP-02 server: cycle, assignment, self review, manager review, final, acknowledge", async () => {
  assert.equal((await api("GET", `${P}/mine`)).status, 401); assert.equal((await call("GET", "/mine", undefined, A.patientT)).status, 403);
  assert.equal((await call("POST", "/cycles", { name: "FY 26-27", period_start: "2026-04-01", period_end: "2027-03-31" }, A.nurseT)).status, 403, "only HR creates cycles");
  const cy = (await call("POST", "/cycles", { name: "FY 26-27", period_start: "2026-04-01", period_end: "2027-03-31" })).data.data.cycle_id;
  assert.equal((await call("GET", "/cycles", undefined, B.hr)).data.data.length, 0, "other clinic");
  assert.equal((await call("POST", `/cycles/${cy}/assign`, { employee_ids: [A.nurse], reviewer_id: A.nurse })).status, 400, "no self review");
  assert.equal((await call("POST", `/cycles/${cy}/assign`, { employee_ids: [B.nurse], reviewer_id: A.boss })).status, 404, "other clinic's person");
  const asg = await call("POST", `/cycles/${cy}/assign`, { employee_ids: [A.nurse, A.other], reviewer_id: A.boss }); assert.equal(asg.data.added, 2);
  assert.equal((await call("POST", `/cycles/${cy}/assign`, { employee_ids: [A.nurse], reviewer_id: A.boss })).data.alreadyIn, 1);
  const mine = (await call("GET", "/mine", undefined, A.nurseT)).data.data; assert.equal(mine.length, 1); const id = mine[0].appraisal_id;
  assert.equal((await call("GET", `/${id}`, undefined, A.otherT)).status, 403, "colleague cannot open it");
  assert.equal((await call("PUT", `/${id}/self`, { goals: [], ratings: rate(4), submit: true }, A.otherT)).status, 403);
  assert.equal((await call("PUT", `/${id}/review`, { ratings: rate(3) }, A.bossT)).status, 409, "self review first");
  assert.equal((await call("PUT", `/${id}/self`, { goals: [{ text: "Train juniors" }], ratings: { "Teamwork": 5 }, comment: "draft" }, A.nurseT)).status, 200);
  assert.equal((await call("GET", "/mine", undefined, A.nurseT)).data.data[0].self_ratings.Teamwork, 5, "a draft keeps what is filled");
  assert.equal((await call("PUT", `/${id}/self`, { goals: [], ratings: { Teamwork: 5 }, submit: true }, A.nurseT)).status, 400, "all criteria to submit");
  assert.equal((await call("PUT", `/${id}/self`, { goals: [{ text: "Train juniors", done: true }], ratings: rate(5), comment: "Good year", submit: true }, A.nurseT)).status, 200);
  assert.equal((await call("PUT", `/${id}/self`, { goals: [], ratings: rate(1), submit: true }, A.nurseT)).status, 409, "locked after submit");
  assert.equal((await call("GET", "/to-review", undefined, A.bossT)).data.data.length, 2); assert.equal((await call("GET", "/to-review", undefined, A.otherT)).data.data.length, 0);
  assert.equal((await call("PUT", `/${id}/review`, { ratings: rate(4) }, A.otherT)).status, 403, "not the reviewer"); assert.equal((await call("PUT", `/${id}/review`, { ratings: { Teamwork: 4 } }, A.bossT)).status, 400);
  const rv = await call("PUT", `/${id}/review`, { ratings: rate(4), comment: "Reliable" }, A.bossT); assert.equal(rv.data.score, 4); assert.equal(rv.data.grade, "Exceeds expectations");
  const hidden = (await call("GET", "/mine", undefined, A.nurseT)).data.data[0]; assert.equal(hidden.mgr_ratings, null); assert.equal(hidden.score, null); assert.equal(hidden.mgr_comment, null, "result hidden until final");
  assert.equal((await call("GET", `/${id}`, undefined, A.bossT)).data.data.score, "4.00", "reviewer sees it");
  assert.equal((await call("PUT", `/${id}/finalize`, {}, A.bossT)).status, 403, "only HR finalises"); assert.equal((await call("PUT", `/${id}/acknowledge`, {}, A.nurseT)).status, 409, "not final yet");
  assert.equal((await call("PUT", `/${id}/finalize`, {})).status, 200);
  const fin = (await call("GET", "/mine", undefined, A.nurseT)).data.data[0]; assert.equal(fin.grade, "Exceeds expectations"); assert.equal(fin.mgr_comment, "Reliable"); assert.equal(fin.goals[0].done, true);
  assert.equal((await call("PUT", `/${id}/acknowledge`, { comment: "Thank you" }, A.bossT)).status, 403); assert.equal((await call("PUT", `/${id}/acknowledge`, { comment: "Thank you" }, A.nurseT)).status, 200); assert.equal((await call("PUT", `/${id}/acknowledge`, {}, A.nurseT)).status, 409);
  const sum = (await call("GET", `/cycles/${cy}/summary`)).data; assert.equal(sum.data.length, 2); assert.deepEqual(sum.bands, { "Exceeds expectations": 1 }); assert.equal((await call("GET", `/cycles/${cy}/summary`, undefined, A.nurseT)).status, 403);
  const cyc = (await call("GET", "/cycles")).data.data[0]; assert.deepEqual([cyc.people, cyc.finished], [2, 1]);
  assert.equal((await call("PUT", `/cycles/${cy}/close`, {})).status, 409, "one is unfinished"); assert.equal((await call("PUT", `/cycles/${cy}/close`, { force: true })).status, 200);
  assert.equal((await call("PUT", `/${id}/finalize`, {})).status, 409, "closed cycle"); assert.equal((await call("POST", `/cycles/${cy}/assign`, { employee_ids: [A.boss], reviewer_id: A.admin })).status, 409);
});
