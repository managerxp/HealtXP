// Form builder: admins design forms, clinical staff fill them for patients. Each entry keeps the form as it was when filled.
import express from "express";
import pool from "../config/database.js";
import { validateDesign, validateAnswers, canPublish } from "../utils/customForms.js";
import { templateDesign, templateList } from "../utils/customFormTemplates.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("CUSTOMFORMS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const isAdmin = (u) => roles(u).includes("admin");
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|consultant)/.test(r)) ? next() : bad(res, "Only clinical staff can open forms.", 403)));
const adminOnly = (req, res, next) => (isAdmin(req.user) ? next() : bad(res, "Only an admin can design forms.", 403));

router.get("/", wrap(async (req, res) => {
  const rows = (await pool.query(`SELECT f.form_id, f.name, f.description, f.status, f.version, f.updated_at, jsonb_array_length(f.fields) AS field_count, (SELECT COUNT(*)::int FROM custom_form_entries e WHERE e.form_id = f.form_id) AS entries FROM custom_forms f WHERE f.hospital_id = $1 ${isAdmin(req.user) ? "" : "AND f.status = 'published'"} ORDER BY f.status, f.name`, [req.user.hospital_id])).rows;
  res.json({ success: true, data: rows });
}));

router.get("/patient/:patientId/entries", wrap(async (req, res) => {
  const h = req.user.hospital_id, id = Number(req.params.patientId);
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rowCount) return bad(res, "Patient not found.", 404);
  res.json({ success: true, data: (await pool.query("SELECT entry_id, form_id, form_name, version, filled_by_name, filled_at FROM custom_form_entries WHERE patient_id = $1 AND hospital_id = $2 ORDER BY filled_at DESC LIMIT 200", [id, h])).rows });
}));
router.get("/entry/:id", wrap(async (req, res) => {
  const e = (await pool.query(`SELECT e.*, p.first_name, p.last_name, p.umr_no, (SELECT hospital_name FROM hospital_info WHERE hospital_id = e.hospital_id) AS hospital_name FROM custom_form_entries e JOIN patients p ON p.patient_id = e.patient_id WHERE e.entry_id = $1 AND e.hospital_id = $2`, [Number(req.params.id), req.user.hospital_id])).rows[0];
  e ? res.json({ success: true, data: e }) : bad(res, "Entry not found.", 404);
}));
router.delete("/entry/:id", wrap(async (req, res) => {
  const e = (await pool.query("SELECT filled_by_user FROM custom_form_entries WHERE entry_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!e) return bad(res, "Entry not found.", 404);
  if (!isAdmin(req.user) && e.filled_by_user !== req.user.id) return bad(res, "Only the person who filled it, or an admin, can remove it.", 403);
  await pool.query("DELETE FROM custom_form_entries WHERE entry_id = $1", [Number(req.params.id)]); res.json({ success: true });
}));

router.get("/templates", (req, res) => res.json({ success: true, data: templateList() }));
// copies a template as a draft; nothing is published until an admin has looked at it
router.post("/templates/:key", adminOnly, wrap(async (req, res) => {
  const t = templateDesign(req.params.key); if (!t) return bad(res, "Template not found.", 404);
  const v = validateDesign(t); if (v.error) return bad(res, v.error);
  const row = (await pool.query("INSERT INTO custom_forms (hospital_id, name, description, fields, created_by_name) VALUES ($1,$2,$3,$4,$5) RETURNING form_id", [req.user.hospital_id, v.value.name, v.value.description, JSON.stringify(v.value.fields), req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));

router.get("/:id", wrap(async (req, res) => {
  const f = (await pool.query("SELECT * FROM custom_forms WHERE form_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!f || (f.status !== "published" && !isAdmin(req.user))) return bad(res, "Form not found.", 404);
  res.json({ success: true, data: f });
}));

router.post("/", adminOnly, wrap(async (req, res) => {
  const v = validateDesign(req.body || {}); if (v.error) return bad(res, v.error);
  const x = v.value;
  const row = (await pool.query("INSERT INTO custom_forms (hospital_id, name, description, fields, created_by_name) VALUES ($1,$2,$3,$4,$5) RETURNING *", [req.user.hospital_id, x.name, x.description, JSON.stringify(x.fields), req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));
router.put("/:id", adminOnly, wrap(async (req, res) => {
  const v = validateDesign(req.body || {}); if (v.error) return bad(res, v.error);
  const x = v.value, cur = (await pool.query("SELECT status FROM custom_forms WHERE form_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!cur) return bad(res, "Form not found.", 404);
  if (cur.status === "published" && !canPublish(x.fields)) return bad(res, "A published form needs at least one question.");
  // a published form that changes becomes a new version; entries already filled keep the version they were filled on
  await pool.query("UPDATE custom_forms SET name = $3, description = $4, fields = $5, version = version + CASE WHEN status = 'published' THEN 1 ELSE 0 END, updated_at = NOW() WHERE form_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id, x.name, x.description, JSON.stringify(x.fields)]);
  res.json({ success: true });
}));
router.patch("/:id/status", adminOnly, wrap(async (req, res) => {
  const st = req.body?.status; if (!["published", "archived", "draft"].includes(st)) return bad(res, "Status must be published, archived or draft.");
  const f = (await pool.query("SELECT fields, status FROM custom_forms WHERE form_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!f) return bad(res, "Form not found.", 404);
  if (st === "published" && !canPublish(f.fields)) return bad(res, "Add at least one question before publishing.");
  await pool.query("UPDATE custom_forms SET status = $3, updated_at = NOW() WHERE form_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id, st]); res.json({ success: true });
}));
router.delete("/:id", adminOnly, wrap(async (req, res) => {
  const h = req.user.hospital_id, id = Number(req.params.id);
  if ((await pool.query("SELECT 1 FROM custom_form_entries WHERE form_id = $1 AND hospital_id = $2", [id, h])).rowCount) return bad(res, "This form has filled entries. Archive it instead of deleting.", 409);
  const r = await pool.query("DELETE FROM custom_forms WHERE form_id = $1 AND hospital_id = $2", [id, h]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Form not found.", 404);
}));

router.post("/:id/fill/:patientId", wrap(async (req, res) => {
  const h = req.user.hospital_id, f = (await pool.query("SELECT * FROM custom_forms WHERE form_id = $1 AND hospital_id = $2", [Number(req.params.id), h])).rows[0];
  if (!f || f.status !== "published") return bad(res, "This form is not available.", 404);
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [Number(req.params.patientId), h])).rowCount) return bad(res, "Patient not found.", 404);
  const v = validateAnswers(f.fields, req.body?.answers); if (v.error) return bad(res, v.error);
  const row = (await pool.query(`INSERT INTO custom_form_entries (hospital_id, form_id, patient_id, form_name, version, fields, answers, filled_by_name, filled_by_user) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING entry_id`,
    [h, f.form_id, Number(req.params.patientId), f.name, f.version, JSON.stringify(f.fields), JSON.stringify(v.value), req.user.name ?? null, req.user.id ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));
export default router;
