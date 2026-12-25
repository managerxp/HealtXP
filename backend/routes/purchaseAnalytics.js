// Purchase analytics: where the money goes (supplier, department, item, month), what waits for approval, how fast it moves.
import express from "express";
import pool from "../config/database.js";
import { rangeOf, fillMonths, withShare } from "../utils/purchaseAnalytics.js";

const router = express.Router();
const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("PURCHASE ANALYTICS:", e.message); res.status(500).json({ success: false, message: "Something went wrong." }); });
const roles = (u) => String(u?.role).toLowerCase().split(",").map((r) => r.trim());
router.use((req, res, next) => (roles(req.user).some((r) => /^(admin|manager|account|finance|store|purchase)/.test(r)) ? next() : res.status(403).json({ success: false, message: "Only admin, finance and store staff can open purchase analytics." })));

// spend means approved orders made in the range
router.get("/", wrap(async (req, res) => {
  const h = req.user.hospital_id, r = rangeOf(req.query); if (r.error) return res.status(400).json({ success: false, message: r.error });
  const p = [h, r.from, r.to + " 23:59:59"];
  const APPROVED = "o.hospital_id = $1 AND o.status = 'Approved' AND o.created_at >= $2 AND o.created_at <= $3";
  const q = (sql) => pool.query(sql, p).then((x) => x.rows);
  const [months, suppliers, depts, items, status, speed, aging] = await Promise.all([
    q(`SELECT to_char(o.created_at, 'YYYY-MM') AS month, SUM(o.total_amount) AS spend FROM purchase_order o WHERE ${APPROVED} GROUP BY 1`),
    q(`SELECT v.vendor_name AS name, SUM(i.total_amount) AS spend, COUNT(DISTINCT o.po_id)::int AS orders FROM purchase_order o JOIN purchase_order_items i ON i.po_id = o.po_id JOIN vendor_master v ON v.vendor_id = i.vendor_id WHERE ${APPROVED} GROUP BY v.vendor_name ORDER BY spend DESC LIMIT 10`),
    q(`SELECT COALESCE(d.department, 'No department') AS name, SUM(o.total_amount) AS spend, COUNT(*)::int AS orders FROM purchase_order o JOIN purchase_requisition r ON r.pr_id = o.pr_id LEFT JOIN departments d ON d.dept_id = r.department_id WHERE ${APPROVED} GROUP BY 1 ORDER BY spend DESC LIMIT 10`),
    q(`SELECT im.item_name AS name, SUM(i.total_amount) AS spend, SUM(i.qty) AS qty FROM purchase_order o JOIN purchase_order_items i ON i.po_id = o.po_id JOIN item_master im ON im.item_id = i.item_id WHERE ${APPROVED} GROUP BY im.item_name ORDER BY spend DESC LIMIT 10`),
    q(`SELECT 'order' AS kind, o.status, COUNT(*)::int AS n, COALESCE(SUM(o.total_amount), 0) AS value FROM purchase_order o WHERE o.hospital_id = $1 AND o.created_at >= $2 AND o.created_at <= $3 GROUP BY o.status
       UNION ALL SELECT 'requisition', r.status, COUNT(*)::int, 0 FROM purchase_requisition r WHERE r.hospital_id = $1 AND r.created_at >= $2 AND r.created_at <= $3 GROUP BY r.status`),
    q(`SELECT 'requisition' AS kind, ROUND(AVG(EXTRACT(EPOCH FROM (r.approved_at - r.created_at)) / 86400)::numeric, 1) AS days FROM purchase_requisition r WHERE r.hospital_id = $1 AND r.status = 'Approved' AND r.approved_at IS NOT NULL AND r.created_at >= $2 AND r.created_at <= $3
       UNION ALL SELECT 'order', ROUND(AVG(EXTRACT(EPOCH FROM (o.approved_at - o.created_at)) / 86400)::numeric, 1) FROM purchase_order o WHERE o.hospital_id = $1 AND o.status = 'Approved' AND o.approved_at IS NOT NULL AND o.created_at >= $2 AND o.created_at <= $3`),
    pool.query(`SELECT 'requisition' AS kind, COUNT(*)::int AS n FROM purchase_requisition WHERE hospital_id = $1 AND status = 'Pending' AND created_at < NOW() - INTERVAL '7 days'
       UNION ALL SELECT 'order', COUNT(*)::int FROM purchase_order WHERE hospital_id = $1 AND status = 'Pending' AND created_at < NOW() - INTERVAL '7 days'`, [h]).then((x) => x.rows),
  ]);
  const get = (kind, s) => status.find((x) => x.kind === kind && x.status === s);
  const approved = get("order", "Approved"), pending = get("order", "Pending");
  res.json({ success: true, range: r, data: {
    totals: { spend: Number(approved?.value ?? 0), orders: approved?.n ?? 0, avgOrder: approved?.n ? Math.round(Number(approved.value) / approved.n) : 0, pendingValue: Number(pending?.value ?? 0), pendingOrders: pending?.n ?? 0, rejectedOrders: get("order", "Rejected")?.n ?? 0, pendingRequisitions: get("requisition", "Pending")?.n ?? 0, rejectedRequisitions: get("requisition", "Rejected")?.n ?? 0 },
    byMonth: fillMonths(r.from, r.to, months), bySupplier: withShare(suppliers), byDepartment: withShare(depts), topItems: withShare(items).map((i) => ({ ...i, qty: Number(i.qty) })),
    approvalDays: { requisition: speed.find((x) => x.kind === "requisition")?.days == null ? null : Number(speed.find((x) => x.kind === "requisition").days), order: speed.find((x) => x.kind === "order")?.days == null ? null : Number(speed.find((x) => x.kind === "order").days) },
    waitingOverWeek: { requisitions: aging.find((x) => x.kind === "requisition").n, orders: aging.find((x) => x.kind === "order").n },
  } });
}));
export default router;
