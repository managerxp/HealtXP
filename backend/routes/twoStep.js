// Two-step login with an authenticator app. Each person turns it on for their own account; an admin can switch it off for a
// colleague who lost their phone. Once on, login needs the 6-digit code (or a one-time recovery code) as well as the password.
import express from "express";
import bcryptjs from "bcryptjs";
import pool from "../config/database.js";
import { newSecret, verify, otpauth, newRecoveryCodes, hashCode } from "../utils/totp.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("TWO STEP:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const me = async (req) => (await pool.query("SELECT e.employee_id, e.hospital_id, e.totp_secret, e.totp_enabled, e.totp_recovery, c.email_id, c.password FROM employees e JOIN communication c ON c.contact_id=e.contact_id WHERE e.employee_id=$1 AND e.hospital_id=$2", [req.user?.id, req.user?.hospital_id])).rows[0];

router.get("/status", wrap(async (req, res) => {
  const u = await me(req);
  if (!u) return res.status(404).json({ success: false, message: "Staff account not found" });
  res.json({ success: true, enabled: !!u.totp_enabled, recoveryLeft: (u.totp_recovery || []).length });
}));
router.post("/setup", wrap(async (req, res) => {
  const u = await me(req);
  if (!u) return res.status(404).json({ success: false, message: "Staff account not found" });
  if (u.totp_enabled) return res.status(400).json({ success: false, message: "Two-step login is already on." });
  const secret = newSecret();
  await pool.query("UPDATE employees SET totp_secret=$2 WHERE employee_id=$1", [u.employee_id, secret]);
  res.json({ success: true, secret, uri: otpauth(secret, u.email_id) });
}));
router.post("/enable", wrap(async (req, res) => {
  const u = await me(req);
  if (!u?.totp_secret || u.totp_enabled) return res.status(400).json({ success: false, message: "Start the setup first." });
  if (!verify(u.totp_secret, req.body?.code)) return res.status(400).json({ success: false, message: "That code is not right. Check the code on your phone and try again." });
  const codes = newRecoveryCodes();
  await pool.query("UPDATE employees SET totp_enabled=TRUE, totp_recovery=$2 WHERE employee_id=$1", [u.employee_id, JSON.stringify(codes.map(hashCode))]);
  res.json({ success: true, recoveryCodes: codes });
}));
router.post("/disable", wrap(async (req, res) => {
  const u = await me(req);
  if (!u?.totp_enabled) return res.status(400).json({ success: false, message: "Two-step login is not on." });
  // needs both things: the password and a current code, so someone at an unlocked desk cannot switch it off
  if (!(await bcryptjs.compare(String(req.body?.password || ""), u.password)) || !verify(u.totp_secret, req.body?.code)) return res.status(400).json({ success: false, message: "Password or code is not right." });
  await pool.query("UPDATE employees SET totp_enabled=FALSE, totp_secret=NULL, totp_recovery=NULL WHERE employee_id=$1", [u.employee_id]);
  res.json({ success: true });
}));
// an admin of the same hospital switches it off for a colleague who lost their phone
router.post("/reset/:employeeId", wrap(async (req, res) => {
  if (String(req.user?.role).toLowerCase() !== "admin") return res.status(403).json({ success: false, message: "Only an admin can do this." });
  const r = await pool.query("UPDATE employees SET totp_enabled=FALSE, totp_secret=NULL, totp_recovery=NULL WHERE employee_id=$1 AND hospital_id=$2 RETURNING employee_id", [Number(req.params.employeeId), req.user.hospital_id]);
  if (!r.rowCount) return res.status(404).json({ success: false, message: "Staff member not found" });
  res.json({ success: true });
}));
export default router;

// Used by login: null when fine, or the message to show. Marks a recovery code as used.
export async function checkSecondStep(user, code) {
  if (!user.totp_enabled) return null;
  const c = String(code || "").trim();
  if (!c) return "Enter the 6-digit code from your authenticator app.";
  if (verify(user.totp_secret, c)) return null;
  const h = hashCode(c), left = user.totp_recovery || [];
  if (left.includes(h)) { await pool.query("UPDATE employees SET totp_recovery=$2 WHERE employee_id=$1", [user.employee_id, JSON.stringify(left.filter((x) => x !== h))]); return null; }
  return "That code is not right.";
}
