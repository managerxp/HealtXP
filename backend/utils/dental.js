// Dental: FDI tooth numbers, tooth conditions, procedures and the treatment plan flow. Pure.
export const PERMANENT = [...[1, 2].flatMap((q) => Array.from({ length: 8 }, (_, i) => q * 10 + i + 1)), ...[3, 4].flatMap((q) => Array.from({ length: 8 }, (_, i) => q * 10 + i + 1))];
export const MILK = [5, 6, 7, 8].flatMap((q) => Array.from({ length: 5 }, (_, i) => q * 10 + i + 1));
export const isTooth = (n) => PERMANENT.includes(Number(n)) || MILK.includes(Number(n));
export const CONDITIONS = ["healthy", "caries", "filled", "root_canal", "crown", "bridge", "implant", "fractured", "mobile", "impacted", "missing", "extracted"];
// result: the condition a tooth takes once the procedure is done (null = unchanged); wholeMouth: no tooth number needed
export const PROCEDURES = {
  "Filling": { result: "filled" }, "Root canal": { result: "root_canal" }, "Crown": { result: "crown" }, "Bridge": { result: "bridge" }, "Implant": { result: "implant" },
  "Extraction": { result: "extracted" }, "Sealant": { result: null }, "Scaling and polishing": { result: null, wholeMouth: true }, "Whitening": { result: null, wholeMouth: true },
  "Orthodontic review": { result: null, wholeMouth: true }, "Other": { result: null, wholeMouth: true },
};
const GONE = ["missing", "extracted"];
export function validateTooth(b) {
  if (!isTooth(b?.tooth)) return { error: "That is not a valid tooth number (use the FDI number, for example 36)." };
  if (!CONDITIONS.includes(b?.condition)) return { error: "Choose a condition." };
  return { value: { tooth: Number(b.tooth), condition: b.condition, note: String(b.note ?? "").trim().slice(0, 200) || null } };
}
// an implant in a patient's mouth: the maker's lot or serial number is what finds it again after a recall
export function validateImplant(b, today = new Date()) {
  const text = (v, n) => String(v ?? "").trim().slice(0, n) || null;
  if (!isTooth(b?.tooth) || Number(b.tooth) > 48) return { error: "Choose the tooth (a permanent tooth, FDI number)." };
  const v = { tooth: Number(b.tooth), maker: text(b.maker, 80), model: text(b.model, 80), size: text(b.size, 40), lot: text(b.lot_no, 60), serial: text(b.serial_no, 60), note: text(b.note, 200), placed: text(b.placed_on, 10) };
  if (!v.lot && !v.serial) return { error: "Write the lot number or the serial number from the implant's label." };
  if (v.placed && (!/^\d{4}-\d{2}-\d{2}$/.test(v.placed) || Number.isNaN(Date.parse(v.placed)) || Date.parse(v.placed) > today.getTime() + 864e5)) return { error: "The date placed cannot be in the future." };
  return { value: v };
}
// currentCondition: what the chart says about that tooth now
export function validateItem(b, currentCondition = null) {
  const p = PROCEDURES[b?.procedure];
  if (!p) return { error: "Choose the procedure." };
  const cost = b?.cost === "" || b?.cost === null || b?.cost === undefined ? 0 : Number(b.cost);
  if (isNaN(cost) || cost < 0) return { error: "The cost cannot be negative." };
  const hasTooth = b?.tooth !== "" && b?.tooth !== null && b?.tooth !== undefined;
  if (!p.wholeMouth && !hasTooth) return { error: `${b.procedure} needs a tooth number.` };
  if (hasTooth && !isTooth(b.tooth)) return { error: "That is not a valid tooth number (use the FDI number, for example 36)." };
  if (hasTooth && GONE.includes(currentCondition) && !["Implant", "Bridge"].includes(b.procedure)) return { error: `Tooth ${b.tooth} is ${currentCondition}. Only an implant or bridge can be planned there.` };
  return { value: { tooth: hasTooth ? Number(b.tooth) : null, procedure: b.procedure, cost, note: String(b.note ?? "").trim().slice(0, 200) || null } };
}
const MOVES = { planned: ["accepted", "declined"], accepted: ["declined"], declined: ["planned"], done: [] };
export const canMove = (from, to) => (MOVES[from] || []).includes(to);
export function totals(items) {
  const sum = (st) => items.filter((i) => st.includes(i.status)).reduce((a, i) => a + Number(i.cost), 0);
  return { planned: sum(["planned"]), accepted: sum(["accepted"]), done: sum(["done"]), declined: sum(["declined"]), toDo: sum(["accepted"]) };
}
export function validateVisit(b, today = new Date()) {
  const d = new Date(b?.visit_date ?? today); if (isNaN(d)) return { error: "Give the visit date." };
  const day = d.toISOString().slice(0, 10); if (day > today.toISOString().slice(0, 10)) return { error: "The visit date is in the future." };
  const complaint = String(b?.complaint ?? "").trim().slice(0, 300), findings = String(b?.findings ?? "").trim().slice(0, 1000), notes = String(b?.procedure_notes ?? "").trim().slice(0, 1000);
  const ids = [...new Set((Array.isArray(b?.done_item_ids) ? b.done_item_ids : []).map(Number).filter(Boolean))];
  if (!complaint && !findings && !notes && !ids.length) return { error: "Write something about the visit: complaint, findings, notes or procedures done." };
  const next = b?.next_visit_on ? new Date(b.next_visit_on) : null;
  if (next && (isNaN(next) || next.toISOString().slice(0, 10) < day)) return { error: "The next visit cannot be before this visit." };
  return { value: { day, complaint: complaint || null, findings: findings || null, notes: notes || null, ids, next: next ? next.toISOString().slice(0, 10) : null } };
}
// which plan items can go on a bill: accepted or done, priced, not billed before
export function billable(items) {
  if (!items.length) return { error: "Choose at least one procedure to bill." };
  for (const i of items) {
    if (!["accepted", "done"].includes(i.status)) return { error: `${i.procedure} is ${i.status}. Only accepted or done procedures can be billed.` };
    if (i.invoice_id) return { error: `${i.procedure} is already on an invoice.` };
    if (!(Number(i.cost) > 0)) return { error: `${i.procedure} has no cost. Set a cost first.` };
  }
  return { total: items.reduce((a, i) => a + Number(i.cost), 0) };
}
export const itemLabel = (i) => `Dental: ${i.procedure}${i.tooth ? ` (tooth ${i.tooth})` : ""}`.slice(0, 150);

