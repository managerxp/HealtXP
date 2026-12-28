// Diabetes care: what an entry may contain, and the summary worked out from a patient's entries. Pure, no database.
// Ranges are the general adult targets (ADA): clinicians set individual targets, so these only drive labels and alerts.
export const KINDS = ["glucose", "hba1c", "insulin", "foot", "screening"];
export const CONTEXTS = ["fasting", "before_meal", "post_meal", "bedtime", "random"];
export const SCREENINGS = { eye: "Dilated eye exam", kidney: "Kidney check (urine albumin and eGFR)", nerve: "Nerve (neuropathy) check" };
const FOOT = { sensation_right: ["normal", "reduced", "absent"], sensation_left: ["normal", "reduced", "absent"], pulses_right: ["present", "absent"], pulses_left: ["present", "absent"], ulcer: ["none", "right", "left", "both"], deformity: ["yes", "no"], previous_ulcer: ["yes", "no"] };

export function validateEntry(kind, b) {
  const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
  const notes = String(b.notes || "").trim().slice(0, 500) || null;
  if (!KINDS.includes(kind)) return { error: "Unknown entry type." };
  if (kind === "glucose") {
    const v = num(b.value); if (!(v >= 20 && v <= 800)) return { error: "Blood sugar must be between 20 and 800 mg/dL." };
    if (!CONTEXTS.includes(b.context)) return { error: "Say when it was taken: fasting, before meal, after meal, bedtime or random." };
    return { value: v, context: b.context, details: {}, notes };
  }
  if (kind === "hba1c") { const v = num(b.value); if (!(v >= 3 && v <= 20)) return { error: "HbA1c must be between 3 and 20 %." }; return { value: v, context: null, details: {}, notes }; }
  if (kind === "insulin") {
    const d = b.details || {}, dose = num(d.dose), name = String(d.name || "").trim().slice(0, 60);
    if (!name) return { error: "Insulin name is required." };
    if (!["start", "change", "stop"].includes(d.action)) return { error: "Choose start, change or stop." };
    if (d.action !== "stop" && !(dose > 0 && dose <= 300)) return { error: "Dose must be 1 to 300 units." };
    return { value: d.action === "stop" ? null : dose, context: null, details: { name, action: d.action, timing: String(d.timing || "").trim().slice(0, 60) }, notes };
  }
  if (kind === "foot") {
    const d = {}; for (const [k, opts] of Object.entries(FOOT)) { if (!opts.includes((b.details || {})[k])) return { error: `Foot exam: choose a value for ${k.replaceAll("_", " ")}.` }; d[k] = b.details[k]; }
    return { value: null, context: null, details: { ...d, risk: footRisk(d) }, notes };
  }
  if (!SCREENINGS[(b.details || {}).test]) return { error: "Choose eye, kidney or nerve check." };
  return { value: null, context: null, details: { test: b.details.test, result: String(b.details.result || "").trim().slice(0, 200) }, notes };
}

export function glucoseStatus(v, context) {
  if (v < 70) return "low";
  if (v > 300) return "very high";
  const limit = context === "post_meal" ? 180 : context === "random" ? 200 : 130; // fasting, before meal and bedtime share the 130 target
  return v > limit ? "high" : "in range";
}
export const a1cStatus = (v) => (v < 7 ? "at target" : v < 9 ? "above target" : "high");

// International Working Group on the Diabetic Foot risk groups 0 to 3 (+ active ulcer)
export function footRisk(d) {
  if (d.ulcer && d.ulcer !== "none") return { level: 4, label: "Active ulcer: needs urgent review", monthsToNext: 1 };
  const lops = d.sensation_right !== "normal" || d.sensation_left !== "normal", pad = d.pulses_right === "absent" || d.pulses_left === "absent", def = d.deformity === "yes";
  if (d.previous_ulcer === "yes") return { level: 3, label: "High risk (earlier ulcer)", monthsToNext: 3 };
  if ((lops && pad) || (lops && def) || (pad && def)) return { level: 2, label: "Moderate risk", monthsToNext: 6 };
  if (lops || pad) return { level: 1, label: "Low risk, but nerve or blood-flow loss", monthsToNext: 12 };
  return { level: 0, label: "Very low risk", monthsToNext: 12 };
}

const addMonths = (d, m) => { const x = new Date(d); x.setMonth(x.getMonth() + m); return x; };
const dueFrom = (last, months, now) => {
  if (!last) return { status: "never", due: null };
  const due = addMonths(last, months), days = Math.ceil((due - now) / 864e5);
  return { status: days < 0 ? "overdue" : days <= 30 ? "due soon" : "ok", due: due.toISOString().slice(0, 10), last: new Date(last).toISOString().slice(0, 10) };
};

// records: any order. Returns the numbers shown at the top of the patient's page.
export function summarize(records, now = new Date()) {
  const asc = [...records].map((r) => ({ ...r, at: new Date(r.recorded_at) })).sort((a, b) => a.at - b.at);
  const of = (k) => asc.filter((r) => r.kind === k);
  const day = (n) => new Date(now.getTime() - n * 864e5);
  const g = of("glucose").map((r) => ({ ...r, v: Number(r.value) }));
  const g30 = g.filter((r) => r.at >= day(30)), g14 = g.filter((r) => r.at >= day(14));
  const avg = (a) => (a.length ? Math.round(a.reduce((t, r) => t + r.v, 0) / a.length) : null);
  const inRange = g30.filter((r) => glucoseStatus(r.v, r.context) === "in range").length;
  const a1c = of("hba1c"), lastA1c = a1c.at(-1), prevA1c = a1c.at(-2);
  const lastFoot = of("foot").at(-1), footMonths = lastFoot ? lastFoot.details.risk.monthsToNext : 12;
  const regimen = new Map();
  for (const r of of("insulin")) { const k = r.details.name.toLowerCase(); if (r.details.action === "stop") regimen.delete(k); else regimen.set(k, { name: r.details.name, dose: Number(r.value), timing: r.details.timing, since: r.at.toISOString().slice(0, 10) }); }
  const lastScreen = (t) => of("screening").filter((r) => r.details.test === t).at(-1)?.at;
  const due = [
    { key: "hba1c", label: "HbA1c blood test", ...dueFrom(lastA1c?.at, lastA1c && Number(lastA1c.value) >= 7 ? 3 : 6, now) },
    ...Object.entries(SCREENINGS).map(([k, label]) => ({ key: k, label, ...dueFrom(lastScreen(k), 12, now) })),
    { key: "foot", label: "Foot examination", ...dueFrom(lastFoot?.at, footMonths, now) },
  ];
  return {
    glucose: { last: g.at(-1) ? { value: g.at(-1).v, context: g.at(-1).context, at: g.at(-1).at, status: glucoseStatus(g.at(-1).v, g.at(-1).context) } : null,
      avg14: avg(g14), avg30: avg(g30), readings30: g30.length, inRangePct30: g30.length ? Math.round((inRange / g30.length) * 100) : null, lows30: g30.filter((r) => r.v < 70).length },
    hba1c: lastA1c ? { value: Number(lastA1c.value), at: lastA1c.at, status: a1cStatus(Number(lastA1c.value)), change: prevA1c ? Math.round((Number(lastA1c.value) - Number(prevA1c.value)) * 10) / 10 : null } : null,
    insulin: [...regimen.values()], foot: lastFoot ? { ...lastFoot.details.risk, at: lastFoot.at } : null, due,
  };
}
