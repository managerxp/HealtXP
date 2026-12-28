// Purchase requisitions and orders with approval. Serves the existing Purchase screens (they had no server behind them).
import express from "express";
import pool from "../config/database.js";
import { validateRequisition, validateOrder, canDecide, isApprover, roleList, validateSettings } from "../utils/purchase.js";

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => { console.error("PURCHASE:", e.message); res.status(500).json({ success: false, error: "Something went wrong." }); });
// the existing screens read error.response.data.error
const bad = (res, m, c = 400) => res.status(c).json({ success: false, error: m, message: m });
const notPatient = (req, res, next) => (roleList(req.user).some((r) => /^patient/i.test(r)) ? bad(res, "Not allowed.", 403) : next());
const cfgOf = async (h) => { const s = (await pool.query("SELECT po_limit, allow_self_approval FROM purchase_settings WHERE hospital_id = $1", [h])).rows[0]; return { po_limit: Number(s?.po_limit ?? 50000), allow_self_approval: s?.allow_self_approval ?? false }; };
const numberFor = async (c, h, table, col, prefix) => {
  await c.query("SELECT pg_advisory_xact_lock($1)", [h * 10 + (prefix === "PR" ? 1 : 2)]);
  const n = (await c.query(`SELECT COALESCE(MAX(NULLIF(regexp_replace(split_part(${col}, '-', 3), '\\D', '', 'g'), '')::int), 0) + 1 AS n FROM ${table} WHERE hospital_id = $1`, [h])).rows[0].n;
  return `${prefix}-${h}-${String(n).padStart(4, "0")}`;
};
// row security hides other hospitals' rows, so count what this hospital can really see
const ownsAll = async (table, col, ids, h) => { const u = [...new Set(ids)]; return (await pool.query(`SELECT COUNT(*)::int AS n FROM ${table} WHERE ${col} = ANY($1) AND hospital_id = $2`, [u, h])).rows[0].n === u.length; };
const tx = async (fn) => { const c = await pool.connect(); try { await c.query("BEGIN"); const r = await fn(c); await c.query("COMMIT"); return r; } catch (e) { await c.query("ROLLBACK"); throw e; } finally { c.release(); } };

// ---------------- requisitions ----------------
export const prRouter = express.Router();
prRouter.use(notPatient);
const PR_SELECT = "SELECT r.*, d.department AS department_name FROM purchase_requisition r LEFT JOIN departments d ON d.dept_id = r.department_id";
const prItems = async (id) => (await pool.query(`SELECT i.pri_id, i.item_id, im.item_code, im.item_name, im.category_id, im.subcategory_id, i.uom_id, u.uom_name, i.pack_size, i.requested_qty, i.remarks, NULL::text AS specifications FROM purchase_requisition_items i JOIN item_master im ON im.item_id = i.item_id LEFT JOIN uom_master u ON u.uom_id = i.uom_id WHERE i.pr_id = $1 ORDER BY i.pri_id`, [id])).rows;
const getPR = async (id, h) => (await pool.query(`${PR_SELECT} WHERE r.pr_id = $1 AND r.hospital_id = $2`, [Number(id), h])).rows[0];

