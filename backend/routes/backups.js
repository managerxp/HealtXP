// Backups screen API. Platform admin only (the ADMIN_EMAIL login): a dump contains every clinic's data.
import express from "express";
import { listBackups, runBackup, backupPath } from "../services/backup.js";

const router = express.Router();
router.use((req, res, next) => {
  const ok = process.env.ADMIN_EMAIL && String(req.user?.email).toLowerCase() === process.env.ADMIN_EMAIL.toLowerCase() && !req.user?.hospital_id;
  return ok ? next() : res.status(403).json({ success: false, message: "Only the platform administrator can manage backups." });
});
router.get("/", (req, res) => res.json({ success: true, ...listBackups() }));
router.post("/run", async (req, res) => {
  try { res.json({ success: true, ...(await runBackup()) }); }
  catch (e) { res.status(500).json({ success: false, message: e.message }); }
});
router.get("/download/:name", (req, res) => {
  const p = backupPath(req.params.name);
  if (!p) return res.status(404).json({ success: false, message: "Backup not found" });
  res.download(p);
});
export default router;
