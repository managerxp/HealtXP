// Default masters for new hospitals: template data, registration, repeat runs, existing hospitals, template editing.
import test, { after } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";
import { BUILTIN, itemsFor, MASTERS, defaultTemplateFor } from "../../utils/masterTemplates.js";
import { keyFor } from "../../utils/specialty.js";
import { env, resetDb, startServer, api, adminToken } from "./harness.mjs";

test("MT-01 template data", () => {
  assert.equal(BUILTIN.length, 18); assert.equal(new Set(BUILTIN.map((t) => t.key)).size, 18);
  for (const t of BUILTIN) {
    for (const m of MASTERS) { const l = t.items[m] || []; assert.equal(new Set(l.map((i) => (i.name || i).toLowerCase())).size, l.length, `${t.key}.${m} has duplicate names`); }
    assert.ok(!Object.keys(t.permissions).some((r) => /super ?admin|platform|^admin|hospital admin/i.test(r)), "no admin-level role gets defaults");
    assert.ok(!(t.items.roles || []).some((r) => /super ?admin|^admin|hospital admin/i.test(r.name || r)), "no admin role in the role list");
    if (t.facility === "clinic") assert.ok(!(t.items.departments || []).some((d) => /ICU|Operation|Ward/i.test(d.name || d)), t.key + " is a clinic");
  }
  assert.equal(defaultTemplateFor("clinic"), "general-clinic"); assert.equal(defaultTemplateFor("hospital"), "general-hospital");
  const dental = BUILTIN.find((t) => t.key === "dental-clinic"); assert.equal(keyFor((dental.items.specializations[0].name || dental.items.specializations[0])), "dental");
  const withMod = BUILTIN.find((t) => t.key === "general-hospital");
  assert.ok(itemsFor(withMod, []).roles.length <= itemsFor(withMod).roles.length, "fewer modules never gives more items");
});

await resetDb();
const server = await startServer();
after(() => server.stop());
const SA = await adminToken();
const dbUrl = Object.assign(new URL(env.DATABASE_URL), { pathname: "/xp1_test" }).href;
const q = async (sql, a) => { const c = new pg.Client({ connectionString: dbUrl }); await c.connect(); try { return (await c.query(sql, a)).rows; } finally { await c.end(); } };
let n = 0;
const mk = async (extra = {}) => {
  n++; const r = await api("POST", "/api/hospital-info", { token: SA, body: { country_id: 1, hospital_name: "Master Test " + n, email: `mt${n}@example.test`, password: "E2e-Passw0rd!", admin_first_name: "Ad", admin_last_name: "Min", ...extra } });
  assert.equal(r.status, 201, JSON.stringify(r.data)); return { id: r.data.data.hospital.id, masters: r.data.masters, email: `mt${n}@example.test` };
};
{ // the test copy of the database has no sidebar tabs; add the ones the templates point at, owned by a throwaway hospital
  const o = await mk({ initialize_masters: false });
  const codes = [...new Set(BUILTIN.flatMap((t) => Object.values(t.permissions).flat()).filter((c) => c !== "99999"))];
  for (const c of codes) await q("insert into tab_master (hospital_id, tab_name, tab_code) values ($1,$2,$3) on conflict do nothing", [o.id, "Tab " + c, c]);
}
const count = async (id, t) => Number((await q(`select count(*) c from ${t} where hospital_id=$1`, [id]))[0].c);
const tpl = async (key) => (await api("GET", "/api/master-templates/" + key, { token: SA })).data.data;
const want = (t, m) => t.items[m].length;

test("MT-02 registration fills masters from the facility's template", async () => {
  const list = await api("GET", "/api/master-templates", { token: SA }); assert.equal(list.data.data.length, 18);
  const H = await mk(); const t = await tpl("general-hospital");
  assert.equal(H.masters.template, "general-hospital"); assert.equal(H.masters.failed, 0);
  assert.equal(await count(H.id, "roles"), want(t, "roles")); assert.equal(await count(H.id, "departments"), want(t, "departments"));
  assert.equal(await count(H.id, "specializations"), want(t, "specializations")); assert.equal(await count(H.id, "leave_type_master"), want(t, "leave_types"));
  assert.equal(await count(H.id, "employees"), 1, "only the registering admin, no generated staff");
  assert.equal(await count(H.id, "patients"), 0);
  assert.equal((await q("select count(*) c from roles where hospital_id=$1 and role ~* 'admin'", [H.id]))[0].c, "0", "no admin role created");
  const acc = await q("select distinct role_name from role_tab_access where hospital_id=$1", [H.id]); assert.ok(acc.length >= 3 && !acc.some((r) => /admin/.test(r.role_name)));
  const bad = await q("select 1 from role_tab_access a left join tab_master t on t.tab_id=a.tab_id and t.tab_code=a.tab_code where a.hospital_id=$1 and t.tab_id is null", [H.id]); assert.equal(bad.length, 0, "every permission points at a real tab");
  const C = await mk({ facility_type: "clinic", master_template: "dental-clinic" });
  assert.equal(C.masters.template, "dental-clinic"); assert.equal(await count(C.id, "roles"), want(await tpl("dental-clinic"), "roles"));
  assert.equal(await count(H.id, "roles"), want(t, "roles"), "other hospital untouched");
  const L = await mk({ facility_type: "clinic" }); assert.equal(L.masters.template, "general-clinic");
});

