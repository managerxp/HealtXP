// Fills a hospital's masters from a template. Safe to run again: what was handled once is remembered in
// master_provision_log, so a record the hospital renamed, disabled or deleted is never added back.
import pool from "../config/database.js";
import { BUILTIN, itemsFor, MASTERS, slug } from "../utils/masterTemplates.js";

// the project's real master tables; name = the column that identifies a record
const T = {
  roles: { table: "roles", id: "rid", name: "role", active: true },
  designations: { table: "designations", id: "did", name: "designation", active: true },
  departments: { table: "departments", id: "dept_id", name: "department", active: true },
  specializations: { table: "specializations", id: "sp_id", name: "name", active: true },
  qualifications: { table: "qualifications", id: "qualification_id", name: "qualification_name", active: false },
  leave_types: { table: "leave_type_master", id: "leave_type_id", name: "leave_name", active: true },
  uoms: { table: "uom_master", id: "uom_id", name: "uom_name", active: true },
};
const norm = (s) => String(s ?? "").trim().toLowerCase().replace(/\s+/g, " ");
let seeded = false;

export async function ensureSeeded(db = pool) {
  if (seeded) return;
  for (const t of BUILTIN)
    await db.query(`INSERT INTO master_templates (template_key, name, facility, description, modules, items, permissions, is_builtin, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,TRUE,'built-in')
      ON CONFLICT (template_key) DO NOTHING`, [t.key, t.name, t.facility, t.description, JSON.stringify(t.modules), JSON.stringify(t.items), JSON.stringify(t.permissions)]);
  for (const t of BUILTIN) await db.query("INSERT INTO master_template_versions (template_key, version, snapshot, saved_by) SELECT template_key, version, to_jsonb(m), 'built-in' FROM master_templates m WHERE template_key = $1 ON CONFLICT DO NOTHING", [t.key]);
  seeded = true;
}
export const getTemplate = async (key, db = pool) => { await ensureSeeded(db); return (await db.query("SELECT * FROM master_templates WHERE template_key = $1", [key])).rows[0] || null; };

// Works out, without changing anything, what applying the template would do for this hospital.
export async function plan(db, hospitalId, tpl, opts = {}) {
  const items = itemsFor({ items: tpl.items, modules: tpl.modules }, opts.modules);
  for (const [m, names] of Object.entries(opts.extra || {})) if (items[m]) for (const x of names) items[m].push({ name: String(x).trim(), code: slug(x) });
  for (const [m, names] of Object.entries(opts.exclude || {})) if (items[m]) items[m] = items[m].filter((i) => !names.map(norm).includes(norm(i.name)));
  const out = { masters: {}, totals: { existing: 0, new: 0, skipped: 0, conflicting: 0 }, permissions: [] };
  for (const m of MASTERS) {
    const d = T[m], list = (items[m] || []).filter((i) => i.name);
    const rows = (await db.query(`SELECT ${d.id} AS id, ${d.name} AS name${d.active ? ", is_active" : ", TRUE AS is_active"}${m === "leave_types" ? ", leave_code" : ""} FROM ${d.table} WHERE hospital_id = $1`, [hospitalId])).rows;
    const log = new Map((await db.query("SELECT code, row_id FROM master_provision_log WHERE hospital_id = $1 AND master = $2", [hospitalId, m])).rows.map((r) => [r.code, r]));
    const byName = new Map(); for (const r of rows) byName.set(norm(r.name), [...(byName.get(norm(r.name)) || []), r]);
    const seen = new Set(), res = { new: [], existing: [], skipped: [], conflicting: [], duplicates: [...byName.values()].filter((v) => v.length > 1).length };
    for (const i of list) {
      if (seen.has(i.code)) continue; seen.add(i.code);
      const hit = byName.get(norm(i.name))?.[0];
      if (log.has(i.code)) res.skipped.push({ ...i, why: "handled before" });
      else if (m === "leave_types" && rows.some((r) => norm(r.leave_code) === norm(i.code) && norm(r.name) !== norm(i.name))) res.conflicting.push({ ...i, why: "code already used by another leave type" });
      else if (hit && hit.is_active === false) res.skipped.push({ ...i, why: "exists but disabled", row_id: hit.id });
      else if (hit) res.existing.push({ ...i, row_id: hit.id });
      else res.new.push(i);
    }
    out.masters[m] = res;
    for (const k of Object.keys(out.totals)) out.totals[k] += res[k].length;
  }
  // permissions: only for roles that have no access rows yet (never changes what an admin already set), only tabs that exist
  for (const [role, codes] of Object.entries(tpl.permissions || {})) {
    const has = (await db.query("SELECT 1 FROM role_tab_access WHERE hospital_id = $1 AND LOWER(role_name) = $2 LIMIT 1", [hospitalId, role.toLowerCase()])).rowCount > 0;
    const tabs = (await db.query("SELECT DISTINCT ON (tab_code) tab_id, tab_code FROM tab_master WHERE tab_code = ANY($1::text[]) ORDER BY tab_code, tab_id", [codes])).rows;
    out.permissions.push({ role, tabs: has ? 0 : tabs.length, skipped: has ? "already has access settings" : tabs.length < codes.length ? `${codes.length - tabs.length} tab(s) not found` : null, tab_rows: has ? [] : tabs });
  }
  return out;
}

