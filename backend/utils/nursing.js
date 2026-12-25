// Nursing: NEWS2 early warning score, medicine round schedule, care plans. Pure, no database.
const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
const opt = (v, lo, hi, nm) => { if (v === "" || v === undefined || v === null) return [null]; const n = num(v); return n >= lo && n <= hi ? [n] : [null, `${nm}: ${lo} to ${hi}.`]; };
export const CONSCIOUSNESS = ["alert", "confusion", "voice", "pain", "unresponsive"];
export const ROUTES = ["oral", "IV", "IM", "SC", "inhaled", "topical", "rectal", "other"];
export const DOSE_STATUS = ["given", "held", "refused", "not_available"];

// Royal College of Physicians NEWS2, oxygen scale 1. Bands are [upper limit, points] checked in order.
const band = (v, rows) => rows.find(([max]) => v <= max)[1];
export function news2(v) {
  const p = {
    rr: band(v.rr, [[8, 3], [11, 1], [20, 0], [24, 2], [Infinity, 3]]),
    spo2: band(v.spo2, [[91, 3], [93, 2], [95, 1], [Infinity, 0]]),
    oxygen: v.oxygen ? 2 : 0,
    sbp: band(v.sbp, [[90, 3], [100, 2], [110, 1], [219, 0], [Infinity, 3]]),
    pulse: band(v.pulse, [[40, 3], [50, 1], [90, 0], [110, 1], [130, 2], [Infinity, 3]]),
    consciousness: !v.consciousness || v.consciousness === "alert" ? 0 : 3,
    temp: band(v.temp, [[35.0, 3], [36.0, 1], [38.0, 0], [39.0, 1], [Infinity, 2]]),
  };
  const score = Object.values(p).reduce((a, b) => a + b, 0), single3 = Object.values(p).includes(3);
  const level = score >= 7 ? "high" : score >= 5 ? "medium" : single3 ? "low-medium" : "low";
  const action = { high: "Emergency response: call the doctor now, consider transfer to critical care.", medium: "Urgent response: doctor review as soon as possible, monitor at least hourly.",
    "low-medium": "One parameter scores 3: urgent ward-based review by a nurse or doctor.", low: score ? "Low risk: repeat observations every 4 to 6 hours." : "Routine observations (at least every 12 hours)." }[level];
  return { score, level, action, parts: p };
}

