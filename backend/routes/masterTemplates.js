// Super Admin: default master templates, and filling a hospital's masters from one. Nothing here runs by itself.
import express from "express";
import pool from "../config/database.js";
import { MASTERS, slug, defaultTemplateFor } from "../utils/masterTemplates.js";
import { ensureSeeded, getTemplate, plan, apply } from "../services/masterProvisioning.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const bad = (res, msg, code = 400) => res.status(code).json({ success: false, message: msg });

// keep only what the masters can hold: names (and code / days / carry for leave types), no duplicates
const cleanItems = (items = {}) => Object.fromEntries(MASTERS.map((m) => {
  const seen = new Set();
  const list = (Array.isArray(items[m]) ? items[m] : []).map((i) => (typeof i === "string" ? { name: i } : i)).filter((i) => i && String(i.name || "").trim())
    .map((i) => ({ ...i, name: String(i.name).trim().slice(0, 100), code: slug(i.code || i.name) })).filter((i) => !seen.has(i.code) && seen.add(i.code));
  return [m, list];
}));
const cleanPerms = (p = {}) => Object.fromEntries(Object.entries(p).filter(([r, c]) => r && !/super|platform/i.test(r) && Array.isArray(c)).map(([r, c]) => [r.trim().toLowerCase(), [...new Set(c.map(String))]]));
const counts = (t) => Object.fromEntries(MASTERS.map((m) => [m, (t.items?.[m] || []).length]));
const brief = (t) => ({ template_key: t.template_key, name: t.name, facility: t.facility, description: t.description, modules: t.modules, version: t.version, is_active: t.is_active, is_builtin: t.is_builtin, counts: counts(t), roles_with_permissions: Object.keys(t.permissions || {}).length });
const body = (b) => ({ name: String(b.name || "").trim().slice(0, 120), facility: b.facility === "clinic" ? "clinic" : "hospital", description: String(b.description || "").slice(0, 500), modules: [...new Set((b.modules || []).map(String))], items: cleanItems(b.items), permissions: cleanPerms(b.permissions) });

async function save(key, v, who, isNew) {
  const c = await pool.connect();
  try {
    await c.query("BEGIN");
    const q = isNew
      ? await c.query("INSERT INTO master_templates (template_key,name,facility,description,modules,items,permissions,updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *", [key, v.name, v.facility, v.description, JSON.stringify(v.modules), JSON.stringify(v.items), JSON.stringify(v.permissions), who])
      : await c.query("UPDATE master_templates SET name=$2,facility=$3,description=$4,modules=$5,items=$6,permissions=$7,version=version+1,updated_by=$8,updated_at=NOW() WHERE template_key=$1 RETURNING *", [key, v.name, v.facility, v.description, JSON.stringify(v.modules), JSON.stringify(v.items), JSON.stringify(v.permissions), who]);
    await c.query("INSERT INTO master_template_versions (template_key,version,snapshot,saved_by) VALUES ($1,$2,$3,$4)", [key, q.rows[0].version, JSON.stringify(q.rows[0]), who]);
    await c.query("COMMIT");
    return q.rows[0];
  } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); }
}
const who = (req) => String(req.user?.email || req.user?.employee_id || "super admin").slice(0, 80);

router.get("/", safe(async (req, res) => { await ensureSeeded(); res.json({ success: true, data: (await pool.query("SELECT * FROM master_templates ORDER BY facility DESC, name")).rows.map(brief) }); }));

// registration form: what a chosen template would create for a hospital that does not exist yet
router.post("/preview", safe(async (req, res) => {
  const t = await getTemplate(req.body.template || defaultTemplateFor(req.body.facility));
  if (!t) return bad(res, "Template not found", 404);
  const p = await plan(pool, 0, t, { modules: req.body.modules, exclude: req.body.exclude, extra: req.body.extra });
  res.json({ success: true, data: { template: brief(t), totals: p.totals, counts: Object.fromEntries(MASTERS.map((m) => [m, p.masters[m].new.length])), names: Object.fromEntries(MASTERS.map((m) => [m, p.masters[m].new.map((i) => i.name)])), permissions: p.permissions.map(({ role, tabs }) => ({ role, tabs })) } });
}));

