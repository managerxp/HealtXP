// Eye care: vision, slit lamp and fundus, images, IOL calculator, surgery plans, follow-ups.
import express from "express";
import multer from "multer";
import pool from "../config/database.js";
import { validateEntry, summarize, srk2, VA, NEAR, EXAM, PROCEDURES, ANAESTHESIA, IMAGE_TYPES } from "../utils/eye.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("EYE:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const isAdmin = (u) => roles(u).includes("admin");
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|optometrist|ophthal|consultant)/.test(r)) ? next() : res.status(403).json({ success: false, message: "Only clinical staff can open eye records." })));
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024, files: 1 } });
const sniff = (b) => (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff ? "image/jpeg" : b.slice(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ? "image/png" : null);

router.get("/forms", (req, res) => res.json({ success: true, va: VA, near: NEAR, exam: EXAM, procedures: PROCEDURES, anaesthesia: ANAESTHESIA, imageTypes: IMAGE_TYPES }));
router.post("/iol", (req, res) => { const r = srk2(req.body || {}); r.error ? res.status(400).json({ success: false, message: r.error }) : res.json({ success: true, data: r }); });

// every open follow-up in the clinic, overdue first
router.get("/followups", wrap(async (req, res) => {
  const rows = (await pool.query(
    `SELECT r.record_id, r.patient_id, r.details, p.first_name, p.last_name, p.umr_no FROM eye_records r JOIN patients p ON p.patient_id = r.patient_id
      WHERE r.hospital_id = $1 AND r.kind = 'followup' AND r.details->>'status' = 'open' ORDER BY r.details->>'due_date' LIMIT 200`, [req.user.hospital_id])).rows;
  const day = new Date().toISOString().slice(0, 10);
  res.json({ success: true, data: rows.map((r) => ({ record_id: r.record_id, patient_id: r.patient_id, name: `${r.first_name} ${r.last_name}`, umr_no: r.umr_no, ...r.details, overdue: r.details.due_date < day })) });
}));

router.get("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), h = req.user.hospital_id;
  const patient = (await pool.query("SELECT patient_id, umr_no, first_name, last_name, age, gender, allergies FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, h])).rows[0];
  if (!patient) return res.status(404).json({ success: false, message: "Patient not found." });
  const records = (await pool.query("SELECT * FROM eye_records WHERE patient_id = $1 AND hospital_id = $2 ORDER BY recorded_at DESC LIMIT 1000", [id, h])).rows;
  const images = (await pool.query("SELECT image_id, eye, image_type, taken_at, notes, recorded_by_name FROM eye_images WHERE patient_id = $1 AND hospital_id = $2 ORDER BY taken_at DESC LIMIT 200", [id, h])).rows;
  res.json({ success: true, patient, records, images, summary: summarize(records) });
}));

router.post("/patient/:id", wrap(async (req, res) => {
  const id = Number(req.params.id), b = req.body || {};
  const v = validateEntry(b.kind, b); if (v.error) return res.status(400).json({ success: false, message: v.error });
  const at = b.recordedAt ? new Date(b.recordedAt) : new Date();
  if (isNaN(at) || at.getTime() > Date.now() + 5 * 60000) return res.status(400).json({ success: false, message: "The date and time cannot be in the future." });
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, req.user.hospital_id])).rowCount) return res.status(404).json({ success: false, message: "Patient not found." });
  const row = (await pool.query(`INSERT INTO eye_records (hospital_id, patient_id, kind, recorded_at, details, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
    [req.user.hospital_id, id, b.kind, at, JSON.stringify(v.details), v.notes, req.user.id ?? null, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));

// a plan or follow-up changes status (done, cancelled)
router.patch("/record/:id/status", wrap(async (req, res) => {
  const r = (await pool.query("SELECT kind, details FROM eye_records WHERE record_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  const allowed = r?.kind === "plan" ? ["planned", "done", "cancelled"] : r?.kind === "followup" ? ["open", "done"] : null;
  if (!allowed) return res.status(404).json({ success: false, message: "Only surgery plans and follow-ups have a status." });
  if (!allowed.includes(req.body.status)) return res.status(400).json({ success: false, message: `Status must be ${allowed.join(", ")}.` });
  await pool.query("UPDATE eye_records SET details = details || $2::jsonb WHERE record_id = $1", [Number(req.params.id), JSON.stringify({ status: req.body.status })]);
  res.json({ success: true });
}));

router.delete("/record/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT recorded_by FROM eye_records WHERE record_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return res.status(404).json({ success: false, message: "Entry not found." });
  if (!isAdmin(req.user) && r.recorded_by !== req.user.id) return res.status(403).json({ success: false, message: "Only the person who entered it, or an admin, can remove it." });
  await pool.query("DELETE FROM eye_records WHERE record_id = $1", [Number(req.params.id)]);
  res.json({ success: true });
}));

// images live in the database and are served only to signed-in staff of the same clinic (never as a public file)
router.post("/patient/:id/image", upload.single("file"), wrap(async (req, res) => {
  const id = Number(req.params.id);
  if (!req.file) return res.status(400).json({ success: false, message: "Choose an image (JPEG or PNG, up to 8 MB)." });
  const mime = sniff(req.file.buffer); if (!mime) return res.status(400).json({ success: false, message: "Only JPEG or PNG images are accepted." });
  if (!["right", "left"].includes(req.body.eye)) return res.status(400).json({ success: false, message: "Choose which eye." });
  if (!IMAGE_TYPES.includes(req.body.image_type)) return res.status(400).json({ success: false, message: "Choose the image type." });
  if (!(await pool.query("SELECT 1 FROM patients WHERE patient_id = $1 AND hospital_id = $2", [id, req.user.hospital_id])).rowCount) return res.status(404).json({ success: false, message: "Patient not found." });
  const row = (await pool.query(`INSERT INTO eye_images (hospital_id, patient_id, eye, image_type, mime, data, notes, recorded_by, recorded_by_name) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING image_id, eye, image_type, taken_at`,
    [req.user.hospital_id, id, req.body.eye, req.body.image_type, mime, req.file.buffer, String(req.body.notes || "").slice(0, 300) || null, req.user.id ?? null, req.user.name ?? null])).rows[0];
  res.status(201).json({ success: true, data: row });
}));
router.get("/image/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT mime, data FROM eye_images WHERE image_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return res.status(404).json({ success: false, message: "Image not found." });
  res.set({ "Content-Type": r.mime, "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=300" }).send(r.data);
}));
router.delete("/image/:id", wrap(async (req, res) => {
  const r = (await pool.query("SELECT recorded_by FROM eye_images WHERE image_id = $1 AND hospital_id = $2", [Number(req.params.id), req.user.hospital_id])).rows[0];
  if (!r) return res.status(404).json({ success: false, message: "Image not found." });
  if (!isAdmin(req.user) && r.recorded_by !== req.user.id) return res.status(403).json({ success: false, message: "Only the person who added it, or an admin, can remove it." });
  await pool.query("DELETE FROM eye_images WHERE image_id = $1", [Number(req.params.id)]);
  res.json({ success: true });
}));
export default router;
