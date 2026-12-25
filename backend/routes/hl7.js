// HL7 settings, the message log, and "send now" (hospital admins only, see middleware/authz.js).
import express from "express";
import pool from "../config/database.js";
import { syncHospital } from "../services/hl7.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("HL7:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const bad = (res, message, code = 400) => res.status(code).json({ success: false, message });
const listening = () => !!process.env.HL7_PORT;

router.get("/settings", wrap(async (req, res) => {
  const s = (await pool.query("SELECT facility, out_host, out_port, enabled_at FROM hl7_settings WHERE hospital_id=$1", [req.user.hospital_id])).rows[0] || {};
  res.json({ success: true, data: s, listener_port: listening() ? Number(process.env.HL7_PORT) : null });
}));

router.put("/settings", wrap(async (req, res) => {
  const facility = String(req.body?.facility || "").trim(), host = String(req.body?.out_host || "").trim(), port = req.body?.out_port === "" || req.body?.out_port == null ? null : Number(req.body.out_port);
  if (!/^[A-Za-z0-9_.-]{2,40}$/.test(facility)) return bad(res, "Facility name: 2 to 40 letters, numbers, dots, dashes or underscores. The other system puts it in MSH-4.");
  if (host && (!/^[A-Za-z0-9_.-]{1,120}$/.test(host) || !Number.isInteger(port) || port < 1 || port > 65535)) return bad(res, "Give both an address and a port from 1 to 65535, or leave both empty to stop sending.");
  const h = req.user.hospital_id;
  if ((await pool.query("SELECT 1 FROM hl7_settings WHERE facility=$1 AND hospital_id<>$2", [facility, h])).rows[0]) return bad(res, "That facility name is already used by another hospital.", 409);
  // sending starts from the moment an address is first saved, so old records are not sent in one burst
  await pool.query(`INSERT INTO hl7_settings (hospital_id, facility, out_host, out_port, enabled_at) VALUES ($1,$2,$3,$4, CASE WHEN $5::boolean THEN NOW() END)
    ON CONFLICT (hospital_id) DO UPDATE SET facility=EXCLUDED.facility, out_host=EXCLUDED.out_host, out_port=EXCLUDED.out_port,
      enabled_at = CASE WHEN EXCLUDED.out_host IS NULL THEN NULL ELSE COALESCE(hl7_settings.enabled_at, NOW()) END, updated_at=NOW()`, [h, facility, host || null, host ? port : null, !!host]);
  res.json({ success: true, message: "Saved." });
}));

router.get("/log", wrap(async (req, res) => res.json({ success: true, data: (await pool.query(
  "SELECT log_id, direction, message_type, control_id, status, detail, created_at FROM hl7_log WHERE hospital_id=$1 ORDER BY log_id DESC LIMIT 100", [req.user.hospital_id])).rows })));

router.post("/sync", wrap(async (req, res) => {
  const s = (await pool.query("SELECT * FROM hl7_settings WHERE hospital_id=$1", [req.user.hospital_id])).rows[0];
  if (!s?.out_host) return bad(res, "Save the address of the other system first.");
  res.json({ success: true, data: await syncHospital(s) });
}));

export default router;