// Treatment record per procedure: the stages a sitting can be at, and what the dentist notes down. All text is optional.
export const RECORDS = {
  "Root canal": {
    steps: ["Diagnosis and X-ray", "Access opening", "Cleaning and shaping", "Medicine placed, temporary filling", "Canals filled", "Final filling", "Follow-up"],
    fields: [["diagnosis", "Diagnosis"], ["tests", "Tooth tests (cold, tapping, pulp test)"], ["xray", "X-ray finding"], ["anaesthesia", "Anaesthesia"], ["irrigation", "Irrigation"], ["medicine", "Medicine in the canals"], ["filling", "Canal filling material and method"], ["advice", "Advice and follow-up"]],
    canals: true,
  },
  "Crown": { steps: ["Tooth preparation", "Impression or scan", "Temporary crown", "Trial", "Crown fixed"], fields: [["material", "Crown material"], ["shade", "Shade"], ["lab", "Dental lab"], ["sent", "Sent to the lab on"], ["due", "Due back on"]] },
  "Bridge": { steps: ["Tooth preparation", "Impression or scan", "Temporary bridge", "Trial", "Bridge fixed"], fields: [["span", "Teeth in the bridge"], ["material", "Material"], ["shade", "Shade"], ["lab", "Dental lab"], ["due", "Due back on"]] },
  "Filling": { steps: ["Decay removed", "Temporary filling", "Final filling"], fields: [["surfaces", "Surfaces filled"], ["material", "Material"], ["shade", "Shade"]] },
  "Extraction": { steps: ["Extraction", "Review", "Stitches removed"], fields: [["type", "Simple or surgical"], ["anaesthesia", "Anaesthesia"], ["stitches", "Stitches"], ["advice", "Advice given"]] },
  "Implant": { steps: ["Planning and scan", "Implant placed", "Healing check", "Abutment", "Crown fixed"], fields: [["scan", "Scan finding"], ["graft", "Bone graft"], ["advice", "Advice and follow-up"]] },
  "Orthodontic review": { steps: ["Records and plan", "Braces or aligners fitted", "Adjustment", "Braces removed", "Retainer"], fields: [["appliance", "Braces or aligners"], ["wire", "Wire or tray number"], ["advice", "Advice and next step"]] },
};
export const recordFor = (procedure) => RECORDS[procedure] || { steps: [], fields: [["notes", "Notes"]] };
export function validateRecord(procedure, b) {
  const def = recordFor(procedure), text = (v, n) => String(v ?? "").trim().slice(0, n);
  const out = {};
  for (const [k] of def.fields) { const v = text(b?.[k], 300); if (v) out[k] = v; }
  if (def.canals) {
    const canals = [];
    for (const c of (Array.isArray(b?.canals) ? b.canals : []).slice(0, 8)) {
      const row = { name: text(c?.name, 30), ref: text(c?.ref, 60), length: text(c?.length, 6), file: text(c?.file, 20), note: text(c?.note, 100) };
      if (!Object.values(row).some(Boolean)) continue;
      if (!row.name) return { error: "Give each canal a name (for example MB, DB or P)." };
      if (row.length && !(Number(row.length) > 0 && Number(row.length) <= 40)) return { error: `The working length of canal ${row.name} must be in millimetres, up to 40.` };
      canals.push(row);
    }
    if (canals.length) out.canals = canals;
  }
  return { value: out };
}
