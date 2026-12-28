// The public patient-portal address for the signed-in hospital: the same page for every hospital, opened on that hospital by its id.
// Nothing secret in it: patients still need a one-time code sent to their own phone.
import express from "express";
import pool from "../config/database.js";
import { portalBase, patientLink } from "../utils/portalUrl.js";

const router = express.Router();

const reply = async (req, res) => {
  const id = req.user.hospital_id;
  if (!id) return res.status(400).json({ message: "Sign in as a hospital user" });
  const base = portalBase(req);
  const h = (await pool.query("SELECT hospital_name, online_booking FROM hospital_info WHERE hospital_id = $1", [id])).rows[0];
  const on = h?.online_booking === true;
  res.json({ hospital_id: id, url: patientLink(base, id, h?.hospital_name), booking_url: `${base}/clinic/${id}`, online_booking: on });
};
router.get("/", (req, res, next) => reply(req, res).catch(next));
// admin only (middleware/authz.js): publish the clinic's doctors, fees and open times on its booking page
router.put("/", (req, res, next) => (async () => {
  if (req.user.hospital_id) await pool.query("UPDATE hospital_info SET online_booking = $2 WHERE hospital_id = $1", [req.user.hospital_id, req.body?.online_booking === true]);
  return reply(req, res);
})().catch(next));

export default router;
