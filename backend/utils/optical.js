// Optical: spectacle prescription checks, order status flow, money, follow-up dates. Pure.
const step = (v, s) => Math.abs(v / s - Math.round(v / s)) < 1e-9;
const num = (v) => (v === "" || v === null || v === undefined ? null : Number(v));
export function validateRx(b) {
  const out = {};
  for (const eye of ["od", "os"]) {
    const e = b?.[eye] || {}, sph = num(e.sph), cyl = num(e.cyl), axis = num(e.axis), add = num(e.add);
    const L = eye === "od" ? "Right eye" : "Left eye";
    if (sph !== null && (isNaN(sph) || sph < -20 || sph > 20 || !step(sph, 0.25))) return { error: `${L}: sphere must be between -20 and +20 in steps of 0.25.` };
    if (cyl !== null && (isNaN(cyl) || cyl < -8 || cyl > 8 || !step(cyl, 0.25))) return { error: `${L}: cylinder must be between -8 and +8 in steps of 0.25.` };
    if (cyl && (axis === null || isNaN(axis) || axis < 1 || axis > 180)) return { error: `${L}: give the axis (1 to 180) when there is a cylinder.` };
    if (add !== null && (isNaN(add) || add < 0 || add > 4 || !step(add, 0.25))) return { error: `${L}: near add must be between 0 and +4 in steps of 0.25.` };
    out[eye] = { sph, cyl, axis: cyl ? axis : null, add };
  }
  if (out.od.sph === null && out.os.sph === null && out.od.cyl === null && out.os.cyl === null) return { error: "Enter the power for at least one eye." };
  const pd = num(b?.pd); if (pd !== null && (isNaN(pd) || pd < 40 || pd > 80)) return { error: "Pupil distance must be between 40 and 80 mm." };
  return { value: { ...out, pd, notes: String(b?.notes ?? "").trim().slice(0, 500) || null } };
}
export const STATUSES = ["ordered", "at_lab", "ready", "delivered", "cancelled"];
const NEXT = { ordered: ["at_lab", "cancelled"], at_lab: ["ready", "cancelled"], ready: ["delivered", "cancelled"], delivered: [], cancelled: [] };
export const canMove = (from, to) => (NEXT[from] || []).includes(to);
export function validateOrder(b) {
  const frame = Number(b?.frame_price ?? 0), lens = Number(b?.lens_price ?? 0), adv = Number(b?.advance ?? 0);
  if (!Number(b?.patient_id)) return { error: "Choose the patient." };
  if (!String(b?.lens_type ?? "").trim()) return { error: "Write the lens type, for example single vision or progressive." };
  if ([frame, lens, adv].some((n) => isNaN(n) || n < 0)) return { error: "Amounts cannot be negative." };
  return { value: { patient_id: Number(b.patient_id), prescription_id: Number(b.prescription_id) || null, frame_id: Number(b.frame_id) || null, lens_type: String(b.lens_type).trim().slice(0, 80), lens_price: lens, advance: adv } };
}
export const total = (o) => Number(o.frame_price ?? 0) + Number(o.lens_price ?? 0);
export const balance = (o) => total(o) - Number(o.advance ?? 0) - Number(o.paid_later ?? 0);
// who to call: spectacles ready for 3+ days and not collected, and delivered a year ago (eye test due)
export function followUps(orders, now = new Date()) {
  const day = 86400000, out = [];
  for (const o of orders) {
    if (o.status === "ready" && o.ready_at && now - new Date(o.ready_at) >= 3 * day) out.push({ order_id: o.order_id, patient_id: o.patient_id, kind: "collect", text: "Spectacles ready, not collected" });
    if (o.status === "delivered" && o.delivered_at && now - new Date(o.delivered_at) >= 365 * day) out.push({ order_id: o.order_id, patient_id: o.patient_id, kind: "annual", text: "Yearly eye test due" });
  }
  return out;
}