const INSERT = {
  roles: (h, names) => ["INSERT INTO roles (hospital_id, role) SELECT $1, unnest($2::text[]) RETURNING rid AS id, role AS name", [h, names]],
  designations: (h, names) => ["INSERT INTO designations (hospital_id, designation) SELECT $1, unnest($2::text[]) RETURNING did AS id, designation AS name", [h, names]],
  departments: (h, names) => ["INSERT INTO departments (hospital_id, department) SELECT $1, unnest($2::text[]) RETURNING dept_id AS id, department AS name", [h, names]],
  specializations: (h, names) => ["INSERT INTO specializations (hospital_id, name) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING RETURNING sp_id AS id, name", [h, names]],
  qualifications: (h, names) => ["INSERT INTO qualifications (hospital_id, qualification_name) SELECT $1, unnest($2::text[]) ON CONFLICT DO NOTHING RETURNING qualification_id AS id, qualification_name AS name", [h, names]],
  uoms: (h, names) => ["INSERT INTO uom_master (hospital_id, uom_name, unit) SELECT $1, unnest($2::text[]), unnest($2::text[]) ON CONFLICT DO NOTHING RETURNING uom_id AS id, uom_name AS name", [h, names]],
};

// Applies the plan inside the caller's transaction. Returns the summary shown to the admin.
export async function apply(client, hospitalId, tpl, opts = {}) {
  await client.query("SELECT pg_advisory_xact_lock(7311, $1)", [hospitalId]); // two runs for one hospital take turns
  const p = await plan(client, hospitalId, tpl, opts), failed = [];
  const log = (m, i, row, outcome) => client.query("INSERT INTO master_provision_log (hospital_id, master, code, name, row_id, outcome, template_key, template_version) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT DO NOTHING", [hospitalId, m, i.code, i.name, row ?? null, outcome, tpl.template_key, tpl.version]);
  for (const m of MASTERS) {
    const r = p.masters[m];
    if (r.new.length) {
      let made = [];
      if (m === "leave_types") made = (await client.query("INSERT INTO leave_type_master (hospital_id, leave_name, leave_code, default_days, carry_forward) SELECT $1, n, c, d, f FROM unnest($2::text[], $3::text[], $4::numeric[], $5::boolean[]) AS t(n,c,d,f) ON CONFLICT DO NOTHING RETURNING leave_type_id AS id, leave_name AS name",
        [hospitalId, r.new.map((i) => i.name), r.new.map((i) => i.code.toUpperCase().slice(0, 10)), r.new.map((i) => i.days ?? 0), r.new.map((i) => !!i.carry)])).rows;
      else { const [sql, args] = INSERT[m](hospitalId, r.new.map((i) => i.name)); made = (await client.query(sql, args)).rows; }
      const idOf = new Map(made.map((x) => [norm(x.name), x.id]));
      for (const i of r.new) { const id = idOf.get(norm(i.name)); if (id) await log(m, i, id, "created"); else failed.push({ master: m, name: i.name }); }
    }
    for (const i of r.existing) await log(m, i, i.row_id, "existing");
  }
  let permRows = 0;
  for (const pr of p.permissions) for (const t of pr.tab_rows) permRows += (await client.query("INSERT INTO role_tab_access (hospital_id, role_name, tab_id, tab_code, is_active) VALUES ($1,$2,$3,$4,TRUE) ON CONFLICT (hospital_id, role_name, tab_code) DO NOTHING", [hospitalId, pr.role.toLowerCase(), t.tab_id, t.tab_code])).rowCount;
  await client.query("UPDATE hospital_info SET master_template = $2, master_template_version = $3, masters_initialized_at = NOW() WHERE hospital_id = $1", [hospitalId, tpl.template_key, tpl.version]);
  const created = p.totals.new - failed.length;
  return { template: tpl.template_key, version: tpl.version, existing: p.totals.existing, new: created, skipped: p.totals.skipped, conflicting: p.totals.conflicting, failed: failed.length, failed_items: failed, permission_rows: permRows, by_master: Object.fromEntries(MASTERS.map((m) => [m, { new: p.masters[m].new.length, existing: p.masters[m].existing.length, skipped: p.masters[m].skipped.length }])) };
}

