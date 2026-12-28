// Optical shop and Ayurveda pharmacy: rules and the real server.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import jwt from "jsonwebtoken";
import { validateRx, validateOrder, canMove, balance, followUps } from "../../utils/optical.js";
import { validateFormulation, plan, qcResult, QC_CHECKS } from "../../utils/ayurveda.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("OA-01 optical rules", () => {
  const ok = validateRx({ od: { sph: "-2.25", cyl: "-0.75", axis: 90 }, os: { sph: -2 }, pd: 62 }); assert.equal(ok.value.od.axis, 90); assert.equal(ok.value.os.axis, null);
  assert.match(validateRx({ od: { sph: -2.1 }, os: {} }).error, /steps of 0.25/); assert.match(validateRx({ od: { sph: -2, cyl: -1 }, os: {} }).error, /axis/);
  assert.match(validateRx({ od: {}, os: {} }).error, /at least one eye/); assert.match(validateRx({ od: { sph: 1 }, os: {}, pd: 90 }).error, /Pupil/); assert.match(validateRx({ od: { sph: 25 }, os: {} }).error, /between -20/);
  assert.match(validateOrder({ patient_id: 1 }).error, /lens type/);
  assert.equal(canMove("ordered", "at_lab"), true); assert.equal(canMove("ordered", "delivered"), false); assert.equal(canMove("delivered", "cancelled"), false);
  assert.equal(balance({ frame_price: 1500, lens_price: 1000, advance: 1000, paid_later: 0 }), 1500);
  const now = new Date("2026-12-25T00:00:00Z"), d = (n) => new Date(now.getTime() - n * 86400000).toISOString();
  assert.deepEqual(followUps([{ order_id: 1, status: "ready", ready_at: d(4) }, { order_id: 2, status: "ready", ready_at: d(1) }, { order_id: 3, status: "delivered", delivered_at: d(400) }, { order_id: 4, status: "delivered", delivered_at: d(30) }], now).map((f) => [f.order_id, f.kind]), [[1, "collect"], [3, "annual"]]);
});
test("OA-02 ayurveda rules", () => {
  assert.match(validateFormulation({ name: "A" }).error, /name/); assert.match(validateFormulation({ name: "Triphala", ingredients: [] }).error, /ingredient/);
  assert.match(validateFormulation({ name: "T", ingredients: [{ herb: "Amalaki", qty: 0 }] }).error, /name/); assert.match(validateFormulation({ name: "Triphala churna", ingredients: [{ herb: "Amalaki", qty: 0 }] }).error, /above zero/);
  assert.match(validateFormulation({ name: "Triphala churna", ingredients: [{ herb: "Amalaki", qty: 1 }, { herb: "amalaki", qty: 1 }] }).error, /twice/);
  const f = validateFormulation({ name: "Triphala churna", kind: "churna", ingredients: [{ herb: "Amalaki", qty: 100 }, { herb: "Haritaki", qty: 100 }] }).value;
  const p = plan(f, 2.5, [{ herb_id: 1, name: "amalaki", qty: 300 }, { herb_id: 2, name: "Haritaki", qty: 100 }]); assert.deepEqual(p.used.map((u) => u.need), [250, 250]); assert.deepEqual(p.short.map((s) => s.herb), ["Haritaki"]);
  assert.match(qcResult({}).error, /every quality check/); const all = Object.fromEntries(QC_CHECKS.map((c) => [c, true])); assert.equal(qcResult(all).value.passed, true); assert.equal(qcResult({ ...all, [QC_CHECKS[2]]: false }).value.passed, false);
});

