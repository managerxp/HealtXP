// NABH-style safety registers: report, list, close with the action taken, export to CSV, monthly numbers.
import express from "express";
import pool from "../config/database.js";
import { may } from "../utils/clinicalAccess.js";
import { REGISTERS, SEVERITY, validateEntry, stockAfter } from "../utils/safetyRegisters.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("SAFETY LOGS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const isAdmin = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim()).includes("admin");

// the legal registers name patients, so not every member of staff may open them; incident reporting stays open to all
const PRIVATE = { death: [], mlc: [], controlled_drug: ["pharmacy"] };
const allowed = (u, kind) => !PRIVATE[kind] || may(u, ...PRIVATE[kind]);
const hidden = (u) => Object.keys(PRIVATE).filter((k) => !allowed(u, k));

router.get("/kinds", (req, res) => res.json({ success: true, severity: SEVERITY, kinds: Object.entries(REGISTERS).filter(([key]) => allowed(req.user, key)).map(([key, r]) => ({ key, label: r.label, severity: r.severity, fields: r.fields, auto: !!r.auto, print: !!r.print, whenLabel: r.whenLabel })) }));

function filters(req) {
  const w = ["hospital_id = $1"], v = [req.user.hospital_id];
  const add = (sql, val) => { v.push(val); w.push(sql.replace("?", `$${v.length}`)); };
  add("NOT (kind = ANY(?))", hidden(req.user));
  if (REGISTERS[req.query.kind]) add("kind = ?", req.query.kind);
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.from || "")) add("happened_at >= ?", req.query.from);
  if (/^\d{4}-\d{2}-\d{2}$/.test(req.query.to || "")) add("happened_at < (?::date + 1)", req.query.to);
  if (["open", "closed"].includes(req.query.status)) add("status = ?", req.query.status);
  return { where: w.join(" AND "), v };
}
const COLS = "log_id, kind, happened_at, location, summary, severity, details, status, action_taken, reported_by_name, closed_by_name, closed_at, created_at";

router.get("/", wrap(async (req, res) => {
  const { where, v } = filters(req);
  res.json({ success: true, data: (await pool.query(`SELECT ${COLS} FROM safety_logs WHERE ${where} ORDER BY happened_at DESC, log_id DESC LIMIT 500`, v)).rows });
}));

router.post("/", wrap(async (req, res) => {
  const kind = req.body?.kind;
  if (!allowed(req.user, kind)) return res.status(403).json({ success: false, message: "Your role does not include this register." });
  const r = validateEntry(kind, req.body || {});
  if (r.error) return res.status(400).json({ success: false, message: r.error });
  const when = req.body.happenedAt ? new Date(req.body.happenedAt) : new Date();
  if (isNaN(when) || when > new Date(Date.now() + 5 * 60000)) return res.status(400).json({ success: false, message: "Choose a date and time that is not in the future" });
  const by = String(req.user.name || [req.user.first_name, req.user.last_name].filter(Boolean).join(" ") || req.user.email || "").slice(0, 120);
  const insert = async (db) => (await db.query(`INSERT INTO safety_logs (hospital_id, kind, happened_at, location, summary, severity, details, reported_by, reported_by_name)
    VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING ${COLS}`, [req.user.hospital_id, kind, when, String(req.body.location || "").slice(0, 120) || null, r.summary, r.severity, JSON.stringify(r.details), req.user.id || null, by])).rows[0];
  if (kind !== "controlled_drug") return res.status(201).json({ success: true, data: await insert(pool) });
  // one entry per drug at a time, so two people saving together cannot both use the same stock
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    r.details.drug = r.details.drug.replace(/\s+/g, " ");
    await client.query("SELECT pg_advisory_xact_lock($1, hashtext($2))", [req.user.hospital_id, r.details.drug.toLowerCase()]);
    const last = (await client.query("SELECT details FROM safety_logs WHERE hospital_id=$1 AND kind='controlled_drug' AND lower(details->>'drug')=lower($2) ORDER BY log_id DESC LIMIT 1", [req.user.hospital_id, r.details.drug])).rows[0]?.details;
    const stock = stockAfter(last, r.details);
    if (stock.error) { await client.query("ROLLBACK"); return res.status(400).json({ success: false, message: stock.error }); }
    if (last) r.details.drug = last.drug;
    r.details.balance = stock.balance;
    r.summary = REGISTERS[kind].auto(r.details);
    const row = await insert(client);
    await client.query("COMMIT");
    res.status(201).json({ success: true, data: row });
  } catch (e) {
    await client.query("ROLLBACK");
    throw e;
  } finally {
    client.release();
  }
}));

