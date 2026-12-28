// Paediatrics: vaccine schedule, weight-based doses, growth flags, then the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { vaccinePlan, dose, validateEntry, summarize, ageText } from "../../utils/paeds.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

const T = new Date("2026-12-25T10:00:00Z");
test("PD-01 vaccine schedule: given, due, overdue, upcoming", () => {
  // born 2026-08-14: 133 days old
  const p = vaccinePlan("2026-08-14", [{ code: "bcg", date: "2026-08-14" }, { code: "opv1", date: "2026-09-26" }], T);
  const st = (c) => p.items.find((i) => i.code === c).status;
  assert.equal(st("bcg"), "given"); assert.equal(st("opv0"), "overdue", "birth doses missed");
  assert.equal(st("penta1"), "overdue", "6 weeks + 4 weeks grace has passed");
  assert.equal(st("penta3"), "overdue", "14 weeks = day 98, now day 133, past 98+28? no: 126 so overdue");
  assert.equal(st("mr1"), "upcoming", "9 months is day 270");
  assert.equal(p.items.find((i) => i.code === "penta1").dueDate, "2026-09-25");
  assert.equal(p.given, 2);
  const young = vaccinePlan("2026-12-20", [], T); // 5 days old
  assert.equal(young.items.find((i) => i.code === "bcg").status, "due", "birth doses are due in the first weeks");
  assert.equal(young.items.find((i) => i.code === "opv1").status, "upcoming");
  assert.equal(vaccinePlan("2026-11-20", [], T).items.find((i) => i.code === "opv1").status, "due", "35 days old: within 14 days of 6 weeks");
  assert.equal(ageText("2026-12-20", T), "5 days"); assert.equal(ageText("2026-08-14", T), "4 months"); assert.equal(ageText("2021-01-01", T), "5 years");
});
test("PD-02 weight-based doses with caps and age limits", () => {
  const d = dose({ drug: "paracetamol", weight: 10 }, T);
  assert.equal(d.perDoseMg, 150); assert.equal(d.perDayMg, 600); assert.equal(d.syrup[0].ml, 6, "150 mg of 125 mg/5ml = 6 ml"); assert.equal(d.syrup[1].ml, 3);
  const big = dose({ drug: "paracetamol", weight: 40 }, T); assert.equal(big.perDoseMg, 600);
  assert.equal(dose({ drug: "ibuprofen", weight: 40 }, T).perDoseMg, 400, "capped at 400 mg");
  assert.match(dose({ drug: "ibuprofen", weight: 5, dob: "2026-11-25" }, T).error, /not given before 3 months/);
  assert.equal(dose({ drug: "ibuprofen", weight: 8, dob: "2026-06-25" }, T).perDoseMg, 80);
  assert.equal(dose({ drug: "ondansetron", weight: 10 }, T).perDoseMg, 1.5);
  assert.match(dose({ drug: "paracetamol", weight: 1 }).error, /2 and 40/); assert.match(dose({ drug: "paracetamol", weight: 55 }).error, /adult/);
  assert.match(dose({ drug: "heroin", weight: 10 }).error, /Choose/);
});
test("PD-03 entries are checked", () => {
  assert.equal(validateEntry("growth", { details: { weight: 6.2, height: "", head: 40 } }).details.height, null);
  assert.match(validateEntry("growth", { details: {} }).error, /at least/);
  assert.match(validateEntry("growth", { details: { weight: 500 } }).error, /Weight/);
  assert.match(validateEntry("vaccine", { details: { code: "bcg", date: "2020-01-01" } }, "2026-01-01").error, /before the birth/);
  assert.match(validateEntry("vaccine", { details: { code: "bcg", date: "2999-01-01" } }, "2026-01-01").error, /future/);
  assert.match(validateEntry("vaccine", { details: { code: "nope", date: "2026-02-01" } }).error, /schedule/);
  const n = { admitted: "2026-08-14", reason: "Prematurity", birth_weight: 1.4, gestation_weeks: 31 };
  assert.equal(validateEntry("nicu", { details: n }).details.outcome, null, "still admitted");
  assert.equal(validateEntry("nicu", { details: { ...n, discharged: "2026-09-10" } }).details.outcome, "discharged home");
  assert.match(validateEntry("nicu", { details: { ...n, discharged: "2026-08-01" } }).error, /Discharge/);
  assert.match(validateEntry("nicu", { details: { ...n, gestation_weeks: 10 } }).error, /Gestation/);
});
test("PD-04 summary flags", () => {
  const g = (at, weight) => ({ kind: "growth", recorded_at: at, details: { weight, height: null, head: null } });
  const base = { dob: "2026-08-14" };
  const s = summarize(base, [g("2026-11-01T00:00:00Z", 6.0), g("2026-12-20T00:00:00Z", 5.6), { kind: "nicu", recorded_at: "2026-08-14T00:00:00Z", details: { birth_weight: 1.4, gestation_weeks: 31, discharged: null } }], T);
  const text = s.flags.join("|");
  assert.match(text, /Weight fell 7%/); assert.match(text, /Very low birth weight/); assert.match(text, /preterm at 31/); assert.match(text, /vaccines overdue/); assert.equal(s.inNicu, true);
  assert.match(summarize(base, [g("2026-10-01T00:00:00Z", 5.0), g("2026-12-20T00:00:00Z", 5.0)], T).flags.join("|"), /No weight gain/);
  assert.equal(summarize({ dob: "2010-01-01" }, [g("2026-10-01T00:00:00Z", 30), g("2026-12-20T00:00:00Z", 30)], T).flags.some((f) => /No weight gain/.test(f)), false, "only under 2 years");
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Kids Clinic", "k1@example.test"), B = await mk("Other Clinic", "k2@example.test");
const born = new Date(Date.now() - 150 * 864e5).toISOString().slice(0, 10);
{ const f = new FormData(); f.append("file", new Blob([`first_name,last_name,phone,date_of_birth\nBaby,Rao,9876500011,${born}\nAdult,Rao,9876500012,\n`], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const find = async (q) => (await api("GET", `/api/diabetes/patients?q=${q}`, { token: A.token })).data.data[0].patient_id;
const kid = await find("Baby"), adult = await find("Adult");
const recep = jwt.sign({ id: 5, hospital_id: A.id, role: "receptionist" }, env.JWT_SECRET, { expiresIn: "1h" });
const nurse = jwt.sign({ id: 6, hospital_id: A.id, role: "nurse", name: "Nurse N" }, env.JWT_SECRET, { expiresIn: "1h" });
const post = (token, id, body) => api("POST", `/api/paeds/patient/${id}`, { token, body });

test("PD-05 server: access, vaccines, growth, overdue list, dose route", async () => {
  assert.equal((await api("GET", "/api/paeds/forms")).status, 401);
  assert.equal((await api("GET", "/api/paeds/forms", { token: recep })).status, 403);
  const forms = (await api("GET", "/api/paeds/forms", { token: nurse })).data; assert.equal(forms.schedule.length, 27); assert.ok(forms.drugs.length >= 5);
  assert.equal((await api("POST", "/api/paeds/dose", { token: nurse, body: { drug: "paracetamol", weight: 10 } })).data.data.perDoseMg, 150);
  assert.equal((await api("POST", "/api/paeds/dose", { token: nurse, body: { drug: "paracetamol", weight: 0 } })).status, 400);

  const none = (await api("GET", `/api/paeds/patient/${adult}`, { token: A.token })).data; assert.equal(none.needsDob, true);
  assert.equal((await post(A.token, adult, { kind: "growth", details: { weight: 60 } })).status, 409, "needs a birth date");
  assert.equal((await post(nurse, kid, { kind: "growth", details: { weight: 6.5, height: 62 } })).status, 201);
  assert.equal((await post(B.token, kid, { kind: "growth", details: { weight: 6.5 } })).status, 404, "other clinic");
  assert.equal((await post(nurse, kid, { kind: "vaccine", details: { code: "bcg", date: born } })).status, 201);
  assert.equal((await post(nurse, kid, { kind: "vaccine", details: { code: "bcg", date: born } })).status, 409, "no double entry");

  const g = (await api("GET", `/api/paeds/patient/${kid}`, { token: A.token })).data;
  assert.equal(g.summary.vaccines.given, 1); assert.ok(g.summary.vaccines.overdue >= 5); assert.match(g.summary.flags.join("|"), /overdue/);
  const od = (await api("GET", "/api/paeds/overdue", { token: A.token })).data.data;
  assert.equal(od.length, 1); assert.equal(od[0].name, "Baby Rao"); assert.equal((await api("GET", "/api/paeds/overdue", { token: B.token })).data.data.length, 0);
  assert.equal((await api("GET", `/api/paeds/patient/${kid}`, { token: B.token })).status, 404);
  const id = g.records[0].record_id;
  assert.equal((await api("DELETE", `/api/paeds/record/${id}`, { token: nurse })).status, 200, "own entry");
  assert.equal((await api("DELETE", `/api/paeds/record/${id}`, { token: B.token })).status, 404);
});
