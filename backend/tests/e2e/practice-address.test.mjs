// The address is given in Settings, not at sign-up, and reaches the screens and printouts that need it.
import test, { before, after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { env, resetDb, startServer, api } from "./harness.mjs";

let server;
const password = "E2e-Passw0rd!";
const sql = async (q, v) => { const c = new pg.Client({ connectionString: Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href }); await c.connect(); try { await c.query("set session_replication_role = replica"); return (await c.query(q, v)).rows; } finally { await c.end(); } };
const signUp = async (name, extra = {}) => {
  const r = await api("POST", "/api/hospital-info", { body: { country_id: 1, hospital_name: name, email: `${name}@example.test`, password, admin_first_name: "A", admin_last_name: "B", doctors: 2, overnight_stays: "false", ...extra } });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  return (await api("POST", "/api/auth/login", { body: { email: `${name}@example.test`, password } })).data;
};
const verify = async (l) => (await api("GET", "/api/auth/verify", { token: l.token })).data.user;
const put = (l, body) => api("PUT", "/api/practice-address", { token: l.token, body });
const tables = ["lab_report_print_templates", "prescription_print_templates", "bill_print_templates", "discharge_summary_print_templates"];
const full = { address_line1: "12 MG Road", city: "Pune", state: "Maharashtra", postal_code: "411001" }, line = "12 MG Road, Pune, Maharashtra 411001";

before(async () => { await resetDb(); server = await startServer(); });
after(() => server?.stop?.());

test("sign-up works without an address; Settings adds it everywhere", async () => {
  const s = await signUp("noaddress"), id = s.user.hospital_id;
  assert.ok(!s.user.hospital_address); assert.doesNotMatch(s.user.address, /null|undefined/);
  assert.deepEqual((await api("GET", "/api/practice-address", { token: s.token })).data.data, { address_line1: "", city: "", state: "", postal_code: "" });
  for (const t of tables) await sql(`INSERT INTO ${t} (hospital_id, template_name, hospital_address) VALUES ($1, 'T', '')`, [id]);

  assert.equal((await put(s, { ...full, city: " " })).status, 400);
  assert.equal((await put(s, { ...full, city: "x".repeat(101) })).status, 400);
  const r = await put(s, full); assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal((await verify(s)).hospital_address, line, "without signing in again");
  assert.deepEqual((await api("GET", "/api/practice-address", { token: s.token })).data.data, full);
  for (const t of tables) assert.equal((await sql(`SELECT hospital_address a FROM ${t} WHERE hospital_id = $1`, [id]))[0].a, line, t);

  // a design the hospital typed itself is left alone; the others follow
  await sql("UPDATE bill_print_templates SET hospital_address = 'Own words' WHERE hospital_id = $1", [id]);
  await put(s, { ...full, address_line1: "14 MG Road", postal_code: "" });
  assert.equal((await sql("SELECT hospital_address a FROM bill_print_templates WHERE hospital_id = $1", [id]))[0].a, "Own words");
  assert.equal((await sql("SELECT hospital_address a FROM prescription_print_templates WHERE hospital_id = $1", [id]))[0].a, "14 MG Road, Pune, Maharashtra");
  assert.equal((await sql("SELECT count(*)::int n FROM address WHERE hospital_id = $1 AND address_type = 'hospital'", [id]))[0].n, 1);
});

test("an account that gave its address at sign-up sees it, and cannot touch another's", async () => {
  const a = await signUp("hasaddress", { address: JSON.stringify(full) }), b = await signUp("other");
  assert.deepEqual((await api("GET", "/api/practice-address", { token: a.token })).data.data, full);
  await api("PUT", "/api/practice-address", { token: b.token, body: { ...full, address_line1: "Elsewhere", hospital_id: a.user.hospital_id } });
  assert.equal((await verify(a)).hospital_address, "12 MG Road");
});

test("only the administrator can change it", async () => {
  const s = await signUp("staffcheck"), email = "nurse.addr@example.test";
  const r = await api("POST", "/api/employees", { token: s.token, body: { hospital_id: s.user.hospital_id, firstName: "Nila", lastName: "Sen", role: "Nurse", phoneNumber: "9876504101", emailId: email } });
  assert.equal(r.status, 201, JSON.stringify(r.data).slice(0, 200));
  const mail = (e) => sql("SELECT contact_id, password FROM communication WHERE hospital_id = $1 AND email_id = $2", [s.user.hospital_id, e]).then((x) => x[0]);
  await sql("UPDATE communication SET password = $1 WHERE contact_id = $2", [(await mail("staffcheck@example.test")).password, (await mail(email)).contact_id]);
  const n = (await api("POST", "/api/auth/login", { body: { email, password } })).data;
  assert.ok(n.token, JSON.stringify(n)); assert.equal((await put(n, full)).status, 403);
});
