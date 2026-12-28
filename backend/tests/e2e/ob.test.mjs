// OB-GYN: due date and weeks, entry rules, risk flags, then the real server (register, visits, delivery, access).
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { partograph, eddFromLmp, gestation, validatePregnancy, validateEntry, summarize, visitGapDays } from "../../utils/ob.js";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

test("OB-01 due date and weeks pregnant", () => {
  assert.equal(eddFromLmp("2026-01-01"), "2026-10-08", "last period + 280 days");
  assert.equal(eddFromLmp("2024-03-01"), "2024-12-06", "leap year");
  const g = gestation("2026-01-01", new Date("2026-03-12T10:00:00Z"));
  assert.equal(g.days, 70); assert.equal(g.text, "10w 0d"); assert.equal(g.trimester, 1);
  assert.equal(gestation("2026-01-01", new Date("2026-04-09T00:00:00Z")).trimester, 2);
  assert.equal(gestation("2026-01-01", new Date("2026-07-20T00:00:00Z")).trimester, 3);
  assert.deepEqual([20, 30, 36].map(visitGapDays), [28, 14, 7]);
});
test("OB-02 register and entry rules", () => {
  const t = new Date("2026-06-01T00:00:00Z"), ok = { lmp: "2026-03-01", gravida: 2, para: 1, abortions: 0, living: 1 };
  assert.equal(validatePregnancy(ok, t).value.edd, "2026-12-06");
  assert.equal(validatePregnancy({ ...ok, edd_override: "2026-12-01" }, t).value.edd_source, "scan");
  assert.match(validatePregnancy({ ...ok, lmp: "2026-09-01" }, t).error, /future/);
  assert.match(validatePregnancy({ ...ok, lmp: "2025-01-01" }, t).error, /42 weeks/);
  assert.match(validatePregnancy({ ...ok, gravida: 1, para: 1 }, t).error, /cannot be more/);
  assert.match(validatePregnancy({ ...ok, living: 3 }, t).error, /Living/);
  assert.match(validatePregnancy({ ...ok, blood_group: "Z+" }, t).error, /Blood group/);
  const v = { bp_sys: 118, bp_dia: 76, weight: 62, fundal_height: 24, fhr: 140, hb: 11.5, urine_protein: "nil" };
  assert.equal(validateEntry("visit", { details: v }).details.presentation, "not assessed");
  assert.match(validateEntry("visit", { details: { ...v, bp_dia: 130 } }).error, /blood pressure/);
  assert.match(validateEntry("visit", { details: { ...v, hb: 40 } }).error, /Haemoglobin/);
  assert.match(validateEntry("visit", { details: { ...v, urine_protein: "lots" } }).error, /protein/);
  assert.match(validateEntry("delivery", { details: { mode: "normal", date: "2026-12-01" } }).error, /sex/);
  assert.match(validateEntry("delivery", { details: { mode: "normal", date: "2026-12-01", baby_sex: "male", baby_weight: 12 } }).error, /Baby weight/);
  assert.match(validateEntry("vaccine", { details: { vaccine: "Magic" } }).error, /vaccine/);
  assert.match(validateEntry("scan", { details: {} }).error, /scan/);
});
test("OB-03 risk flags, next visit, vaccines", () => {
  const preg = { lmp: "2026-01-01", edd: "2026-10-08", status: "active", age: 36, previous_csection: true, blood_group: "O-", gravida: 2 };
  const visit = (at, d) => ({ kind: "visit", recorded_at: at, details: { weight: null, fundal_height: null, fhr: null, hb: null, urine_protein: "nil", movements: "normal", presentation: "cephalic", bp_sys: 118, bp_dia: 76, ...d } });
  const today = new Date("2026-08-20T00:00:00Z"); // 33w 0d
  const s = summarize(preg, [visit("2026-08-10T05:00:00Z", { bp_sys: 150, bp_dia: 95, urine_protein: "++", hb: 9.5, fhr: 100, fundal_height: 28, movements: "reduced" }), { kind: "vaccine", recorded_at: "2026-05-01T00:00:00Z", details: { vaccine: "Td/TT dose 1" } }], today);
  const text = s.flags.join("|");
  for (const re of [/35 or older/, /caesarean/, /Rh negative/, /pre-eclampsia/, /Anaemia \(Hb 9.5/, /heart rate 100/, /Fundal height 28/, /movements reduced/]) assert.match(text, re);
  assert.equal(s.ga.text, "33w 0d"); assert.equal(s.nextVisit, "2026-08-24", "2-weekly at 32 weeks from the last visit"); assert.equal(s.tdDoses, 1);
  assert.equal(summarize(preg, [visit("2026-08-10T05:00:00Z", { bp_sys: 165, bp_dia: 112 })], today).flags.some((f) => /Severe high/.test(f)), true);
  assert.equal(summarize({ ...preg, status: "delivered" }, [], today).nextVisit, null);
  assert.match(summarize(preg, [], new Date("2026-11-10T00:00:00Z")).flags.join("|"), /Past 41 weeks/);
  assert.equal(summarize({ ...preg, age: 28, previous_csection: false, blood_group: "O+" }, [visit("2026-08-10T05:00:00Z", { weight: 70 })], today).flags.length, 0);
});

test("OB-03b partograph: alert line at 1 cm an hour, action line 4 hours later", () => {
  const at = (h, cm) => ({ kind: "labour", recorded_at: new Date(Date.UTC(2026, 0, 1, h)).toISOString(), details: validateEntry("labour", { details: { dilatation: cm } }).details });
  assert.deepEqual(partograph([at(0, 3)]).points, [], "nothing is plotted before 4 cm");
  assert.equal(partograph([at(0, 5)]).points[0].x, 1, "the first reading sits on the alert line");
  assert.deepEqual(partograph([at(0, 4), at(4, 8)]).flags, [], "1 cm an hour is on the line, not past it");
  assert.match(partograph([at(0, 4), at(4, 6)]).flags[0], /alert line/);
  assert.match(partograph([at(0, 4), at(6, 5)]).flags[0], /action line/);
  assert.deepEqual(partograph([at(0, 4), at(9, 10)]).flags, [], "fully open: nothing left to warn about");
  assert.match(validateEntry("labour", { details: {} }).error, /at least/);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const mk = async (name, email) => {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: "E2e-Passw0rd!", admin_first_name: "Doc", admin_last_name: "Tor" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  return { token: (await api("POST", "/api/auth/login", { body: { email, password: "E2e-Passw0rd!" } })).data.token, id: made.data.data.hospital.id };
};
const A = await mk("Mother Clinic", "m1@example.test"), B = await mk("Other Clinic", "m2@example.test");
{ const f = new FormData(); f.append("file", new Blob(["first_name,last_name,phone\nAnita,Devi,9876500007\n"], { type: "text/csv" }), "p.csv");
  assert.equal((await fetch(`${BASE}/api/go-live/import-patients`, { method: "POST", headers: { authorization: `Bearer ${A.token}` }, body: f })).status, 200); }
const pid = (await api("GET", "/api/diabetes/patients?q=Anita", { token: A.token })).data.data[0].patient_id;
const recep = jwt.sign({ id: 5, hospital_id: A.id, role: "receptionist" }, env.JWT_SECRET, { expiresIn: "1h" });
const nurse = jwt.sign({ id: 6, hospital_id: A.id, role: "nurse", name: "Nurse N" }, env.JWT_SECRET, { expiresIn: "1h" });
const lmp = new Date(Date.now() - 200 * 864e5).toISOString().slice(0, 10);

test("OB-04 register, visits, delivery, closing, and who may see them", async () => {
  assert.equal((await api("GET", "/api/ob/forms")).status, 401);
  assert.equal((await api("GET", "/api/ob/active", { token: recep })).status, 403);
  const reg = await api("POST", `/api/ob/patient/${pid}/pregnancy`, { token: nurse, body: { lmp, gravida: 2, para: 1, abortions: 0, living: 1, blood_group: "B+" } });
  assert.equal(reg.status, 201, JSON.stringify(reg.data));
  const gid = reg.data.data.pregnancy_id;
  assert.equal((await api("POST", `/api/ob/patient/${pid}/pregnancy`, { token: A.token, body: { lmp, gravida: 2 } })).status, 409, "only one active pregnancy");
  assert.equal((await api("POST", `/api/ob/patient/${pid}/pregnancy`, { token: B.token, body: { lmp, gravida: 1 } })).status, 404, "other clinic");
  const rec = (token, body) => api("POST", `/api/ob/pregnancy/${gid}/record`, { token, body });
  assert.equal((await rec(nurse, { kind: "visit", details: { bp_sys: 150, bp_dia: 96, weight: 64, fundal_height: 28, fhr: 144, hb: 10.2, urine_protein: "+" } })).status, 201);
  assert.equal((await rec(nurse, { kind: "visit", details: { bp_sys: 150 } })).status, 400);
  assert.equal((await rec(B.token, { kind: "visit", details: { bp_sys: 120, bp_dia: 80 } })).status, 404);
  assert.equal((await rec(A.token, { kind: "vaccine", details: { vaccine: "Td/TT dose 1" } })).status, 201);
  assert.equal((await rec(A.token, { kind: "postnatal", details: { bp_sys: 120, bp_dia: 80 } })).status, 409, "delivery comes first");

  const act = (await api("GET", "/api/ob/active", { token: A.token })).data.data;
  assert.equal(act.length, 1); assert.equal(act[0].first_name, "Anita"); assert.match(act[0].weeks, /^28w/);
  assert.equal((await api("GET", "/api/ob/active", { token: B.token })).data.data.length, 0);

  const g = (await api("GET", `/api/ob/patient/${pid}`, { token: A.token })).data;
  assert.equal(g.summary.visitCount, 1); assert.equal(g.summary.tdDoses, 1); assert.match(g.summary.flags.join("|"), /High blood pressure/);
  assert.equal((await api("GET", `/api/ob/patient/${pid}`, { token: B.token })).status, 404);

  const hour = (n) => new Date(Date.now() - n * 36e5).toISOString();
  assert.equal((await rec(nurse, { kind: "labour", recordedAt: hour(7), details: { dilatation: 4, fhr: 140 } })).status, 201);
  assert.equal((await rec(nurse, { kind: "labour", recordedAt: hour(1), details: { dilatation: 5, fhr: 170, liquor: "meconium stained" } })).status, 201);
  const lab = (await api("GET", `/api/ob/patient/${pid}`, { token: A.token })).data.summary;
  assert.equal(lab.partograph.length, 2);
  for (const re of [/action line/, /heart rate in labour is 170/, /meconium/]) assert.match(lab.flags.join("|"), re);

  const del = await rec(A.token, { kind: "delivery", details: { mode: "caesarean", date: new Date().toISOString().slice(0, 10), baby_sex: "female", baby_weight: 3.1, apgar1: 8, apgar5: 9 } });
  assert.equal(del.status, 201, JSON.stringify(del.data));
  assert.equal((await api("GET", "/api/ob/active", { token: A.token })).data.data.length, 0, "delivered, no longer active");
  assert.equal((await rec(A.token, { kind: "visit", details: { bp_sys: 120, bp_dia: 80 } })).status, 409, "closed");
  assert.equal((await api("GET", "/api/ob/births", { token: A.token })).data.data[0].first_name, "Anita");
  assert.equal((await api("GET", "/api/ob/births", { token: B.token })).data.data.length, 0);
  assert.equal((await api("GET", "/api/ob/births", { token: recep })).status, 403);
  assert.match(await (await fetch(`${BASE}/api/ob/births.csv`, { headers: { authorization: `Bearer ${A.token}` } })).text(), /Anita Devi/);
  assert.equal((await rec(nurse, { kind: "postnatal", details: { bp_sys: 118, bp_dia: 76, bleeding: "normal" } })).status, 201);
  assert.equal((await api("DELETE", `/api/ob/record/${del.data.data.record_id}`, { token: nurse })).status, 403, "only the author or admin");
  assert.equal((await api("DELETE", `/api/ob/record/${del.data.data.record_id}`, { token: A.token })).status, 200);
  assert.equal((await api("GET", `/api/ob/patient/${pid}`, { token: A.token })).data.current.status, "active", "removing the delivery reopens it");
  assert.equal((await api("PATCH", `/api/ob/pregnancy/${gid}/close`, { token: A.token, body: { status: "bogus" } })).status, 400);
  assert.equal((await api("PATCH", `/api/ob/pregnancy/${gid}/close`, { token: A.token, body: { status: "miscarriage" } })).status, 200);
  assert.equal((await api("POST", `/api/ob/patient/${pid}/pregnancy`, { token: A.token, body: { lmp, gravida: 3, para: 1, abortions: 1, living: 1 } })).status, 201, "a new pregnancy can start after closing");
});