await resetDb();
const server = await startServer();
after(() => { if (process.env.VF_LOG) console.log(server.log.slice(-1800)); server.stop(); });
const pw = "E2e-Passw0rd!";
async function clinic(name, email) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password: pw, admin_first_name: "Op", admin_last_name: "Ti" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  const h = made.data.data.hospital.id, token = (await api("POST", "/api/auth/login", { body: { email, password: pw } })).data.token;
  const p = await api("POST", "/api/patients", { token, body: { hospital_id: h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500055" } });
  return { h, token, patient: p.data.patient?.patient_id ?? p.data.data?.patient_id };
}
const A = await clinic("Optic Clinic A", "oa@example.test"), B = await clinic("Optic Clinic B", "ob@example.test");
const clerk = jwt.sign({ id: 9, hospital_id: A.h, role: "cleaner" }, env.JWT_SECRET, { expiresIn: "1h" });
const O = "/api/optical", Y = "/api/ayurveda";

test("OA-03 server: optical prescription, frame stock, order flow", async () => {
  assert.equal((await api("GET", `${O}/frames`)).status, 401); assert.equal((await api("GET", `${O}/frames`, { token: clerk })).status, 403);
  assert.equal((await api("POST", `${O}/patient/${A.patient}/prescriptions`, { token: A.token, body: { od: { sph: -2.1 }, os: {} } })).status, 400);
  assert.equal((await api("POST", `${O}/patient/${B.patient}/prescriptions`, { token: A.token, body: { od: { sph: -2 }, os: {} } })).status, 404, "other clinic's patient");
  const rx = (await api("POST", `${O}/patient/${A.patient}/prescriptions`, { token: A.token, body: { od: { sph: -2, cyl: -0.5, axis: 80 }, os: { sph: -1.75 }, pd: 63 } })).data.data.rx_id;
  assert.equal((await api("GET", `${O}/patient/${A.patient}/prescriptions`, { token: A.token })).data.data[0].rx.od.axis, 80);
  assert.equal((await api("POST", `${O}/frames`, { token: A.token, body: { sku: "RB-01", brand: "RayBan", price: 1500, qty: 1 } })).status, 201);
  assert.equal((await api("POST", `${O}/frames`, { token: A.token, body: { sku: "RB-01", brand: "RayBan", price: 1600, qty: 2 } })).data.data.qty, 3, "same code adds stock");
  const fr = (await api("GET", `${O}/frames`, { token: A.token })).data.data[0]; assert.equal(Number(fr.price), 1600); assert.equal((await api("GET", `${O}/frames`, { token: B.token })).data.data.length, 0);
  const ord = (body) => api("POST", `${O}/orders`, { token: A.token, body: { patient_id: A.patient, lens_type: "Single vision", lens_price: 900, advance: 500, ...body } });
  assert.equal((await ord({ prescription_id: 999 })).status, 404); assert.equal((await ord({ frame_id: 9999 })).status, 409, "no such frame");
  assert.equal((await ord({ frame_id: fr.frame_id, advance: 99999 })).status, 400); assert.equal((await api("GET", `${O}/frames`, { token: A.token })).data.data[0].qty, 3, "failed order keeps stock");
  const first = await ord({ frame_id: fr.frame_id, prescription_id: rx, advance: 1000 }); assert.equal(first.status, 201, JSON.stringify(first.data)); const o = first.data.data.order_id;
  assert.equal((await api("GET", `${O}/frames`, { token: A.token })).data.data[0].qty, 2);
  const row = (await api("GET", `${O}/orders`, { token: A.token })).data.data[0]; assert.equal(row.total, 2500); assert.equal(row.balance, 1500); assert.equal(row.patient, "Meena Rao");
  assert.equal((await api("GET", `${O}/orders`, { token: B.token })).data.data.length, 0);
  const mv = (id, status, extra = {}) => api("PUT", `${O}/orders/${id}/status`, { token: A.token, body: { status, ...extra } });
  assert.equal((await mv(o, "delivered")).status, 409, "must go through the lab"); assert.equal((await mv(o, "at_lab")).status, 200); assert.equal((await mv(o, "ready")).status, 200);
  assert.equal((await mv(o, "delivered")).status, 409, "balance due"); assert.equal((await mv(o, "delivered", { collect: true })).status, 200);
  const done = (await api("GET", `${O}/orders?status=delivered`, { token: A.token })).data.data[0]; assert.equal(done.balance, 0);
  assert.equal((await mv(o, "cancelled")).status, 409);
  const o2 = (await ord({ frame_id: fr.frame_id })).data.data.order_id; assert.equal((await api("GET", `${O}/frames`, { token: A.token })).data.data[0].qty, 1);
  assert.equal((await mv(o2, "cancelled")).status, 200); assert.equal((await api("GET", `${O}/frames`, { token: A.token })).data.data[0].qty, 2, "cancel puts the frame back");
  assert.equal((await api("GET", `${O}/followups`, { token: A.token })).data.data.length, 0);
});

test("OA-04 server: ayurveda formulation, herb stock, batch, quality check", async () => {
  const a = (m, p, body, t = A.token) => api(m, `${Y}${p}`, { token: t, body });
  assert.equal((await a("GET", "/herbs", undefined, clerk)).status, 403);
  assert.equal((await a("POST", "/formulations", { name: "Triphala churna", ingredients: [] })).status, 400);
  const f = (await a("POST", "/formulations", { name: "Triphala churna", kind: "churna", source: "Sharangadhara Samhita", ingredients: [{ herb: "Amalaki", qty: 100 }, { herb: "Haritaki", qty: 100 }, { herb: "Bibhitaki", qty: 100 }] })).data.data.formulation_id;
  assert.equal((await a("POST", "/formulations", { name: "triphala CHURNA", ingredients: [{ herb: "x", qty: 1 }] })).status, 409, "same name");
  assert.equal((await a("GET", "/formulations", undefined, B.token)).data.data.length, 0);
  await a("POST", "/herbs", { name: "Amalaki", qty: 500, reorder_level: 100 }); await a("POST", "/herbs", { name: "Haritaki", qty: 150 }); await a("POST", "/herbs", { name: "amalaki", qty: 100 });
  const herbs = (await a("GET", "/herbs")).data.data; assert.equal(herbs.length, 2, "same name adds"); assert.equal(Number(herbs.find((h) => h.name === "Amalaki").qty), 600);
  const bt = (body) => a("POST", "/batches", { formulation_id: f, ...body });
  assert.equal((await bt({ times: 0 })).status, 400); const short = await bt({ times: 2 }); assert.equal(short.status, 409); assert.match(short.data.message, /Haritaki.*Bibhitaki/s);
  assert.equal(Number((await a("GET", "/herbs")).data.data.find((h) => h.name === "Amalaki").qty), 600, "a refused batch takes nothing");
  await a("POST", "/herbs", { name: "Bibhitaki", qty: 300 });
  const b = (await bt({ times: 1.5 })).data.data; assert.match(b.batch_no, /^AY-\d{8}-001$/);
  const after = (await a("GET", "/herbs")).data.data; assert.deepEqual([after.find((h) => h.name === "Amalaki").qty, after.find((h) => h.name === "Haritaki").qty].map(Number), [450, 0]);
  const pass = Object.fromEntries(QC_CHECKS.map((c) => [c, true]));
  assert.equal((await a("PUT", `/batches/${b.batch_id}/qc`, { qc: {} })).status, 400); assert.equal((await a("PUT", `/batches/${b.batch_id}/qc`, { qc: pass })).status, 400, "needs the output");
  assert.equal((await a("PUT", `/batches/${b.batch_id}/qc`, { qc: pass, output_qty: 420 }, B.token)).status, 404, "other clinic");
  assert.equal((await a("PUT", `/batches/${b.batch_id}/qc`, { qc: pass, output_qty: 420 })).data.status, "released");
  assert.equal((await a("PUT", `/batches/${b.batch_id}/qc`, { qc: pass, output_qty: 1 })).status, 404, "already checked");
  await a("POST", "/herbs", { name: "Haritaki", qty: 200 }); const b2 = (await bt({ times: 1 })).data.data;
  assert.equal((await a("PUT", `/batches/${b2.batch_id}/qc`, { qc: { ...pass, [QC_CHECKS[1]]: false } })).data.status, "rejected");
  const list = (await a("GET", "/batches")).data.data; assert.deepEqual(list.map((x) => x.status), ["rejected", "released"]);
});
