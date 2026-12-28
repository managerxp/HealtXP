// Purchase analytics helpers: date range, empty months filled in, shares. Pure, no database.
const iso = (d) => d.toISOString().slice(0, 10);
export function rangeOf(q, now = new Date()) {
  const ok = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s ?? "") && !isNaN(new Date(s));
  const to = ok(q?.to) ? q.to : now.toLocaleDateString("en-CA"); // the local day, not the UTC one
  const d = new Date(to + "T00:00:00Z"); d.setUTCMonth(d.getUTCMonth() - 11, 1);
  const from = ok(q?.from) ? q.from : iso(d);
  if (from > to) return { error: "The start date is after the end date." };
  if ((new Date(to) - new Date(from)) / 864e5 > 3660) return { error: "Choose a range of 10 years or less." };
  return { from, to };
}
// one row per month from..to, zero where nothing was ordered
export function fillMonths(from, to, rows) {
  const have = new Map(rows.map((r) => [r.month, Number(r.spend)])), out = [];
  const d = new Date(from.slice(0, 7) + "-01T00:00:00Z"), end = to.slice(0, 7);
  for (let i = 0; i < 130; i++) { const m = d.toISOString().slice(0, 7); if (m > end) break; out.push({ month: m, spend: have.get(m) ?? 0 }); d.setUTCMonth(d.getUTCMonth() + 1); }
  return out;
}
export function withShare(rows, key = "spend") {
  const total = rows.reduce((s, r) => s + Number(r[key]), 0);
  return rows.map((r) => ({ ...r, [key]: Number(r[key]), share: total ? Math.round((Number(r[key]) / total) * 1000) / 10 : 0 }));
}