// the only change an entry ever gets: closed, with what was done about it
router.put("/:id/close", wrap(async (req, res) => {
  if (!isAdmin(req.user)) return res.status(403).json({ success: false, message: "Only an admin can close an entry." });
  const action = String(req.body?.actionTaken || "").trim().slice(0, 1000);
  if (!action) return res.status(400).json({ success: false, message: "Write the action taken." });
  const by = String(req.user.name || req.user.email || "").slice(0, 120);
  const r = await pool.query(`UPDATE safety_logs SET status='closed', action_taken=$3, closed_by_name=$4, closed_at=NOW(), updated_at=NOW() WHERE log_id=$2 AND hospital_id=$1 AND status='open' RETURNING ${COLS}`, [req.user.hospital_id, Number(req.params.id), action, by]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: "Open entry not found" });
  res.json({ success: true, data: r.rows[0] });
}));

router.get("/summary", wrap(async (req, res) => {
  const h = req.user.hospital_id;
  const by = (await pool.query("SELECT to_char(happened_at,'YYYY-MM') AS month, kind, COUNT(*)::int n, COUNT(*) FILTER (WHERE status='open')::int open FROM safety_logs WHERE hospital_id=$1 AND NOT (kind = ANY($2)) AND happened_at > NOW() - INTERVAL '12 months' GROUP BY 1,2 ORDER BY 1 DESC, 2", [h, hidden(req.user)])).rows;
  const hh = (await pool.query("SELECT to_char(happened_at,'YYYY-MM') AS month, SUM((details->>'observed')::numeric) obs, SUM((details->>'compliant')::numeric) ok FROM safety_logs WHERE hospital_id=$1 AND kind='hand_hygiene' AND happened_at > NOW() - INTERVAL '12 months' GROUP BY 1 ORDER BY 1 DESC", [h])).rows
    .map((r) => ({ month: r.month, observed: Number(r.obs), compliant: Number(r.ok), percent: r.obs > 0 ? Math.round((r.ok / r.obs) * 1000) / 10 : null }));
  res.json({ success: true, byMonth: by, handHygiene: hh });
}));

export const csv = (v) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
router.get("/export.csv", wrap(async (req, res) => {
  const { where, v } = filters(req);
  const rows = (await pool.query(`SELECT ${COLS} FROM safety_logs WHERE ${where} ORDER BY happened_at, log_id`, v)).rows;
  const head = ["Entry no", "Register", "Happened", "Place", "Summary", "Seriousness", "Details", "Status", "Action taken", "Reported by", "Closed by", "Closed on"];
  const lines = rows.map((r) => [r.log_id, REGISTERS[r.kind]?.label || r.kind, new Date(r.happened_at).toISOString(), r.location, r.summary, r.severity,
    Object.entries(r.details || {}).map(([k, x]) => `${REGISTERS[r.kind]?.fields.find((f) => f.key === k)?.label || k}: ${x}`).join("; "), r.status, r.action_taken, r.reported_by_name, r.closed_by_name, r.closed_at ? new Date(r.closed_at).toISOString() : ""].map(csv).join(","));
  res.setHeader("Content-Type", "text/csv; charset=utf-8"); res.setHeader("Content-Disposition", 'attachment; filename="safety-register.csv"');
  res.send([head.map(csv).join(","), ...lines].join("\r\n"));
}));
export default router;
