// Radiology flags: critical findings that must be told to the doctor, and the log of who was told.
import express from "express";
import pool from "../config/database.js";
import { suggestFlag, validateInform, overdue, COMMON_CRITICAL, METHODS } from "../utils/radFlags.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("RADFLAGS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
const bad = (res, m, c = 400) => res.status(c).json({ success: false, message: m });
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|doctor|nurse|radiolog|technician|consultant)/.test(r)) ? next() : bad(res, "Only clinical staff can open radiology alerts.", 403)));

router.get("/options", (req, res) => res.json({ success: true, common: COMMON_CRITICAL, methods: METHODS }));
router.post("/suggest", (req, res) => res.json({ success: true, data: suggestFlag(req.body?.impression, req.body?.findings) }));

router.get("/critical", wrap(async (req, res) => {
  const h = req.user.hospital_id, all = req.query.status === "all";
  const rows = (await pool.query(`SELECT a.*, io.test_name, io.test_type, p.first_name, p.last_name, p.umr_no, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS ordered_by_name
    FROM radiology_critical_alerts a JOIN investigation_orders io ON io.order_id = a.order_id JOIN patients p ON p.patient_id = a.patient_id LEFT JOIN employees e ON e.employee_id = io.ordered_by
    WHERE a.hospital_id = $1 ${all ? "" : "AND a.informed_at IS NULL"} ORDER BY a.informed_at IS NULL DESC, a.flagged_at DESC LIMIT 300`, [h])).rows;
  const data = rows.map((a) => ({ orderId: a.order_id, patient: `${a.first_name} ${a.last_name}`, umr_no: a.umr_no, study: a.test_name, finding: a.finding, flaggedAt: a.flagged_at, flaggedBy: a.flagged_by_name, orderedBy: a.ordered_by_name, informedTo: a.informed_to, informedBy: a.informed_by_name, informedAt: a.informed_at, method: a.method, note: a.note, overdue: overdue(a) }));
  res.json({ success: true, data, counts: { open: data.filter((d) => !d.informedAt).length, overdue: data.filter((d) => d.overdue).length } });
}));
router.post("/critical/:orderId/inform", wrap(async (req, res) => {
  const v = validateInform(req.body); if (v.error) return bad(res, v.error);
  const x = v.value, r = await pool.query(`UPDATE radiology_critical_alerts SET informed_to = $3, method = $4, note = $5, informed_by_name = $6, informed_by_user = $7, informed_at = NOW(), updated_at = NOW()
    WHERE order_id = $1 AND hospital_id = $2 AND informed_at IS NULL RETURNING order_id`, [Number(req.params.orderId), req.user.hospital_id, x.informed_to, x.method, x.note, req.user.name ?? null, req.user.id ?? null]);
  if (r.rowCount) return res.json({ success: true });
  const e = (await pool.query("SELECT informed_at FROM radiology_critical_alerts WHERE order_id = $1 AND hospital_id = $2", [Number(req.params.orderId), req.user.hospital_id])).rows[0];
  e ? bad(res, "This alert is already closed.", 409) : bad(res, "Alert not found.", 404);
}));
export default router;
