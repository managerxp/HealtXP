// The public patient-portal address for the signed-in hospital: the same page for every hospital, opened on that hospital by its id.
// Nothing secret in it: patients still need a one-time code sent to their own phone.
import express from "express";

const router = express.Router();

router.get("/", (req, res) => {
  const id = req.user.hospital_id;
  if (!id) return res.status(400).json({ message: "Sign in as a hospital user" });
  // PORTAL_URL when set (the real public address), else where this request came from
  const base = (process.env.PORTAL_URL || req.get("origin") || `${req.protocol}://${req.get("host")}`).replace(/\/$/, "");
  res.json({ hospital_id: id, url: `${base}/patient-login?h=${id}` });
});

export default router;
