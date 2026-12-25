// Radiology flags: suggestion rules, sign-off flag, critical alert and who-was-told log, through the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import pg from "pg";
import { suggestFlag, validateFlag, validateInform, overdue } from "../../utils/radFlags.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("RF-01 suggestion and checks", () => {
  assert.equal(suggestFlag("Normal chest radiograph. No pneumothorax or effusion.").flag, "normal");
  assert.deepEqual(suggestFlag("Right apical pneumothorax, about 30%.").matched, ["pneumothorax"]); assert.equal(suggestFlag("Right apical pneumothorax").flag, "critical");
  assert.equal(suggestFlag("Healed old rib fracture. Otherwise clear.").flag, "abnormal"); assert.equal(suggestFlag("No fracture or dislocation.").flag, "normal");
  assert.equal(suggestFlag("Lungs clear, but cardiomegaly is present.").flag, "abnormal"); assert.equal(suggestFlag("Without evidence of pneumothorax, however a lesion is seen").flag, "abnormal", "negation only covers its own part");
  assert.equal(suggestFlag("Acute intracranial haemorrhage with midline shift").flag, "critical"); assert.equal(suggestFlag("", "Mass in the left lower lobe").flag, "abnormal");
  assert.equal(validateFlag({ flag: "critical", critical_finding: "Pneumothorax" }).value.finding, "Pneumothorax"); assert.match(validateFlag({ flag: "critical" }).error, /critical finding/);
  assert.match(validateFlag({ flag: "red" }).error, /normal, abnormal/); assert.equal(validateFlag({ flag: "normal" }).value.finding, null);
  assert.deepEqual(validateFlag({}, "Pneumothorax seen", "").value, { flag: "abnormal", finding: null, assumed: true }, "never critical on its own"); assert.equal(validateFlag({}, "Clear lungs", "").value.flag, "normal");
  assert.match(validateInform({ method: "phone" }).error, /who was told/); assert.match(validateInform({ informed_to: "Dr Rao", method: "pigeon" }).error, /how they were told/); assert.equal(validateInform({ informed_to: " Dr Rao ", method: "phone" }).value.informed_to, "Dr Rao");
  const now = new Date("2026-12-25T10:00:00Z"); assert.equal(overdue({ flagged_at: "2026-12-25T08:59:00Z" }, now), true); assert.equal(overdue({ flagged_at: "2026-12-25T09:30:00Z" }, now), false); assert.equal(overdue({ flagged_at: "2026-12-25T08:00:00Z", informed_at: "x" }, now), false);
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { return await c.query(t, v); } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
async function clinic(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Ra", admin_last_name: "Dio" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500088" } });
  const patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  const order = async (n) => (await sql("INSERT INTO investigation_orders (hospital_id, patient_id, test_type, test_name, priority) VALUES ($1,$2,'xray',$3,'routine') RETURNING order_id", [h, patient, n])).rows[0].order_id;
  return { h, token, order };
}
const A = await clinic("Flag Clinic A", "fa@example.test"), B = await clinic("Flag Clinic B", "fb@example.test");
const doc = jwt.sign({ id: 9, hospital_id: A.h, role: "doctor", name: "Dr Rao" }, env.JWT_SECRET, { expiresIn: "1h" });
const desk = jwt.sign({ id: 10, hospital_id: A.h, role: "receptionist" }, env.JWT_SECRET, { expiresIn: "1h" });
const RF = "/api/radiology-flags", RD = "/api/radiology";
const sign = (token, id, body) => api("PUT", `${RD}/${id}/report`, { token, body: { findings: "f", impression: "i", final: true, ...body } });

test("RF-02 server: sign-off flags, critical alert, told log, access", async () => {
  assert.equal((await api("GET", `${RF}/critical`)).status, 401); assert.equal((await api("GET", `${RF}/critical`, { token: desk })).status, 403);
  const s = (await api("POST", `${RF}/suggest`, { token: doc, body: { impression: "Large left pneumothorax" } })).data.data; assert.equal(s.flag, "critical");
  assert.ok((await api("GET", `${RF}/options`, { token: doc })).data.common.includes("Pneumothorax"));

  const o1 = await A.order("X-Ray Chest"), o2 = await A.order("X-Ray Knee"), o3 = await A.order("X-Ray Spine"), o4 = await A.order("CT Head");
  assert.equal((await sign(A.token, o1, { flag: "critical" })).status, 400, "critical needs a named finding");
  assert.equal((await sign(A.token, o1, { flag: "nope" })).status, 400);
  const r1 = await sign(A.token, o1, { impression: "Right pneumothorax", flag: "critical", critical_finding: "Pneumothorax" }); assert.equal(r1.status, 200, JSON.stringify(r1.data)); assert.equal(r1.data.flag, "critical");
  assert.equal((await sign(A.token, o2, { impression: "Old healed rib fracture" })).data.flag, "abnormal", "assumed from the text, never critical by itself");
  assert.equal((await sign(A.token, o3, { impression: "Normal study", flag: "normal" })).data.flag, "normal");
  const draft = await api("PUT", `${RD}/${o4}/report`, { token: A.token, body: { findings: "f", impression: "bleed", final: false, flag: "critical", critical_finding: "Bleed" } }); assert.equal(draft.status, 200);
  assert.equal((await api("GET", `${RF}/critical`, { token: doc })).data.data.length, 1, "a draft raises no alert");
  const row = (await sql("SELECT rad_flag, rad_flag_finding FROM investigation_orders WHERE order_id = $1", [o1])).rows[0]; assert.deepEqual(row, { rad_flag: "critical", rad_flag_finding: "Pneumothorax" });
  assert.equal((await sql("SELECT rad_flag FROM investigation_orders WHERE order_id = $1", [o4])).rows[0].rad_flag, null);
  assert.equal((await api("GET", `${RD}/${o1}`, { token: A.token })).data.data.rad_flag, "critical");

  const list = (await api("GET", `${RF}/critical`, { token: doc })).data; assert.equal(list.data[0].finding, "Pneumothorax"); assert.equal(list.data[0].patient, "Meena Rao"); assert.deepEqual(list.counts, { open: 1, overdue: 0 });
  assert.equal((await api("GET", `${RF}/critical`, { token: B.token })).data.data.length, 0, "other clinic");
  await sql("UPDATE radiology_critical_alerts SET flagged_at = NOW() - INTERVAL '2 hours' WHERE order_id = $1", [o1]);
  assert.equal((await api("GET", `${RF}/critical`, { token: doc })).data.counts.overdue, 1);

  const inf = (t, id, body) => api("POST", `${RF}/critical/${id}/inform`, { token: t, body });
  assert.equal((await inf(doc, o1, { method: "phone" })).status, 400); assert.equal((await inf(B.token, o1, { informed_to: "Dr X", method: "phone" })).status, 404, "other clinic");
  assert.equal((await inf(doc, o1, { informed_to: "Dr Rao, treating physician", method: "phone", note: "Chest drain advised" })).status, 200);
  assert.equal((await inf(doc, o1, { informed_to: "Dr Rao", method: "phone" })).status, 409, "closed");
  assert.equal((await api("GET", `${RF}/critical`, { token: doc })).data.data.length, 0, "closed alerts leave the open list");
  const all = (await api("GET", `${RF}/critical?status=all`, { token: doc })).data.data[0]; assert.equal(all.informedTo, "Dr Rao, treating physician"); assert.equal(all.informedBy, "Dr Rao"); assert.equal(all.method, "phone"); assert.equal(all.overdue, false);
});
