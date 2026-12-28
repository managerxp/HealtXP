// Staff meals: prices, the register entry, month totals with an optional monthly cap. Pure.
export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack", "tea"];
const money = (v) => Math.round(Number(v) * 100) / 100;
export function validateSettings(b) {
  const prices = {};
  for (const t of MEAL_TYPES) {
    const v = b?.prices?.[t];
    if (v === "" || v === null || v === undefined) continue;
    if (isNaN(Number(v)) || Number(v) < 0 || Number(v) > 5000) return { error: `Price for ${t} must be between 0 and 5000.` };
    prices[t] = money(v);
  }
  if (!Object.keys(prices).length) return { error: "Set the staff price of at least one meal." };
  const cap = b?.monthly_cap === "" || b?.monthly_cap === null || b?.monthly_cap === undefined ? null : Number(b.monthly_cap);
  if (cap !== null && (isNaN(cap) || cap < 0)) return { error: "The monthly limit cannot be negative." };
  return { value: { prices, monthly_cap: cap } };
}
export function validateMark(b, prices, today = new Date()) {
  if (!MEAL_TYPES.includes(b?.meal_type)) return { error: "Choose the meal." };
  if (prices?.[b.meal_type] === undefined) return { error: `No staff price is set for ${b.meal_type}. Set it in Prices first.` };
  const d = new Date(b?.meal_date); if (isNaN(d)) return { error: "Give the meal date." };
  const day = d.toISOString().slice(0, 10);
  if (day > today.toISOString().slice(0, 10)) return { error: "The date is in the future." };
  const ids = [...new Set((Array.isArray(b.employee_ids) ? b.employee_ids : []).map(Number).filter(Boolean))];
  if (!ids.length) return { error: "Tick at least one staff member." };
  return { value: { ids, day, meal_type: b.meal_type, price: prices[b.meal_type] } };
}
// "2026-12" -> [first day, first day of next month]
export function monthRange(m) {
  const x = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(m ?? ""));
  if (!x) return null;
  const y = Number(x[1]), mo = Number(x[2]), p = (n) => String(n).padStart(2, "0");
  return { from: `${y}-${p(mo)}-01`, to: mo === 12 ? `${y + 1}-01-01` : `${y}-${p(mo + 1)}-01`, month: mo, year: y };
}
// entries: [{ employee_id, meal_type, unit_price, waived }] -> deduction per employee, capped
export function summarize(entries, cap = null) {
  const by = new Map();
  for (const e of entries) {
    const r = by.get(e.employee_id) ?? { employee_id: e.employee_id, counts: {}, meals: 0, waived: 0, total: 0 };
    r.counts[e.meal_type] = (r.counts[e.meal_type] ?? 0) + 1; r.meals++;
    if (e.waived) r.waived++; else r.total = money(r.total + Number(e.unit_price));
    by.set(e.employee_id, r);
  }
  return [...by.values()].map((r) => ({ ...r, deduction: cap === null ? r.total : Math.min(r.total, money(cap)), capped: cap !== null && r.total > cap }));
}