// existing hospital: "Initialize Missing Default Masters"
const forHospital = async (req, res) => {
  const h = (await pool.query("SELECT hospital_id, hospital_name, facility_type, master_template FROM hospital_info WHERE hospital_id = $1", [Number(req.params.id)])).rows[0];
  if (!h) { bad(res, "Hospital not found", 404); return null; }
  const t = await getTemplate(req.body?.template || req.query.template || h.master_template || defaultTemplateFor(h.facility_type));
  if (!t) { bad(res, "Template not found", 404); return null; }
  return { h, t };
};
router.get("/hospitals/:id/preview", safe(async (req, res) => {
  const r = await forHospital(req, res); if (!r) return;
  const p = await plan(pool, r.h.hospital_id, r.t, {});
  res.json({ success: true, data: { hospital: r.h.hospital_name, template: brief(r.t), totals: p.totals, masters: Object.fromEntries(MASTERS.map((m) => [m, Object.fromEntries(["new", "existing", "skipped", "conflicting"].map((k) => [k, p.masters[m][k].length]))])), new_items: Object.fromEntries(MASTERS.map((m) => [m, p.masters[m].new.map((i) => i.name)])), permissions: p.permissions.map(({ role, tabs, skipped }) => ({ role, tabs, skipped })) } });
}));
router.post("/hospitals/:id/apply", safe(async (req, res) => {
  const r = await forHospital(req, res); if (!r) return;
  const c = await pool.connect();
  try { await c.query("BEGIN"); const out = await apply(c, r.h.hospital_id, r.t, {}); await c.query("COMMIT"); res.json({ success: true, data: out }); }
  catch (e) { await c.query("ROLLBACK"); console.error("MASTER APPLY:", e.message); bad(res, "Nothing was changed: " + e.message, 500); } finally { c.release(); }
}));

router.get("/:key", safe(async (req, res) => {
  const t = await getTemplate(req.params.key); if (!t) return bad(res, "Template not found", 404);
  const versions = (await pool.query("SELECT version, saved_by, saved_at FROM master_template_versions WHERE template_key = $1 ORDER BY version DESC", [t.template_key])).rows;
  res.json({ success: true, data: { ...t, counts: counts(t), versions } });
}));
router.get("/:key/versions/:v", safe(async (req, res) => {
  const r = (await pool.query("SELECT snapshot FROM master_template_versions WHERE template_key=$1 AND version=$2", [req.params.key, Number(req.params.v)])).rows[0];
  r ? res.json({ success: true, data: r.snapshot }) : bad(res, "Version not found", 404);
}));
router.post("/", safe(async (req, res) => {
  const v = body(req.body); if (!v.name) return bad(res, "Name is required");
  const key = slug(req.body.template_key || v.name); if (await getTemplate(key)) return bad(res, "A template with this key already exists", 409);
  res.status(201).json({ success: true, data: brief(await save(key, v, who(req), true)) });
}));
router.post("/:key/duplicate", safe(async (req, res) => {
  const t = await getTemplate(req.params.key); if (!t) return bad(res, "Template not found", 404);
  let key = slug(req.body.template_key || t.template_key + "-copy"); for (let n = 2; await getTemplate(key); n++) key = slug(t.template_key + "-copy-" + n);
  res.status(201).json({ success: true, data: brief(await save(key, { ...t, name: req.body.name || t.name + " (copy)" }, who(req), true)) });
}));
router.put("/:key", safe(async (req, res) => {
  const t = await getTemplate(req.params.key); if (!t) return bad(res, "Template not found", 404);
  const v = body({ ...t, ...req.body }); if (!v.name) return bad(res, "Name is required");
  res.json({ success: true, data: brief(await save(t.template_key, v, who(req), false)) });
}));
router.patch("/:key/active", safe(async (req, res) => {
  const r = await pool.query("UPDATE master_templates SET is_active = $2, updated_at = NOW() WHERE template_key = $1 RETURNING *", [req.params.key, !!req.body.is_active]);
  r.rowCount ? res.json({ success: true, data: brief(r.rows[0]) }) : bad(res, "Template not found", 404);
}));

export default router;
