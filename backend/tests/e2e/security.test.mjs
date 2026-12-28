// Hospital isolation, sort options, uploaded files and login limits.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { env, BASE, resetDb, startServer, api, adminToken } from "./harness.mjs";

let server;
const sql = async (text, values) => {
  const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href });
  await c.connect();
  try { return await c.query(text, values); } finally { await c.end(); }
};
const t = {}, id = {};
const password = "E2e-Passw0rd!";

before(async () => {
  await resetDb();
  server = await startServer();
  t.super = await adminToken();
  for (const h of ["a", "b"]) {
    const email = `${h}.admin@example.test`;
    const made = await api("POST", "/api/hospital-info", { token: t.super, body: { country_id: 1, hospital_name: `H ${h}`, email, password, admin_first_name: h, admin_last_name: "Admin" } });
    assert.equal(made.status, 201, JSON.stringify(made.data));
    id[h] = made.data.data.hospital.id;
    t[h] = (await api("POST", "/api/auth/login", { body: { email, password } })).data.token;
  }
  // both hospitals have the library: category names repeat across hospitals
  for (const h of ["a", "b"]) {
    const r = await api("POST", "/api/lab-test-master/import-standard", { token: t[h], body: { hospital_id: id[h] } });
    assert.equal(r.data.added + r.data.skipped, 16, JSON.stringify(r.data)); // a new clinic already has them
  }
  id.testB = (await api("GET", "/api/lab-test-master", { token: t.b })).data.data[0].test_id;
  const file = path.join(server.cwd, "uploads/lab_results/zz-security-test.txt");
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, "x");
  // as if hospital a had uploaded it
  await sql("INSERT INTO uploaded_files (name, hospital_id) VALUES ('lab_results/zz-security-test.txt', $1)", [id.a]);
}, { timeout: 600000 });
after(() => server?.stop());

test("SE-01 a hospital cannot read, change or delete another's record by ID", async () => {
  const url = `/api/lab-test-master/${id.testB}`;
  assert.equal((await api("GET", url, { token: t.a })).status, 404);
  assert.equal((await api("PUT", url, { token: t.a, body: { test_name: "taken", parameters: [] } })).status, 404);
  assert.equal((await api("DELETE", url, { token: t.a })).status, 404);
  const still = await api("GET", url, { token: t.b });
  assert.equal(still.status, 200);
  assert.notEqual(still.data.data.test_name, "taken");
});

test("SE-02 own records still work, and the super admin sees all", async () => {
  assert.equal((await api("GET", `/api/lab-test-master/${id.testB}`, { token: t.super })).status, 200);
  const mine = await api("GET", "/api/lab-test-master", { token: t.a });
  assert.deepEqual([...new Set(mine.data.data.map((x) => x.hospital_id))], [id.a]);
});

test("SE-03 requests at the same time do not borrow each other's hospital", async () => {
  const seen = await Promise.all(Array.from({ length: 40 }, async (_, i) => {
    const h = i % 2 ? "a" : "b";
    const r = await api("GET", "/api/lab-test-master", { token: t[h] });
    return r.data.data.every((x) => x.hospital_id === id[h]);
  }));
  assert.ok(seen.every(Boolean));
});

test("SE-04 sort options cannot carry SQL", async () => {
  const bad = encodeURIComponent("created_at, (SELECT 1 FROM pg_sleep(3))");
  for (const q of [`sort_by=${bad}`, `sort_order=${bad}`, "sort_by=no%20such"]) {
    assert.equal((await api("GET", `/api/tasks?${q}`, { token: t.a })).status, 200, q);
  }
});

test("SE-05 uploaded files need a login, by header or cookie", async () => {
  const url = `${BASE}/uploads/lab_results/zz-security-test.txt`;
  assert.equal((await fetch(url)).status, 401);
  assert.equal((await fetch(url, { headers: { authorization: `Bearer ${t.a}` } })).status, 200);
  const cookie = (await fetch(`${BASE}/api/lab-test-master`, { headers: { authorization: `Bearer ${t.a}` } })).headers.get("set-cookie");
  assert.match(cookie, /HttpOnly/);
  assert.equal((await fetch(url, { headers: { cookie: cookie.split(";")[0] } })).status, 200);
});

test("SE-06 wrong passwords are limited", async () => {
  const codes = [];
  for (let i = 0; i < 12; i++) codes.push((await api("POST", "/api/auth/login", { body: { email: "a.admin@example.test", password: "wrong" } })).status);
  assert.deepEqual([codes[0], codes[9], codes[10], codes[11]], [401, 401, 429, 429]);
});

test("SE-07 two hospitals can use the same numbers and codes", async () => {
  const url = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
  const db = new pg.Client({ connectionString: url });
  await db.connect();
  try {
    const add = (sql, hospital) => db.query(sql, [hospital]);
    for (const sql of [
      "INSERT INTO specializations (hospital_id, name) VALUES ($1, 'Cardiology-x')",
      "INSERT INTO holidays (hospital_id, holiday_date, name) VALUES ($1, '2030-01-01', 'x')",
      "INSERT INTO tax_master (hospital_id, tax_code, tax_name, tax_percent, effective_from) VALUES ($1, 'T1', 'x', 5, '2030-01-01')",
    ]) {
      await add(sql, id.a);
      await add(sql, id.b);
    }
    await assert.rejects(add("INSERT INTO tax_master (hospital_id, tax_code, tax_name, tax_percent, effective_from) VALUES ($1, 'T1', 'x', 5, '2030-01-01')", id.a), /duplicate key/);
    const { rows } = await db.query("SELECT indexname FROM pg_indexes WHERE indexname = 'hxp_billing_invoice_invoice_number'");
    assert.equal(rows.length, 1);
  } finally {
    await db.end();
  }
});

test("SE-08 a file opens only for the hospital it belongs to", async () => {
  const get = (url, token) => fetch(`${BASE}${url}`, { headers: { authorization: `Bearer ${token}` } }).then((r) => r.status);
  const own = "/uploads/lab_results/zz-security-test.txt";
  assert.equal(await get(own, t.a), 200);
  assert.equal(await get(own, t.b), 404);
  assert.equal(await get(own, t.super), 200);

  // a file from before ownership was recorded: found through the record that points at it
  for (const name of ["zz-old.txt", "zz-orphan.txt"]) writeFileSync(path.join(server.cwd, "uploads/lab_results", name), "x");
  await sql("UPDATE employees SET photo_url = 'uploads/lab_results/zz-old.txt' WHERE hospital_id = $1", [id.b]);
  assert.equal(await get("/uploads/lab_results/zz-old.txt", t.b), 200);
  assert.equal(await get("/uploads/lab_results/zz-old.txt", t.a), 404);
  assert.equal(await get("/uploads/lab_results/zz-orphan.txt", t.a), 404);

  // the public logo folder is not a way round
  assert.notEqual(await get("/uploads/hospital/..%2Flab_results/zz-security-test.txt", t.b), 200);
});

test("SE-09 an uploaded file is recorded for the uploader's hospital", async () => {
  const form = new FormData();
  form.append("file", new Blob(["x"], { type: "image/png" }), "zz.png");
  const r = await fetch(`${BASE}/api/customization/print-templates/upload-asset`, { method: "POST", headers: { authorization: `Bearer ${t.a}` }, body: form });
  const { rows } = await sql("SELECT name, hospital_id FROM uploaded_files WHERE name LIKE 'customization/%'");
  assert.deepEqual(rows.map((x) => x.hospital_id), [id.a], String(r.status));
});
