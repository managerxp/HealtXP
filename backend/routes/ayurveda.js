// Ayurveda pharmacy: classical formulations, herb stock, preparation batches with quality checks.
import express from "express";
import pool from "../config/database.js";
import { validateFormulation, plan, qcResult, KINDS, QC_CHECKS } from "../utils/ayurveda.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("AYUR:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|vaidya|ayur|pharmac|store|manager|consultant|nurse)/.test(r)) ? next() : bad(res, "Only clinic staff can open the Ayurveda pharmacy.", 403)));

router.get("/options", (req, res) => res.json({ success: true, kinds: KINDS, qcChecks: QC_CHECKS }));
router.get("/formulations", wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT * FROM ayur_formulations WHERE hospital_id = $1 ORDER BY name", [req.user.hospital_id])).rows })));
router.post("/formulations", wrap(async (req, res) => {
  const v = validateFormulation(req.body); if (v.error) return bad(res, v.error);
  const x = v.value;
  if ((await pool.query("SELECT 1 FROM ayur_formulations WHERE hospital_id = $1 AND lower(name) = lower($2)", [req.user.hospital_id, x.name])).rowCount) return bad(res, "A formulation with this name already exists.", 409);
  const r = await pool.query("INSERT INTO ayur_formulations (hospital_id, name, kind, source, ingredients, base_output, output_unit, instructions) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING formulation_id",
    [req.user.hospital_id, x.name, x.kind, x.source, JSON.stringify(x.ingredients), x.base_output, x.output_unit, x.instructions]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));

router.get("/herbs", wrap(async (req, res) => res.json({ success: true, data: (await pool.query("SELECT herb_id, name, unit, qty, reorder_level, (qty <= reorder_level) AS low FROM ayur_herbs WHERE hospital_id = $1 ORDER BY name", [req.user.hospital_id])).rows })));
// receiving stock: same name adds to the quantity
router.post("/herbs", wrap(async (req, res) => {
  const b = req.body || {}, name = String(b.name ?? "").trim().slice(0, 80), qty = Number(b.qty ?? 0), re = Number(b.reorder_level ?? 0);
  if (name.length < 2) return bad(res, "Write the herb name.");
  if (!(qty >= 0) || !(re >= 0)) return bad(res, "Quantity cannot be negative.");
  const old = await pool.query("SELECT herb_id FROM ayur_herbs WHERE hospital_id = $1 AND lower(name) = lower($2)", [req.user.hospital_id, name]);
  const r = old.rowCount
    ? await pool.query("UPDATE ayur_herbs SET qty = qty + $2, reorder_level = CASE WHEN $3 > 0 THEN $3 ELSE reorder_level END, updated_at = NOW() WHERE herb_id = $1 RETURNING herb_id, qty", [old.rows[0].herb_id, qty, re])
    : await pool.query("INSERT INTO ayur_herbs (hospital_id, name, unit, qty, reorder_level) VALUES ($1,$2,$3,$4,$5) RETURNING herb_id, qty", [req.user.hospital_id, name, String(b.unit ?? "g").trim().slice(0, 8) || "g", qty, re]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));

router.get("/batches", wrap(async (req, res) => res.json({ success: true, data: (await pool.query(`SELECT b.*, f.name AS formulation FROM ayur_batches b JOIN ayur_formulations f ON f.formulation_id = b.formulation_id WHERE b.hospital_id = $1 ORDER BY b.batch_id DESC LIMIT 200`, [req.user.hospital_id])).rows })));
router.post("/batches", wrap(async (req, res) => {
  const h = req.user.hospital_id, times = Number(req.body?.times);
  if (!(times > 0) || times > 1000) return bad(res, "Say how many times the recipe is made (more than 0).");
  const f = (await pool.query("SELECT * FROM ayur_formulations WHERE formulation_id = $1 AND hospital_id = $2", [Number(req.body?.formulation_id), h])).rows[0];
  if (!f) return bad(res, "Formulation not found.", 404);
  const herbs = (await pool.query("SELECT herb_id, name, qty FROM ayur_herbs WHERE hospital_id = $1", [h])).rows;
  const p = plan(f, times, herbs);
  if (p.short.length) return bad(res, "Not enough stock: " + p.short.map((s) => `${s.herb} (need ${s.need}, have ${s.have})`).join(", "), 409);
  const taken = [];  // take each herb only if still enough; put back what was taken if one fails
  for (const u of p.used) {
    const r = await pool.query("UPDATE ayur_herbs SET qty = qty - $2, updated_at = NOW() WHERE herb_id = $1 AND qty >= $2 RETURNING herb_id", [u.id, u.need]);
    if (!r.rowCount) { for (const t of taken) await pool.query("UPDATE ayur_herbs SET qty = qty + $2 WHERE herb_id = $1", [t.id, t.need]); return bad(res, `Not enough ${u.herb} left. Please try again.`, 409); }
    taken.push(u);
  }
  const no = `AY-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String((await pool.query("SELECT COUNT(*)::int AS n FROM ayur_batches WHERE hospital_id = $1", [h])).rows[0].n + 1).padStart(3, "0")}`;
  const r = await pool.query("INSERT INTO ayur_batches (hospital_id, formulation_id, batch_no, times, used, prepared_by) VALUES ($1,$2,$3,$4,$5,$6) RETURNING batch_id, batch_no", [h, f.formulation_id, no, times, JSON.stringify(p.used.map(({ herb, need }) => ({ herb, qty: need }))), req.user.id ?? null]);
  res.status(201).json({ success: true, data: r.rows[0] });
}));
// quality check: a batch is released only when every check passes
router.put("/batches/:id/qc", wrap(async (req, res) => {
  const q = qcResult(req.body?.qc); if (q.error) return bad(res, q.error);
  const out = Number(req.body?.output_qty);
  if (q.value.passed && !(out > 0)) return bad(res, "Write how much finished medicine you got.");
  const r = await pool.query("UPDATE ayur_batches SET qc = $3, status = $4, output_qty = $5, qc_by = $6, qc_at = NOW(), updated_at = NOW() WHERE batch_id = $1 AND hospital_id = $2 AND status = 'prepared' RETURNING status",
    [Number(req.params.id), req.user.hospital_id, JSON.stringify(q.value.answers), q.value.passed ? "released" : "rejected", q.value.passed ? out : null, req.user.id ?? null]);
  r.rowCount ? res.json({ success: true, status: r.rows[0].status }) : bad(res, "Batch not found or already checked.", 404);
}));
export default router;
