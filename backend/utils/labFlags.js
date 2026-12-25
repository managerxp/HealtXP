// Lab result flags: high/low against the stored range, critical values, change since last result, auto-validation check. Pure, no database.
export const DELTA_PCT = 50; // a change of 50% or more since the last result is flagged (a generic rule: tune per test if needed)
export const COMMON_LIMITS = [ // typical adult critical limits in common units. The pathologist must confirm before use.
  { name: "Potassium", low: 2.5, high: 6.5, unit: "mmol/L" }, { name: "Sodium", low: 120, high: 160, unit: "mmol/L" },
  { name: "Glucose", low: 40, high: 500, unit: "mg/dL" }, { name: "Haemoglobin", low: 7, high: 20, unit: "g/dL" },
  { name: "Calcium", low: 6.5, high: 13, unit: "mg/dL" }, { name: "Platelet Count", low: 20000, high: 1000000, unit: "/uL" },
];
const NORMAL_TEXT = /^(negative|normal|non[- ]?reactive|nil|absent|not detected|clear)$/i;
export const numeric = (v) => { const m = String(v ?? "").trim().match(/^[<>]?\s*(-?\d+(?:\.\d+)?)$/); return m ? Number(m[1]) : null; };
const same = (a, b) => !a || !b || String(a).replace(/\s/g, "").toLowerCase() === String(b).replace(/\s/g, "").toLowerCase();

export function validateLimit(b) {
  const name = String(b.name || "").trim().slice(0, 100); if (!name) return { error: "Enter the test parameter name exactly as it appears on the result form." };
  const low = b.low === "" || b.low == null ? null : Number(b.low), high = b.high === "" || b.high == null ? null : Number(b.high);
  if ((low !== null && !Number.isFinite(low)) || (high !== null && !Number.isFinite(high))) return { error: "Limits must be numbers." };
  if (low === null && high === null) return { error: "Enter a low limit, a high limit, or both." };
  if (low !== null && high !== null && low >= high) return { error: "The low limit must be below the high limit." };
  return { value: { name, low, high, unit: String(b.unit || "").trim().slice(0, 20) || null } };
}

// one parameter of one result
export function flagParam({ value, range, limit, previous }) {
  const v = numeric(value), out = { value, status: "text", critical: null, delta: null, note: null };
  if (v === null) return out;
  const min = numeric(range?.min), max = numeric(range?.max);
  out.status = min === null && max === null ? "no_range" : min !== null && v < min ? "low" : max !== null && v > max ? "high" : "normal";
  if (limit) {
    if (!same(limit.unit, range?.unit)) out.note = `Critical limit not applied: unit ${limit.unit} differs from ${range.unit}.`;
    else if (limit.low !== null && v <= limit.low) out.critical = "low"; else if (limit.high !== null && v >= limit.high) out.critical = "high";
  }
  const p = numeric(previous);
  if (p !== null && p !== 0) { const pct = Math.round(((v - p) / Math.abs(p)) * 100); out.delta = { previous: p, pct, flagged: Math.abs(pct) >= DELTA_PCT }; }
  return out;
}

// all parameters of a result. limits: Map(lowercase name -> limit). prev: { name: previous value }
export function flagResult(resultData, rangesData, limits, prev = {}) {
  const params = Object.entries(resultData || {}).map(([name, r]) => ({ name, unit: rangesData?.[name]?.unit || null, ...flagParam({ value: r?.value, range: rangesData?.[name], limit: limits.get(name.trim().toLowerCase()), previous: prev[name] }) }));
  const reasons = [];
  if (!params.length) reasons.push("no values");
  for (const p of params) {
    if (p.critical) reasons.push(`${p.name} is critical`);
    else if (p.status === "low" || p.status === "high") reasons.push(`${p.name} is ${p.status}`);
    else if (p.status === "no_range") reasons.push(`${p.name} has no reference range`);
    else if (p.status === "text" && !NORMAL_TEXT.test(String(p.value ?? "").trim())) reasons.push(`${p.name} needs a person to read it`);
    if (p.delta?.flagged) reasons.push(`${p.name} changed ${p.delta.pct}% since last time`);
  }
  return { params, abnormal: params.some((p) => p.status === "low" || p.status === "high"), critical: params.filter((p) => p.critical), autoValidatable: reasons.length === 0, reasons };
}
