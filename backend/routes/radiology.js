// Radiology: the X-ray, scan and ultrasound orders doctors already place (investigation_orders, test_type <> 'lab'),
// plus the images, the written report and the radiologist's sign-off.
import express from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import pool from "../config/database.js";
import { validateFlag } from "../utils/radFlags.js";

const router = express.Router();
const safe = (fn) => (req, res, next) => fn(req, res).catch(next);
const upload = multer({
  storage: multer.diskStorage({
    destination: "uploads/radiology/",
    filename: (req, file, cb) => cb(null, `rad-${Date.now()}-${Math.round(Math.random() * 1e9)}${path.extname(file.originalname).toLowerCase()}`),
  }),
  fileFilter: (req, file, cb) => cb(null, /^image\/|^application\/pdf$/.test(file.mimetype) || path.extname(file.originalname).toLowerCase() === ".dcm"),
  limits: { fileSize: 25 * 1024 * 1024 },
});
fs.mkdirSync("uploads/radiology", { recursive: true });

const ORDER = `
  SELECT io.order_id, io.test_type, io.test_name, io.priority, io.status, io.created_at, io.completed_at, io.findings, io.impression,
         io.reported_at, io.result_file_url, io.patient_id, io.umr_no, io.rad_flag, io.rad_flag_finding, io.verified_at, io.verify_note,
         (SELECT TRIM(CONCAT_WS(' ', v.first_name, v.last_name)) FROM employees v WHERE v.employee_id = io.verified_by) AS verified_by_name,
         TRIM(CONCAT_WS(' ', p.first_name, p.last_name)) AS patient_name, p.age, p.gender,
         TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS ordered_by_name,
         TRIM(CONCAT_WS(' ', r.first_name, r.last_name)) AS reported_by_name,
         (SELECT COUNT(*)::int FROM radiology_images i WHERE i.order_id = io.order_id) AS image_count
    FROM investigation_orders io
    LEFT JOIN patients p ON p.patient_id = io.patient_id
    LEFT JOIN employees e ON e.employee_id = io.ordered_by
    LEFT JOIN employees r ON r.employee_id = io.reported_by`;

router.get("/worklist", safe(async (req, res) => {
  const status = ["ordered", "in_progress", "completed"].includes(req.query.status) ? req.query.status : null;
  const { rows } = await pool.query(
    `${ORDER} WHERE io.test_type <> 'lab' AND io.status <> 'cancelled' AND ($1::text IS NULL OR io.status = $1)
      ORDER BY (io.status = 'completed'), (io.priority = 'stat') DESC, (io.priority = 'urgent') DESC, io.created_at DESC LIMIT 300`, [status]);
  res.json({ data: rows });
}));

router.get("/:id", safe(async (req, res) => {
  const { rows } = await pool.query(`${ORDER} WHERE io.order_id = $1 AND io.test_type <> 'lab'`, [req.params.id]);
  if (!rows[0]) return res.status(404).json({ message: "Order not found" });
  const images = (await pool.query("SELECT image_id, file_url, caption FROM radiology_images WHERE order_id = $1 ORDER BY image_id", [req.params.id])).rows;
  // a file attached on the older Add result screen still shows up
  if (rows[0].result_file_url && !images.some((i) => i.file_url === rows[0].result_file_url))
    images.unshift({ image_id: null, file_url: rows[0].result_file_url, caption: "Earlier upload" });
  res.json({ data: { ...rows[0], images } });
}));

const open = async (id) => (await pool.query("SELECT status FROM investigation_orders WHERE order_id = $1 AND test_type <> 'lab'", [id])).rows[0];

router.post("/:id/images", upload.array("images", 12), safe(async (req, res) => {
  const order = await open(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.status === "completed") return res.status(409).json({ message: "This report is signed. Images can no longer be added." });
  if (!req.files?.length) return res.status(400).json({ message: "Choose an image or PDF file" });
  for (const f of req.files)
    await pool.query("INSERT INTO radiology_images (hospital_id, order_id, file_url) VALUES ($1, $2, $3)", [req.user.hospital_id, req.params.id, `/uploads/radiology/${f.filename}`]);
  await pool.query("UPDATE investigation_orders SET status = 'in_progress', updated_at = NOW() WHERE order_id = $1 AND status = 'ordered'", [req.params.id]);
  res.status(201).json({ added: req.files.length });
}));