test("MT-03 switched off, then missing masters added later without touching changes", async () => {
  const H = await mk({ initialize_masters: "false" }); assert.equal(H.masters, null); assert.equal(await count(H.id, "roles"), 0);
  await q("insert into roles (hospital_id, role) values ($1,'doctor')", [H.id]); // typed by hand, different case
  const pre = await api("GET", `/api/master-templates/hospitals/${H.id}/preview?template=general-clinic`, { token: SA }); assert.equal(pre.status, 200);
  assert.ok(pre.data.data.masters.roles.existing >= 1, "hand-made role recognised"); assert.equal(await count(H.id, "roles"), 1, "preview changes nothing");
  const a = await api("POST", `/api/master-templates/hospitals/${H.id}/apply`, { token: SA, body: { template: "general-clinic" } }); assert.equal(a.status, 200, JSON.stringify(a.data));
  assert.ok(a.data.data.new > 0 && a.data.data.failed === 0);
  assert.equal((await q("select count(*) c from roles where hospital_id=$1 and lower(role)='doctor'", [H.id]))[0].c, "1", "no duplicate doctor");
  // the hospital changes things, then runs it again
  const d = (await q("select dept_id, department from departments where hospital_id=$1 order by dept_id limit 2", [H.id]));
  await q("update departments set is_active=false where dept_id=$1", [d[0].dept_id]); await q("update departments set department='Renamed Dept' where dept_id=$1", [d[1].dept_id]);
  await q("delete from designations where hospital_id=$1 and did=(select min(did) from designations where hospital_id=$1)", [H.id]);
  const before = { r: await count(H.id, "roles"), d: await count(H.id, "departments"), g: await count(H.id, "designations") };
  const b = await api("POST", `/api/master-templates/hospitals/${H.id}/apply`, { token: SA, body: { template: "general-clinic" } });
  assert.equal(b.data.data.new, 0, JSON.stringify(b.data.data)); assert.equal(await count(H.id, "roles"), before.r); assert.equal(await count(H.id, "departments"), before.d); assert.equal(await count(H.id, "designations"), before.g, "deleted record not brought back");
  assert.equal((await q("select is_active from departments where dept_id=$1", [d[0].dept_id]))[0].is_active, false, "disabled stays disabled");
  assert.equal((await q("select department from departments where dept_id=$1", [d[1].dept_id]))[0].department, "Renamed Dept");
  assert.equal((await api("GET", `/api/master-templates/hospitals/99999/preview`, { token: SA })).status, 404);
});

test("MT-04 permissions are never overwritten", async () => {
  const H = await mk({ initialize_masters: "false" });
  const ins = await q("insert into role_tab_access (hospital_id, role_name, tab_id, tab_code, is_active) select $1,'nurse',tab_id,tab_code,true from tab_master where tab_code='1' limit 1 returning 1", [H.id]); assert.equal(ins.length, 1, "setup row inserted");
  await api("POST", `/api/master-templates/hospitals/${H.id}/apply`, { token: SA, body: { template: "general-hospital" } });
  assert.equal((await q("select count(*) c from role_tab_access where hospital_id=$1 and role_name='nurse'", [H.id]))[0].c, "1", "nurse already had settings, left alone");
  assert.ok(Number((await q("select count(*) c from role_tab_access where hospital_id=$1 and role_name='doctor'", [H.id]))[0].c) > 1, "doctor had none, got the default");
});

test("MT-05 parallel runs create each record once", async () => {
  const H = await mk({ initialize_masters: "false" }), t = await tpl("general-clinic");
  const rs = await Promise.all([1, 2, 3, 4].map(() => api("POST", `/api/master-templates/hospitals/${H.id}/apply`, { token: SA, body: { template: "general-clinic" } })));
  assert.ok(rs.every((r) => r.status === 200), JSON.stringify(rs.map((r) => r.data)));
  assert.equal(await count(H.id, "roles"), want(t, "roles")); assert.equal(await count(H.id, "departments"), want(t, "departments"));
  assert.equal((await q("select count(*) c from (select lower(role) from roles where hospital_id=$1 group by 1 having count(*)>1) x", [H.id]))[0].c, "0");
});