export function validateVitals(b) {
  const o = {}; let e;
  for (const [k, lo, hi, nm, req] of [["temperature", 30, 45, "Temperature (C)", 1], ["sbp", 40, 300, "Blood pressure top number", 1], ["dbp", 20, 200, "Blood pressure bottom number", 1], ["pulse", 20, 250, "Pulse", 1], ["rr", 4, 70, "Breathing rate", 1], ["spo2", 50, 100, "Oxygen saturation (%)", 1], ["glucose", 10, 1000, "Blood glucose"], ["pain", 0, 10, "Pain score"], ["weight", 1, 300, "Weight (kg)"]]) {
    [o[k], e] = opt(b[k], lo, hi, nm); if (e) return { error: e };
    if (req && o[k] === null) return { error: `${nm} is needed for the early warning score.` };
  }
  if (o.sbp <= o.dbp) return { error: "The top blood pressure number must be higher than the bottom one." };
  o.consciousness = b.consciousness || "alert"; if (!CONSCIOUSNESS.includes(o.consciousness)) return { error: "Choose how alert the patient is." };
  o.oxygen = !!b.oxygen; o.notes = String(b.notes || "").trim().slice(0, 500) || null;
  return { value: o };
}
export const newsOf = (r) => news2({ rr: Number(r.respiratory_rate), spo2: Number(r.spo2), oxygen: r.on_oxygen, sbp: r.blood_pressure_systolic, pulse: r.pulse_rate, consciousness: r.consciousness, temp: Number(r.temperature) });

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s));
export function validateOrder(b) {
  const medicine = String(b.medicine || "").trim().slice(0, 120), dose = String(b.dose || "").trim().slice(0, 60);
  if (!medicine) return { error: "Enter the medicine." }; if (!dose) return { error: "Enter the dose." };
  if (!ROUTES.includes(b.route)) return { error: "Choose the route." };
  if (!isDate(b.start_date)) return { error: "Choose the start date." };
  if (b.end_date && (!isDate(b.end_date) || b.end_date < b.start_date)) return { error: "The end date must be on or after the start date." };
  const prn = !!b.prn; let times = [];
  if (!prn) {
    times = [...new Set((b.times || []).map(String))].sort();
    if (!times.length || times.length > 8 || times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return { error: "Give 1 to 8 dose times like 08:00, or tick “only when needed”." };
  }
  return { value: { medicine, dose, route: b.route, prn, times, start_date: b.start_date, end_date: b.end_date || null, instructions: String(b.instructions || "").trim().slice(0, 300) || null } };
}
// dose times of one order on one local date. tz is the browser's getTimezoneOffset() (minutes, -330 for India).
export function slots(order, date, tz) {
  if (order.prn || date < order.start_date || (order.end_date && date > order.end_date)) return [];
  const [y, m, d] = date.split("-").map(Number);
  return order.times.map((t) => { const [hh, mm] = t.split(":").map(Number); return { time: t, at: new Date(Date.UTC(y, m - 1, d, hh, mm) + tz * 60000).toISOString() }; });
}
export function slotStatus(at, admin, now = new Date()) {
  if (admin) return admin.status;
  const t = new Date(at).getTime(), n = now.getTime();
  return n > t + 60 * 60000 ? "overdue" : n >= t - 30 * 60000 ? "due" : "upcoming";
}
export function allergyWarning(allergies, medicine) {
  const m = String(medicine || "").toLowerCase();
  const hit = String(allergies || "").toLowerCase().split(/[,;/\n]|\band\b/).map((s) => s.trim()).filter((s) => s.length >= 3 && !/^(none|nil|no known)/.test(s)).find((a) => m.includes(a) || a.includes(m.split(" ")[0]) && m.split(" ")[0].length >= 4);
  return hit ? `Allergy recorded: ${hit}. Check before giving ${medicine}.` : null;
}
export function validateDose(b, order, tz, now = new Date()) {
  if (!DOSE_STATUS.includes(b.status)) return { error: "Choose given, held, refused or not available." };
  const reason = String(b.reason || "").trim().slice(0, 200);
  if (b.status !== "given" && !reason) return { error: "Write the reason when a dose is not given." };
  let at;
  if (order.prn) { at = now.toISOString(); if (b.status !== "given") return { error: "A when-needed medicine is only recorded when given." }; }
  else {
    const t = new Date(b.scheduled_at); if (isNaN(t)) return { error: "Choose which dose time this is." };
    const date = new Date(t.getTime() - tz * 60000).toISOString().slice(0, 10);
    if (!slots(order, date, tz).some((s) => s.at === t.toISOString())) return { error: "That is not one of this medicine's dose times." };
    if (t.getTime() > now.getTime() + 60 * 60000) return { error: "That dose is more than an hour away." };
    at = t.toISOString();
  }
  return { value: { scheduled_at: at, status: b.status, reason: reason || null } };
}

export function validateCarePlan(b) {
  const problem = String(b.problem || "").trim().slice(0, 200), goal = String(b.goal || "").trim().slice(0, 300), interventions = String(b.interventions || "").trim().slice(0, 1000);
  if (!problem) return { error: "Describe the problem." }; if (!goal) return { error: "Write the goal." }; if (!interventions) return { error: "Write what the nurses will do." };
  if (b.target_date && !isDate(b.target_date)) return { error: "Target date is not valid." };
  return { value: { problem, goal, interventions, target_date: b.target_date || null } };
}
