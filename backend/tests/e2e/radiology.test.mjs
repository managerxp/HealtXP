// Radiology: worklist of X-ray/scan orders, image upload, report, sign-off lock, and who may open the images.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { makeDicom } from "./dicom.mjs";
import { env, resetDb, startServer, api, adminToken, BASE } from "./harness.mjs";

let server;
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const password = "E2e-Passw0rd!";
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const A = {}, B = {};

async function clinic(name, email, out) {
  const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: name, email, password, admin_first_name: "Ra", admin_last_name: "Dio" } });
  assert.equal(made.status, 201, JSON.stringify(made.data));
  out.h = made.data.data.hospital.id;
  out.token = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  out.emp = (await sql("SELECT employee_id FROM employees WHERE hospital_id = $1 LIMIT 1", [out.h])).rows[0].employee_id;
  const p = await api("POST", "/api/patients", { token: out.token, body: { hospital_id: out.h, FirstName: "Meena", LastName: "Rao", Gender: "Female", DateOfBirth: "1990-05-05", PhoneNumber: "9876500077" } });
  out.patient = p.data.patient?.patient_id ?? p.data.data?.patient_id;
  const order = (type, name) => sql("INSERT INTO investigation_orders (hospital_id, patient_id, test_type, test_name, priority, ordered_by) VALUES ($1,$2,$3,$4,'routine',$5) RETURNING order_id", [out.h, out.patient, type, name, out.emp]);
  out.xray = (await order("xray", "X-Ray Chest")).rows[0].order_id;
  out.lab = (await order("lab", "CBC")).rows[0].order_id;
}

before(async () => {
  await resetDb();
  server = await startServer();
  await clinic("Rad Clinic A", "rada@example.test", A);
  await clinic("Rad Clinic B", "radb@example.test", B);
}, { timeout: 600000 });
after(() => { if (process.env.VF_LOG) console.log(server?.log.slice(-1500)); server?.stop(); });

const call = (token, method, path, body) => fetch(`${BASE}${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...(body && !(body instanceof FormData) ? { "Content-Type": "application/json" } : {}) }, body: body instanceof FormData ? body : body && JSON.stringify(body) })
  .then(async (r) => ({ status: r.status, data: await r.json().catch(() => null) }));

test("RD-01 worklist shows scans only, upload moves it to in progress, signing locks it", async () => {
  const list = await call(A.token, "GET", "/api/radiology/worklist");
  assert.equal(list.status, 200, JSON.stringify(list.data));
  assert.deepEqual(list.data.data.map((o) => o.test_name), ["X-Ray Chest"], "lab orders are not radiology");
  assert.equal(list.data.data[0].patient_name, "Meena Rao");

  const form = new FormData();
  form.append("images", new Blob([png], { type: "image/png" }), "chest.png");
  const up = await call(A.token, "POST", `/api/radiology/${A.xray}/images`, form);
  assert.equal(up.status, 201, JSON.stringify(up.data));
  let one = (await call(A.token, "GET", `/api/radiology/${A.xray}`)).data.data;
  assert.equal(one.status, "in_progress");
  assert.equal(one.images.length, 1);
  A.url = one.images[0].file_url;

  const noImpression = await call(A.token, "PUT", `/api/radiology/${A.xray}/report`, { findings: "Clear lung fields", final: true });
  assert.equal(noImpression.status, 400, "cannot sign without an impression");
  assert.equal((await call(A.token, "PUT", `/api/radiology/${A.xray}/report`, { findings: "Clear lung fields", impression: "Normal chest" })).status, 200, "draft");
  assert.equal((await call(A.token, "PUT", `/api/radiology/${A.xray}/report`, { findings: "Clear lung fields", impression: "Normal chest", final: true })).status, 200, "sign");
  one = (await call(A.token, "GET", `/api/radiology/${A.xray}`)).data.data;
  assert.equal(one.status, "completed");
  assert.equal(one.impression, "Normal chest");
  assert.ok(one.reported_by_name && one.reported_at, "who and when");
  assert.equal((await call(A.token, "PUT", `/api/radiology/${A.xray}/report`, { impression: "Changed" })).status, 409, "signed report is locked");
  assert.equal((await call(A.token, "POST", `/api/radiology/${A.xray}/images`, form)).status, 409, "no more images after signing");
  assert.equal((await call(A.token, "GET", `/api/radiology/${A.lab}`)).status, 404, "a lab order is not opened here");
});

test("RD-02 only the same clinic can open the orders and the pictures", async () => {
  assert.ok(A.url, "image url");
  assert.equal((await call(A.token, "GET", A.url)).status, 200, "own clinic opens the image");
  assert.equal((await call(B.token, "GET", A.url)).status, 404, "another clinic cannot");
  assert.equal((await fetch(`${BASE}${A.url}`)).status, 401, "nobody signed out");
  assert.equal((await call(B.token, "GET", `/api/radiology/${A.xray}`)).status, 404, "another clinic cannot read the order");
  assert.equal((await call(B.token, "GET", "/api/radiology/worklist")).data.data.length, 1, "B sees only its own");
});

test("RD-03 a DICOM file can be attached and only that clinic opens it; other file types are refused", async () => {
  const dcm = makeDicom();
  assert.equal(dcm.subarray(128, 132).toString(), "DICM");
  const form = new FormData();
  form.append("images", new Blob([dcm], { type: "application/octet-stream" }), "scan.dcm");
  assert.equal((await call(B.token, "POST", `/api/radiology/${B.xray}/images`, form)).status, 201);
  const url = (await call(B.token, "GET", `/api/radiology/${B.xray}`)).data.data.images[0].file_url;
  assert.ok(url.endsWith(".dcm"), url);
  const got = await fetch(`${BASE}${url}`, { headers: { Authorization: `Bearer ${B.token}` } });
  assert.equal(got.status, 200);
  assert.equal((await got.arrayBuffer()).byteLength, dcm.length, "bytes are stored unchanged");
  assert.equal((await call(A.token, "GET", url)).status, 404, "another clinic cannot open it");
  const bad = new FormData();
  bad.append("images", new Blob(["MZ"], { type: "application/x-msdownload" }), "virus.exe");
  assert.equal((await call(B.token, "POST", `/api/radiology/${B.xray}/images`, bad)).status, 400, "other file types are refused");
});