// A small place that grew: add the ward roles and departments it never had, and let its doctors and nurses open the ward pages.
export async function growIntoWards(hospitalId) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const own = (await c.query("SELECT master_template FROM hospital_info WHERE hospital_id = $1", [hospitalId])).rows[0]?.master_template;
    const tpl = own && await getTemplate("general-hospital", c); // no template: the lists were set up by hand, leave them alone
    if (tpl) {
      await apply(c, hospitalId, tpl);
      await c.query("UPDATE hospital_info SET master_template = $2 WHERE hospital_id = $1", [hospitalId, own]);
      for (const role of ["doctor", "nurse"])
        await c.query(`INSERT INTO role_tab_access (hospital_id, role_name, tab_id, tab_code, is_active)
          SELECT DISTINCT ON (tab_code) $1::int, $2::varchar, tab_id, tab_code, TRUE FROM tab_master WHERE tab_code = ANY($3::text[]) ORDER BY tab_code, tab_id
          ON CONFLICT (hospital_id, role_name, tab_code) DO NOTHING`, [hospitalId, role, (tpl.permissions[role] || []).filter((t) => /^9(\.|$)/.test(t))]);
    }
    await c.query("COMMIT");
  } catch (e) { await c.query("ROLLBACK").catch(() => {}); throw e; } finally { c.release(); }
}

// same hook for registration: runs in its own savepoint so a failure leaves the hospital created, masters untouched, and reports why
export async function provisionNewHospital(client, hospitalId, { template, facility, modules, exclude, extra } = {}) {
  const { defaultTemplateFor } = await import("../utils/masterTemplates.js");
  const tpl = await getTemplate(template || defaultTemplateFor(facility), client);
  if (!tpl || !tpl.is_active) return { error: "Template not available" };
  // a bigger or overnight place with one speciality: the general hospital lists first, then the speciality's own
  const base = facility === "hospital" && tpl.facility === "clinic" ? await getTemplate("general-hospital", client) : null;
  await client.query("SAVEPOINT masters");
  try {
    if (base) await apply(client, hospitalId, base, { modules, exclude, extra });
    const r = await apply(client, hospitalId, tpl, { modules, exclude, extra });
    // the usual lab tests, so a doctor's order reaches the lab from day one (prices stay for the clinic to set)
    const { addStandardLabTests } = await import("../controllers/labTestMaster.Controller.js");
    await addStandardLabTests(client, hospitalId);
    await client.query("RELEASE SAVEPOINT masters"); return r; }
  catch (e) { await client.query("ROLLBACK TO SAVEPOINT masters"); console.error("MASTER PROVISIONING:", e.message); return { error: "Default masters could not be created. Use Initialize Missing Default Masters later." }; }
}
