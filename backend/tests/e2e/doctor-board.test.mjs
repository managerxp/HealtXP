// Doctors at the desk and in the patient login: photo, today's timings, in or out.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import jwt from "jsonwebtoken";
import pg from "pg";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

await resetDb();
const server = await startServer();
after(() => server.stop());
const uploads = `${server.cwd}/uploads`; // the test server keeps its uploads in its own folder
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const sql = async (t, v) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(t, v)).rows; } finally { await c.end(); } };
const pw = "E2e-Passw0rd!";
const made = await api("POST", "/api/hospital-info", { token: await adminToken(), body: { country_id: 1, hospital_name: "Board Clinic", email: "board@example.test", password: pw, admin_first_name: "A", admin_last_name: "Admin" } });
assert.equal(made.status, 201, JSON.stringify(made.data));
const h = made.data.data.hospital.id, staff = (await api("POST", "/api/auth/login", { body: { email: "board@example.test", password: pw } })).data.token;
const patient = jwt.sign({ id: 5, patientId: 5, role: "patient", hospital_id: h }, env.JWT_SECRET, { expiresIn: "1h" });

test("DOC-01 timings, in or out, and a photo link that opens only that doctor's photo", async () => {
  fs.mkdirSync(uploads, { recursive: true }); fs.writeFileSync(`${uploads}/e2e-doctor.png`, Buffer.from("89504e470d0a1a0a", "hex"));
  const add = async (first, photo) => (await sql(`INSERT INTO employees (hospital_id, first_name, last_name, role, photo_url, address_id, contact_id)
    SELECT hospital_id, $2, 'Rao', 'doctor', $3, address_id, contact_id FROM employees WHERE hospital_id = $1 LIMIT 1 RETURNING employee_id`, [h, first, photo]))[0].employee_id;
  const now = await add("Anu", "uploads\\e2e-doctor.png"), off = await add("Bala", "uploads/../.env");
  const shift = (doctor, day, from, to) => sql(`INSERT INTO doctor_shift_master (hospital_id, employee_id, shift_date, from_time, to_time, slot_duration) VALUES ($1,$2,CURRENT_DATE + $3::int,$4,$5,15)`, [h, doctor, day, from, to]);
  await shift(now, 0, "00:00", "23:59:59"); await shift(off, 2, "10:00", "13:00");

  assert.equal((await api("GET", "/api/doctor-board")).status, 401);
  assert.equal((await api("GET", "/api/doctor-board", { token: patient })).status, 403);
  const r = await api("GET", "/api/doctor-board", { token: staff });
  assert.equal(r.status, 200, JSON.stringify(r.data));
  const [a, b] = [now, off].map((id) => r.data.data.find((d) => d.id === id));
  assert.deepEqual([a.status, a.today, b.status, b.today, b.next.from], ["in", [{ from: "00:00", to: "23:59" }], "out", [], "10:00"]);
  assert.equal(b.photo, null, "a path out of uploads is not a photo");
  const mine = await api("GET", "/api/portal/booking", { token: patient });
  assert.equal(mine.data.data.enabled, false);
  assert.equal(mine.data.data.doctors.find((d) => d.id === now).status, "in", "patients see timings without online booking");

  const base = "http://localhost:6199"; // the harness port
  const ok = await fetch(base + a.photo);
  assert.deepEqual([ok.status, ok.headers.get("content-type")], [200, "image/png"]);
  assert.equal((await fetch(base + a.photo.replace(/k=.*/, "k=wrong"))).status, 404);
});
