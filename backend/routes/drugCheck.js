import express from "express";
import { checkDrugs } from "../utils/drugCheck.js";

const router = express.Router();
const list = (v) => (Array.isArray(v) ? v : []).slice(0, 60);
// { medicines: ["name", ...], allergies: "text", current: "text" } → { warnings: [...] }
router.post("/", (req, res) => {
  const b = req.body || {};
  res.json({ success: true, warnings: checkDrugs({ medicines: list(b.medicines), allergies: String(b.allergies || "").slice(0, 500), current: String(b.current || "").slice(0, 1000) }) });
});
export default router;