router.delete("/images/:imageId", safe(async (req, res) => {
  const { rowCount } = await pool.query(
    `DELETE FROM radiology_images i USING investigation_orders io WHERE i.image_id = $1 AND io.order_id = i.order_id AND io.status <> 'completed'`, [req.params.imageId]);
  res.status(rowCount ? 200 : 409).json({ message: rowCount ? "Removed" : "Not found, or the report is already signed" });
}));

// Save a draft, or sign it off with final: true. A signed report is locked.
// ponytail: no addendum flow; add one if hospitals need to amend signed reports.
router.put("/:id/report", safe(async (req, res) => {
  const order = await open(req.params.id);
  if (!order) return res.status(404).json({ message: "Order not found" });
  if (order.status === "completed") return res.status(409).json({ message: "This report is already signed" });
  const findings = String(req.body.findings ?? "").trim(), impression = String(req.body.impression ?? "").trim();
  const final = req.body.final === true;
  if (final && !impression) return res.status(400).json({ message: "Write the impression before signing" });
  const f = validateFlag(req.body, impression, findings);
  if (f.error) return res.status(400).json({ message: f.error });
  if (final) await pool.query("UPDATE investigation_orders SET rad_flag = $2, rad_flag_finding = $3 WHERE order_id = $1", [req.params.id, f.value.flag, f.value.finding]);
  await pool.query(
    final
      ? `UPDATE investigation_orders SET findings = $2, impression = $3, status = 'completed', reported_by = $4, reported_at = NOW(), completed_at = NOW(),
           result_file_url = COALESCE(result_file_url, (SELECT file_url FROM radiology_images WHERE order_id = $1 ORDER BY image_id LIMIT 1)), updated_at = NOW() WHERE order_id = $1`
      : `UPDATE investigation_orders SET findings = $2, impression = $3, status = CASE WHEN status = 'ordered' THEN 'in_progress' ELSE status END, updated_at = NOW() WHERE order_id = $1`,
    final ? [req.params.id, findings, impression, req.user.id] : [req.params.id, findings, impression]);
  // a critical finding opens an alert until someone records who the doctor was told
  if (final && f.value.flag === "critical") {
    const o = (await pool.query("SELECT hospital_id, patient_id FROM investigation_orders WHERE order_id = $1", [req.params.id])).rows[0];
    await pool.query("INSERT INTO radiology_critical_alerts (hospital_id, order_id, patient_id, finding, flagged_by_name) VALUES ($1,$2,$3,$4,$5) ON CONFLICT (order_id) DO NOTHING", [o.hospital_id, req.params.id, o.patient_id, f.value.finding, req.user.name ?? null]);
  }
  res.json({ message: final ? "Report signed" : "Draft saved", flag: final ? f.value.flag : undefined });
}));

// A second doctor reads a signed report and records agreement. Optional: nothing waits for it.
router.post("/:id/verify", safe(async (req, res) => {
  if (!String(req.user?.role).toLowerCase().split(",").some((r) => /^(doctor|consultant|visiting doctor|radiologist)$/.test(r.trim()))) return res.status(403).json({ message: "Only a doctor can verify a report" });
  const { rowCount } = await pool.query(
    `UPDATE investigation_orders SET verified_by = $2, verified_at = NOW(), verify_note = $3, updated_at = NOW()
      WHERE order_id = $1 AND hospital_id = $4 AND test_type <> 'lab' AND status = 'completed' AND verified_at IS NULL AND reported_by IS DISTINCT FROM $2`,
    [Number(req.params.id) || 0, req.user.id, String(req.body?.note || "").trim().slice(0, 500) || null, req.user.hospital_id]);
  if (!rowCount) return res.status(409).json({ message: "A report is verified once, after signing, by a doctor who did not write it" });
  res.json({ message: "Report verified" });
}));

export default router;