test("MT-06 editing, versions, duplicating, disabling", async () => {
  const t0 = await tpl("general-clinic"), items = { ...t0.items, specializations: [...t0.items.specializations, { name: "Sports Medicine" }] };
  const up = await api("PUT", "/api/master-templates/general-clinic", { token: SA, body: { items } }); assert.equal(up.status, 200, JSON.stringify(up.data)); assert.equal(up.data.data.version, 2);
  const H = await mk({ facility_type: "clinic" }); assert.equal(H.masters.version, 2);
  assert.equal((await q("select count(*) c from specializations where hospital_id=$1 and name='Sports Medicine'", [H.id]))[0].c, "1");
  const old = await mk({ initialize_masters: false, facility_type: "clinic" }); // template change does not alter hospitals already made
  assert.equal(await count(old.id, "specializations"), 0);
  const v = await tpl("general-clinic"); assert.equal(v.versions.length, 2); assert.equal((await api("GET", "/api/master-templates/general-clinic/versions/1", { token: SA })).data.data.version, 1);
  const dup = await api("POST", "/api/master-templates/general-clinic/duplicate", { token: SA, body: { name: "My clinic set" } }); assert.equal(dup.status, 201); assert.equal(dup.data.data.is_builtin, false);
  const key = dup.data.data.template_key;
  const prev = await api("POST", "/api/master-templates/preview", { token: SA, body: { template: key, exclude: { roles: ["Cashier"] } } });
  assert.equal(prev.data.data.counts.roles, want(t0, "roles") - 1); assert.equal(prev.data.data.totals.new > 0, true);
  assert.equal((await api("PATCH", `/api/master-templates/${key}/active`, { token: SA, body: { is_active: false } })).data.data.is_active, false);
  const off = await mk({ master_template: key }); assert.ok(off.masters.error, "disabled template: hospital still created, reason reported"); assert.equal(await count(off.id, "roles"), 0);
  const nope = await api("POST", "/api/master-templates", { token: SA, body: { name: "  " } }); assert.equal(nope.status, 400);
  const own = await api("POST", "/api/master-templates", { token: SA, body: { name: "Tiny", facility: "clinic", items: { roles: ["Nurse", "nurse", "Doctor"] }, permissions: { "Super Admin": ["1"], doctor: ["1", "99999"] } } });
  assert.equal(own.status, 201); assert.equal(own.data.data.counts.roles, 2);
  const T = await mk({ facility_type: "clinic", master_template: "tiny" }); assert.equal(await count(T.id, "roles"), 2);
  assert.equal((await q("select count(*) c from role_tab_access where hospital_id=$1 and tab_code='99999'", [T.id]))[0].c, "0", "unknown tab skipped");
  assert.equal((await q("select count(*) c from role_tab_access where hospital_id=$1 and role_name ~* 'super'", [T.id]))[0].c, "0");
});

test("MT-06b a failure part-way rolls the masters back but keeps the hospital", async () => {
  const [{ character_maximum_length: max }] = await q("select character_maximum_length from information_schema.columns where table_name='roles' and column_name='role'");
  const t = await api("POST", "/api/master-templates", { token: SA, body: { name: "Breaks", facility: "clinic", items: { departments: ["Fine Dept"], roles: ["R".repeat(max ? max + 5 : 100)] } } });
  const H = await mk({ master_template: t.data.data.template_key });
  if (!max) return; // no length limit on this column here, nothing can fail
  assert.ok(H.masters.error, JSON.stringify(H.masters)); assert.equal(await count(H.id, "departments"), 0, "nothing half-made"); assert.equal(await count(H.id, "employees"), 1, "hospital and its admin exist");
  assert.equal(await count(H.id, "master_provision_log"), 0);
});

test("MT-07 only the platform owner can use it", async () => {
  const H = await mk(); const login = await api("POST", "/api/auth/login", { body: { email: H.email, password: "E2e-Passw0rd!" } });
  assert.equal((await api("GET", "/api/master-templates", { token: login.data.token })).status, 403);
  assert.equal((await api("POST", `/api/master-templates/hospitals/${H.id}/apply`, { token: login.data.token, body: {} })).status, 403);
  assert.equal((await api("GET", "/api/master-templates")).status, 401);
});

test("MT-08 speciality: saved at onboarding, returned at sign-in, changeable, and every choice on screen has a starting set", async () => {
  const { specialitiesFor, viewFor } = await import("../../../frontend/src/utils/specialities.js");
  for (const size of ["clinic", "hospital"])
    for (const [key] of specialitiesFor(size)) assert.equal(BUILTIN.find((t) => t.key === key)?.facility, /^(general|multi-speciality)-/.test(key) ? size : "clinic", key);
  const server = await import("../../utils/teamPrice.js"); // the form and the server must agree on who gets the shorter menu
  for (let n = 1; n <= 12; n++) for (const stay of [true, false]) assert.equal(viewFor(n, stay), server.viewFor(n, stay), `${n} ${stay}`);
  const H = await mk({ facility_type: "clinic", master_template: "dental-clinic", initialize_masters: false });
  const login = (await api("POST", "/api/auth/login", { body: { email: H.email, password: "E2e-Passw0rd!" } })).data;
  assert.equal(login.user.speciality, "dental-clinic", JSON.stringify(login.user));
  const up = await api("PUT", `/api/hospital-info/${H.id}`, { token: SA, body: { speciality: "" } });
  assert.equal(up.status, 200, JSON.stringify(up.data)); assert.equal(up.data.data.speciality, null);
});
