// Rules for surgery orders, the pre-anaesthetic fitness check, recovery scoring and theatre charges. Pure functions, no database.
export const PRIORITIES = ["Elective", "Urgent", "Emergency"];
export const DECISIONS = ["Fit", "Fit with conditions", "Unfit, defer"];
export const DISCHARGE_TO = ["Ward", "ICU", "Day care", "Home"];
export const EQUIPMENT_STATUS = ["Available", "In use", "Maintenance", "Retired"];
const text = (v, max) => String(v ?? "").trim().slice(0, max);
const intIn = (v, lo, hi) => { const n = Number(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : null; };
const money = (v) => { const n = Number(v); return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null; };

export function validateOrder(b) {
  const procedure = text(b.procedure_name, 250);
  if (!b.patient_id) return { error: "Choose the patient." };
  if (!procedure) return { error: "Write the operation to be done." };
  if (b.priority && !PRIORITIES.includes(b.priority)) return { error: "Priority is Elective, Urgent or Emergency." };
  if (b.planned_date && !/^\d{4}-\d{2}-\d{2}$/.test(b.planned_date)) return { error: "Planned date is not a valid date." };
  const mins = b.est_duration_min === "" || b.est_duration_min == null ? null : intIn(b.est_duration_min, 5, 1440);
  if (b.est_duration_min !== "" && b.est_duration_min != null && mins === null) return { error: "Expected duration is 5 to 1440 minutes." };
  return { value: { patient_id: Number(b.patient_id), procedure_name: procedure, diagnosis: text(b.diagnosis, 1000) || null, site_side: text(b.site_side, 50) || null,
    priority: b.priority || "Elective", planned_date: b.planned_date || null, est_duration_min: mins, needs: text(b.needs, 1000) || null, notes: text(b.notes, 1000) || null } };
}

// the surgeon's tick: ASA 1 to 6, airway class 1 to 4, a decision, and the reason when it is not a plain "fit"
export function validateFitness(b) {
  const asa = intIn(b.asa_grade, 1, 6), mp = b.mallampati === "" || b.mallampati == null ? null : intIn(b.mallampati, 1, 4);
  if (asa === null) return { error: "ASA grade is 1 to 6." };
  if (b.mallampati !== "" && b.mallampati != null && mp === null) return { error: "Mallampati class is 1 to 4." };
  if (!DECISIONS.includes(b.decision)) return { error: "Choose fit, fit with conditions, or unfit." };
  const conditions = text(b.conditions, 1000);
  if (b.decision !== "Fit" && !conditions) return { error: b.decision === "Unfit, defer" ? "Say why the patient is unfit and what is needed." : "Write the conditions." };
  return { value: { asa_grade: asa, mallampati: mp, comorbidities: text(b.comorbidities, 1000) || null, medications: text(b.medications, 1000) || null, fasting_from: b.fasting_from || null, decision: b.decision, conditions: conditions || null } };
}

const range = (v, lo, hi, what) => (v === "" || v == null ? [null] : Number.isFinite(Number(v)) && Number(v) >= lo && Number(v) <= hi ? [Number(v)] : [null, `${what} is not a believable value.`]);
export function validateVitals(b) {
  const out = {}; const rules = [["bp_sys", 40, 300, "Systolic pressure"], ["bp_dia", 20, 200, "Diastolic pressure"], ["pulse", 20, 300, "Pulse"], ["spo2", 30, 100, "Oxygen saturation"], ["temp", 30, 45, "Temperature"], ["weight", 0.3, 500, "Weight"], ["resp_rate", 4, 80, "Breathing rate"]];
  for (const [k, lo, hi, w] of rules) { const [v, e] = range(b[k], lo, hi, w); if (e) return { error: e }; out[k] = v; }
  if (Object.values(out).every((v) => v === null)) return { error: "Enter at least one reading." };
  if (out.bp_sys != null && out.bp_dia != null && out.bp_dia >= out.bp_sys) return { error: "Diastolic pressure must be lower than systolic." };
  return { value: { ...out, notes: text(b.notes, 500) || null } };
}

// Aldrete: activity, breathing, circulation, consciousness, colour, each 0 to 2; 9 or more is ready to leave recovery
export const ALDRETE = ["activity", "respiration", "circulation", "consciousness", "colour"];
export function aldrete(parts) {
  let total = 0;
  for (const k of ALDRETE) { const v = intIn(parts?.[k], 0, 2); if (v === null) return { error: `Score ${k} as 0, 1 or 2.` }; total += v; }
  return { score: total, ready: total >= 9 };
}
export function canLeaveRecovery(scores, overrideReason) {
  const last = scores[scores.length - 1];
  if (!last) return { error: "Record at least one recovery score before discharge." };
  if (!last.ready && !text(overrideReason, 500)) return { error: `The last score is ${last.score}. It must be 9 or more, or give the reason for sending the patient out earlier.` };
  return { ok: true };
}

// theatre time in quarter hours (rounded up, at least one hour) times the theatre's rate, plus equipment hours times each rate
export function theatreHours(c) {
  const a = c.started_at || c.scheduled_start, b = c.ended_at || c.scheduled_end;
  if (!a || !b || new Date(b) <= new Date(a)) return 1;
  return Math.max(1, Math.ceil(((new Date(b) - new Date(a)) / 36e5) * 4) / 4);
}
export function charges(c, rate, use) {
  const hours = theatreHours(c), theatre = Math.round(hours * Number(rate || 0) * 100) / 100;
  const lines = use.map((u) => ({ name: u.name, hours: Number(u.hours), total: Math.round(Number(u.hours) * Number(u.rate || 0) * 100) / 100 })).filter((l) => l.total > 0);
  const equipment = Math.round(lines.reduce((s, l) => s + l.total, 0) * 100) / 100;
  return { hours, theatre, equipment, lines, total: Math.round((theatre + equipment) * 100) / 100 };
}
export const money2 = money;
export function validateEquipment(b) {
  const name = text(b.name, 150);
  if (!name) return { error: "Give the equipment a name." };
  if (b.status && !EQUIPMENT_STATUS.includes(b.status)) return { error: "Status is Available, In use, Maintenance or Retired." };
  const rate = b.rate_per_hour === "" || b.rate_per_hour == null ? 0 : money(b.rate_per_hour);
  if (rate === null) return { error: "Rate must be a number, 0 or more." };
  for (const k of ["last_service", "next_service"]) if (b[k] && !/^\d{4}-\d{2}-\d{2}$/.test(b[k])) return { error: "Service dates must be valid dates." };
  return { value: { name, category: text(b.category, 80) || null, theatre_id: b.theatre_id ? Number(b.theatre_id) : null, status: b.status || "Available", rate_per_hour: rate, last_service: b.last_service || null, next_service: b.next_service || null } };
}