prRouter.get("/", wrap(async (req, res) => res.json((await pool.query(`${PR_SELECT} WHERE r.hospital_id = $1 ORDER BY r.pr_id DESC LIMIT 500`, [req.user.hospital_id])).rows)));
prRouter.get("/pending", wrap(async (req, res) => res.json((await pool.query(`${PR_SELECT} WHERE r.hospital_id = $1 AND r.status = 'Pending' ORDER BY r.pr_id`, [req.user.hospital_id])).rows)));
// approved and not yet turned into an order
prRouter.get("/approved", wrap(async (req, res) => res.json((await pool.query(`${PR_SELECT} WHERE r.hospital_id = $1 AND r.status = 'Approved' AND NOT EXISTS (SELECT 1 FROM purchase_order o WHERE o.pr_id = r.pr_id AND o.status <> 'Rejected') ORDER BY r.pr_id`, [req.user.hospital_id])).rows)));
prRouter.get("/settings", wrap(async (req, res) => res.json({ success: true, data: await cfgOf(req.user.hospital_id) })));
prRouter.put("/settings", wrap(async (req, res) => {
  if (!roleList(req.user).some((r) => /^admin/i.test(r))) return bad(res, "Only an admin can change approval settings.", 403);
  const v = validateSettings(req.body); if (v.error) return bad(res, v.error);
  await pool.query("INSERT INTO purchase_settings (hospital_id, po_limit, allow_self_approval) VALUES ($1,$2,$3) ON CONFLICT (hospital_id) DO UPDATE SET po_limit = $2, allow_self_approval = $3, updated_at = NOW()", [req.user.hospital_id, v.value.po_limit, v.value.allow_self_approval]);
  res.json({ success: true });
}));
prRouter.get("/:id", wrap(async (req, res) => {
  const pr = await getPR(req.params.id, req.user.hospital_id); if (!pr) return bad(res, "Requisition not found.", 404);
  res.json({ success: true, data: { ...pr, items: await prItems(pr.pr_id) } });
}));
const saveItems = async (c, id, items) => { for (const x of items) await c.query("INSERT INTO purchase_requisition_items (pr_id, item_id, uom_id, pack_size, requested_qty, remarks) VALUES ($1,$2,$3,$4,$5,$6)", [id, x.item_id, x.uom_id, x.pack_size, x.qty, x.remarks]); };
prRouter.post("/", wrap(async (req, res) => {
  const v = validateRequisition(req.body); if (v.error) return bad(res, v.error);
  const h = req.user.hospital_id, x = v.value;
  if (!(await ownsAll("item_master", "item_id", x.items.map((i) => i.item_id), h))) return bad(res, "Choose items from your own item list.");
  const row = await tx(async (c) => {
    const no = await numberFor(c, h, "purchase_requisition", "pr_no", "PR");
    const pr = (await c.query("INSERT INTO purchase_requisition (hospital_id, pr_no, department_id, priority, justification, status, current_status, created_by, created_by_user) VALUES ($1,$2,$3,$4,$5,'Pending','Waiting for approval',$6,$7) RETURNING pr_id, pr_no", [h, no, x.department_id, x.priority, x.justification, req.user.name ?? null, req.user.id ?? null])).rows[0];
    await saveItems(c, pr.pr_id, x.items); return pr;
  });
  res.status(201).json({ success: true, data: row });
}));
prRouter.put("/:id", wrap(async (req, res) => {
  const v = validateRequisition(req.body); if (v.error) return bad(res, v.error);
  const h = req.user.hospital_id, pr = await getPR(req.params.id, h); if (!pr) return bad(res, "Requisition not found.", 404);
  if (pr.status !== "Pending") return bad(res, "Only a requisition that is waiting for approval can be edited.", 409);
  const x = v.value;
  if (!(await ownsAll("item_master", "item_id", x.items.map((i) => i.item_id), h))) return bad(res, "Choose items from your own item list.");
  await tx(async (c) => {
    await c.query("UPDATE purchase_requisition SET department_id = $3, priority = $4, justification = $5, updated_by = $6, updated_at = NOW() WHERE pr_id = $1 AND hospital_id = $2", [pr.pr_id, h, x.department_id, x.priority, x.justification, req.user.name ?? null]);
    await c.query("DELETE FROM purchase_requisition_items WHERE pr_id = $1", [pr.pr_id]); await saveItems(c, pr.pr_id, x.items);
  });
  res.json({ success: true });
}));
prRouter.delete("/:id", wrap(async (req, res) => {
  const pr = await getPR(req.params.id, req.user.hospital_id); if (!pr) return bad(res, "Requisition not found.", 404);
  if (pr.status !== "Pending") return bad(res, "Only a requisition that is waiting for approval can be deleted.", 409);
  await pool.query("DELETE FROM purchase_requisition WHERE pr_id = $1", [pr.pr_id]); res.json({ success: true });
}));
const decide = (table, idCol, kind, approve) => wrap(async (req, res) => {
  const h = req.user.hospital_id, id = Number(req.params.id);
  const doc = (await pool.query(`SELECT * FROM ${table} WHERE ${idCol} = $1 AND hospital_id = $2`, [id, h])).rows[0]; if (!doc) return bad(res, "Not found.", 404);
  const can = canDecide(req.user, doc, kind, await cfgOf(h)); if (can.error) return bad(res, can.error, 403);
  const note = String(req.body?.reason ?? req.body?.remarks ?? "").trim().slice(0, 500);
  if (!approve && !note) return bad(res, "Write the reason for rejecting.");
  const who = req.user.name ?? null, noteCol = kind === "PR" ? "rejection_reason" : "rejection_remarks";
  const r = await pool.query(approve
    ? `UPDATE ${table} SET status = 'Approved', current_status = 'Approved', approved_by = $3, approved_at = NOW(), approved_by_user = $4 WHERE ${idCol} = $1 AND hospital_id = $2 AND status = 'Pending' RETURNING ${idCol}`
    : `UPDATE ${table} SET status = 'Rejected', current_status = 'Rejected', rejected_by = $3, rejected_at = NOW(), ${noteCol} = $4 WHERE ${idCol} = $1 AND hospital_id = $2 AND status = 'Pending' RETURNING ${idCol}`,
    [id, h, who, approve ? req.user.id ?? null : note]);
  r.rowCount ? res.json({ success: true }) : bad(res, "Someone else just decided this. Reload.", 409);
});
prRouter.post("/approve/:id", decide("purchase_requisition", "pr_id", "PR", true));
prRouter.post("/reject/:id", decide("purchase_requisition", "pr_id", "PR", false));

