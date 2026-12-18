// Hospital admins turn automatic jobs on and off, and read what they did. Job "all" is the master switch.
import express from "express";
import pool from "../config/database.js";
import { JOBS } from "../services/autopilot.js";

const router = express.Router();
const hospital = (req, res) => (req.user.hospital_id ? req.user.hospital_id : void res.status(400).json({ message: "Sign in as a hospital admin" }));
const safe = (fn) => (req, res, next) => fn(req, res).catch(next); // a database error becomes a 500, not a crash
const time = /^([01]\d|2[0-3]):[0-5]\d$/;

router.get("/", safe(async (req, res) => {
  const id = hospital(req, res);
  if (!id) return;
  const { rows } = await pool.query("SELECT job, enabled, mode, to_char(quiet_from,'HH24:MI') AS quiet_from, to_char(quiet_to,'HH24:MI') AS quiet_to FROM autopilot_settings WHERE hospital_id = $1", [id]);
  res.json(["all", ...JOBS].map((job) => rows.find((r) => r.job === job) ?? { job, enabled: false, mode: "preview", quiet_from: "21:00", quiet_to: "08:00" }));
}));

router.put("/:job", safe(async (req, res) => {
  const id = hospital(req, res);
  if (!id) return;
  const { enabled, mode = "preview", quiet_from = "21:00", quiet_to = "08:00" } = req.body;
  if (!["all", ...JOBS].includes(req.params.job) || typeof enabled !== "boolean" || !["preview", "live"].includes(mode) || !time.test(quiet_from) || !time.test(quiet_to)) {
    return res.status(400).json({ message: "Check the job, mode and times" });
  }
  await pool.query(
    `INSERT INTO autopilot_settings (hospital_id, job, enabled, mode, quiet_from, quiet_to) VALUES ($1,$2,$3,$4,$5,$6)
     ON CONFLICT (hospital_id, job) DO UPDATE SET enabled = $3, mode = $4, quiet_from = $5, quiet_to = $6, updated_at = NOW()`,
    [id, req.params.job, enabled, mode, quiet_from, quiet_to],
  );
  res.json({ job: req.params.job, enabled, mode, quiet_from, quiet_to });
}));

router.get("/log", safe(async (req, res) => {
  const id = hospital(req, res);
  if (!id) return;
  const { rows } = await pool.query("SELECT job, entity, entity_id, action, detail, created_at FROM automation_log WHERE hospital_id = $1 ORDER BY log_id DESC LIMIT $2", [id, Math.min(Number(req.query.limit) || 50, 200)]);
  res.json(rows);
}));

export default router;
