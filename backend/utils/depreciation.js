// Asset depreciation: straight-line (SLM) and written-down value (WDV), book value, Indian financial-year schedule. Pure, no database.
export const METHODS = ["SLM", "WDV"];
export const DEFAULTS = { method: "SLM", life_years: 10, salvage_pct: 5 };
const money = (n) => Math.round(n * 100) / 100;
const ymd = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(s ?? "")); return m ? { y: +m[1], m: +m[2] } : null; };

export function validateTerms(b) {
  if (!METHODS.includes(b?.method)) return { error: "Choose straight-line (SLM) or written-down value (WDV)." };
  const life = Number(b.life_years), salvage = Number(b.salvage_pct);
  if (!Number.isInteger(life) || life < 1 || life > 50) return { error: "Useful life must be a whole number of years from 1 to 50." };
  if (!(salvage >= 0 && salvage <= 50)) return { error: "Scrap value must be between 0 and 50 percent of the cost." };
  return { value: { method: b.method, life_years: life, salvage_pct: salvage } };
}
export const validateStart = (s) => (s === null || s === "" || s === undefined ? { value: null } : ymd(s) && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(new Date(s)) ? { value: s } : { error: "Start date must be a date." });

// depreciation starts when the asset is installed (else bought); the whole month of start counts
export const startOf = (a) => a.dep_start_date || a.installation_date || a.purchase_date || null;
export const termsOf = (a, d) => ({ method: a.dep_method || d.method, life_years: a.dep_life_years || d.life_years, salvage_pct: a.dep_salvage_pct ?? d.salvage_pct });

export function monthsUsed(start, asOf, life) {
  const s = ymd(start), e = ymd(asOf); if (!s || !e) return 0;
  return Math.min(life * 12, Math.max(0, (e.y - s.y) * 12 + (e.m - s.m) + 1));
}
// accumulated depreciation after `months` months in use
export function accumulated(cost, t, months) {
  const salvage = cost * t.salvage_pct / 100, n = t.life_years * 12;
  if (months <= 0 || cost <= 0) return 0;
  if (months >= n) return money(cost - salvage);
  if (t.method === "SLM") return money((cost - salvage) * months / n);
  const rate = salvage > 0 ? 1 - Math.pow(salvage / cost, 1 / t.life_years) : Math.min(0.99, 2 / t.life_years);
  return money(Math.min(cost - salvage, cost * (1 - Math.pow(1 - rate, months / 12))));
}
export function position(a, d, asOf) {
  const cost = Number(a.purchase_cost), t = termsOf(a, d), start = startOf(a);
  if (!start || !(cost > 0)) return { ...t, cost: cost || 0, start, months: 0, accumulated: 0, bookValue: cost || 0, fullyDepreciated: false, missing: !start ? "start date" : "cost" };
  const months = monthsUsed(start, asOf, t.life_years), acc = accumulated(cost, t, months);
  return { ...t, cost, start, months, accumulated: acc, bookValue: money(cost - acc), fullyDepreciated: months >= t.life_years * 12 };
}
// Indian financial year (April to March) rows: opening, charge, closing book value
export function schedule(a, d) {
  const cost = Number(a.purchase_cost), t = termsOf(a, d), s = ymd(startOf(a)); if (!s || !(cost > 0)) return [];
  const rows = []; let fy = s.m >= 4 ? s.y : s.y - 1, prev = 0;
  for (let i = 0; i < 60; i++, fy++) {
    const months = monthsUsed(`${a.dep_start_date || a.installation_date || a.purchase_date}`, `${fy + 1}-03-31`, t.life_years), acc = accumulated(cost, t, months);
    rows.push({ year: `${fy}-${String(fy + 1).slice(2)}`, opening: money(cost - prev), charge: money(acc - prev), closing: money(cost - acc) });
    prev = acc; if (months >= t.life_years * 12) break;
  }
  return rows;
}