// ---------------- orders ----------------
export const poRouter = express.Router();
poRouter.use(notPatient);
const PO_SELECT = "SELECT o.*, r.pr_no FROM purchase_order o JOIN purchase_requisition r ON r.pr_id = o.pr_id";
const poItems = async (id) => (await pool.query(`SELECT i.poi_id, i.item_id, im.item_code, im.item_name, u.uom_name, i.pack_size, i.qty, i.rate, i.discount, i.tax_percent, i.total_amount AS total, i.vendor_id, v.vendor_name, NULL::text AS specifications FROM purchase_order_items i JOIN item_master im ON im.item_id = i.item_id JOIN vendor_master v ON v.vendor_id = i.vendor_id LEFT JOIN uom_master u ON u.uom_id = im.uom_id WHERE i.po_id = $1 ORDER BY i.poi_id`, [id])).rows;
const getPO = async (id, h) => (await pool.query(`${PO_SELECT} WHERE o.po_id = $1 AND o.hospital_id = $2`, [Number(id), h])).rows[0];
const saveLines = async (c, id, by, items) => { for (const x of items) await c.query("INSERT INTO purchase_order_items (po_id, item_id, vendor_id, qty, rate, discount, tax_percent, pack_size, ordered_base_qty, pending_base_qty, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$4,$4,$9)", [id, x.item_id, x.vendor_id, x.qty, x.rate, x.discount, x.tax_percent, x.pack_size, by]); };

poRouter.get("/", wrap(async (req, res) => res.json((await pool.query(`${PO_SELECT} WHERE o.hospital_id = $1 ORDER BY o.po_id DESC LIMIT 500`, [req.user.hospital_id])).rows)));
poRouter.get("/:id", wrap(async (req, res) => {
  const po = await getPO(req.params.id, req.user.hospital_id); if (!po) return bad(res, "Order not found.", 404);
  res.json({ success: true, data: { ...po, items: await poItems(po.po_id) } });
}));
poRouter.post("/", wrap(async (req, res) => {
  const h = req.user.hospital_id, v = validateOrder(req.body); if (v.error) return bad(res, v.error);
  const pr = (await pool.query("SELECT pr_id, status FROM purchase_requisition WHERE pr_id = $1 AND hospital_id = $2", [Number(req.body.pr_id), h])).rows[0];
  if (!pr) return bad(res, "Requisition not found.", 404);
  if (pr.status !== "Approved") return bad(res, "Only an approved requisition can become an order.", 409);
  if ((await pool.query("SELECT 1 FROM purchase_order WHERE pr_id = $1 AND status <> 'Rejected'", [pr.pr_id])).rowCount) return bad(res, "An order already exists for this requisition.", 409);
  if (!(await ownsAll("vendor_master", "vendor_id", v.value.items.map((i) => i.vendor_id), h)) || !(await ownsAll("item_master", "item_id", v.value.items.map((i) => i.item_id), h))) return bad(res, "Choose suppliers and items from your own lists.");
  const row = await tx(async (c) => {
    const no = await numberFor(c, h, "purchase_order", "po_no", "PO");
    const po = (await c.query("INSERT INTO purchase_order (hospital_id, po_no, pr_id, total_amount, status, current_status, created_by, created_by_user) VALUES ($1,$2,$3,$4,'Pending','Waiting for approval',$5,$6) RETURNING po_id, po_no", [h, no, pr.pr_id, v.value.total, req.user.name ?? null, req.user.id ?? null])).rows[0];
    await saveLines(c, po.po_id, req.user.name ?? null, v.value.items);
    await c.query("UPDATE purchase_requisition SET current_status = 'Order raised' WHERE pr_id = $1", [pr.pr_id]);
    return po;
  });
  res.status(201).json({ success: true, data: row });
}));
poRouter.put("/:id", wrap(async (req, res) => {
  const h = req.user.hospital_id, po = await getPO(req.params.id, h); if (!po) return bad(res, "Order not found.", 404);
  if (po.status !== "Pending") return bad(res, "Only an order waiting for approval can be edited.", 409);
  const v = validateOrder(req.body); if (v.error) return bad(res, v.error);
  if (!(await ownsAll("vendor_master", "vendor_id", v.value.items.map((i) => i.vendor_id), h)) || !(await ownsAll("item_master", "item_id", v.value.items.map((i) => i.item_id), h))) return bad(res, "Choose suppliers and items from your own lists.");
  await tx(async (c) => {
    await c.query("UPDATE purchase_order SET total_amount = $3, updated_by = $4, updated_at = NOW() WHERE po_id = $1 AND hospital_id = $2", [po.po_id, h, v.value.total, req.user.name ?? null]);
    await c.query("DELETE FROM purchase_order_items WHERE po_id = $1", [po.po_id]); await saveLines(c, po.po_id, req.user.name ?? null, v.value.items);
  });
  res.json({ success: true });
}));
poRouter.delete("/:id", wrap(async (req, res) => {
  const po = await getPO(req.params.id, req.user.hospital_id); if (!po) return bad(res, "Order not found.", 404);
  if (po.status !== "Pending") return bad(res, "Only an order waiting for approval can be deleted.", 409);
  await tx(async (c) => { await c.query("DELETE FROM purchase_order WHERE po_id = $1", [po.po_id]); await c.query("UPDATE purchase_requisition SET current_status = 'Approved' WHERE pr_id = $1", [po.pr_id]); });
  res.json({ success: true });
}));
poRouter.post("/approve/:id", decide("purchase_order", "po_id", "PO", true));
poRouter.post("/reject/:id", decide("purchase_order", "po_id", "PO", false));
void isApprover;
