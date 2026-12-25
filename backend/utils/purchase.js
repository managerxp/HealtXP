// Purchase workflow rules: requisition and order checks, totals, who may approve. Pure, no database.
export const PRIORITIES = ["Low", "Medium", "High", "Urgent"];
const money = (n) => Math.round(n * 100) / 100;
const pos = (v) => Number.isFinite(Number(v)) && Number(v) > 0;

export function validateRequisition(b) {
  if (!Number.isInteger(Number(b?.department_id)) || Number(b.department_id) <= 0) return { error: "Choose the department." };
  if (!PRIORITIES.includes(b.priority)) return { error: "Choose a priority: Low, Medium, High or Urgent." };
  const raw = Array.isArray(b.items) ? b.items : [];
  if (!raw.length) return { error: "Add at least one item." };
  if (raw.length > 100) return { error: "At most 100 items in one requisition." };
  const seen = new Set(), items = [];
  for (const [i, x] of raw.entries()) {
    if (!Number.isInteger(Number(x.item_id)) || Number(x.item_id) <= 0) return { error: `Item ${i + 1}: choose the item.` };
    if (seen.has(Number(x.item_id))) return { error: `Item ${i + 1} is listed twice. Add the quantities together.` };
    seen.add(Number(x.item_id));
    if (!pos(x.qty)) return { error: `Item ${i + 1}: quantity must be more than 0.` };
    if (!String(x.pack_size ?? "").trim()) return { error: `Item ${i + 1}: enter the pack size.` };
    items.push({ item_id: Number(x.item_id), uom_id: x.uom_id ? Number(x.uom_id) : null, pack_size: String(x.pack_size).trim().slice(0, 50), qty: Number(x.qty), remarks: String(x.remarks ?? "").trim().slice(0, 300) || null });
  }
  return { value: { department_id: Number(b.department_id), priority: b.priority, justification: String(b.justification ?? "").trim().slice(0, 1000) || null, items } };
}

// one line = qty x rate - discount + tax on the discounted amount
export const lineTotal = (l) => money(l.qty * l.rate - l.discount + (l.qty * l.rate - l.discount) * (l.tax_percent / 100));
export function validateOrder(b) {
  const raw = Array.isArray(b?.items) ? b.items : [];
  if (!raw.length) return { error: "Add at least one item." };
  const items = [];
  for (const [i, x] of raw.entries()) {
    const n = i + 1, qty = Number(x.qty), rate = Number(x.rate), discount = Number(x.discount || 0), tax = Number(x.tax_percent || 0);
    if (!Number.isInteger(Number(x.item_id)) || !Number.isInteger(Number(x.vendor_id)) || Number(x.vendor_id) <= 0) return { error: `Item ${n}: choose the supplier.` };
    if (!pos(qty)) return { error: `Item ${n}: quantity must be more than 0.` };
    if (!(Number.isFinite(rate) && rate > 0)) return { error: `Item ${n}: enter the rate.` };
    if (!(discount >= 0) || discount > qty * rate) return { error: `Item ${n}: discount must be between 0 and the line amount.` };
    if (!(tax >= 0 && tax <= 100)) return { error: `Item ${n}: tax must be between 0 and 100 percent.` };
    items.push({ poi_id: x.poi_id ? Number(x.poi_id) : null, item_id: Number(x.item_id), vendor_id: Number(x.vendor_id), qty, rate, discount, tax_percent: tax, pack_size: String(x.pack_size ?? "").trim().slice(0, 50) || "1" });
  }
  // the total is always worked out here, never trusted from the screen
  return { value: { items, total: money(items.reduce((s, l) => s + lineTotal(l), 0)) } };
}

const APPROVER = /^(admin|manager|store|purchase|hod|incharge|head)/i;
export const roleList = (u) => String(u?.role ?? "").split(",").map((r) => r.trim());
export const isApprover = (u) => roleList(u).some((r) => APPROVER.test(r));
// kind "PR" or "PO"; doc has status, created_by_user and (PO) total_amount; cfg { po_limit, allow_self_approval }
export function canDecide(user, doc, kind, cfg) {
  if (doc.status !== "Pending") return { error: `This ${kind} is already ${doc.status.toLowerCase()}.` };
  if (!isApprover(user)) return { error: "You are not set up to approve purchases. Ask an admin." };
  if (!cfg.allow_self_approval && doc.created_by_user != null && doc.created_by_user === user.id) return { error: `You cannot approve a ${kind} you created yourself.` };
  if (kind === "PO" && Number(doc.total_amount) > cfg.po_limit && !roleList(user).some((r) => /^admin/i.test(r))) return { error: `Orders above ${cfg.po_limit} need an admin to approve.` };
  return { ok: true };
}
export function validateSettings(b) {
  const po_limit = Number(b?.po_limit);
  if (!Number.isFinite(po_limit) || po_limit < 0 || po_limit > 1e9) return { error: "Approval limit must be a number, 0 or more." };
  return { value: { po_limit, allow_self_approval: !!b.allow_self_approval } };
}
