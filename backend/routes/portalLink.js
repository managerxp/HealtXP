// The public patient-portal address for the signed-in hospital: the same page for every hospital, opened on that hospital by its id.
// Nothing secret in it: patients still need a one-time code sent to their own phone.
import express from "express";
import pool from "../config/database.js";

const router = express.Router();

const reply = async (req, res) => {
  const id = req.user.hospital_id;
  if (!id) return res.status(400).json({ message: "Sign in as a hospital user" });
  // PORTAL_URL when set (the real public address), else where this request came from
  const base = (process.env.PORTAL_URL || req.get("origin") || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
  const on = (await pool.query("SELECT online_booking FROM hospital_info WHERE hospital_id = $1", [id])).rows[0]?.online_booking === true;
  res.json({ hospital_id: id, url: `${base}/patient-login?h=${id}`, booking_url: `${base}/clinic/${id}`, online_booking: on });
};
router.get("/", (req, res, next) => reply(req, res).catch(next));
// admin only (middleware/authz.js): publish the clinic's doctors, fees and open times on its booking page
router.put("/", (req, res, next) => (async () => {
  if (req.user.hospital_id) await pool.query("UPDATE hospital_info SET online_booking = $2 WHERE hospital_id = $1", [req.user.hospital_id, req.body?.online_booking === true]);
  return reply(req, res);
})().catch(next));

export default router;
