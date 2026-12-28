// Paediatrics: vaccination schedule, weight-based doses, growth, newborn unit stays. Pure, no database.
const DAY = 864e5, ms = (s) => Date.parse(s + "T00:00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 10);
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s));
const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
export const ageDays = (dob, on = new Date()) => Math.floor((ms(iso(on.getTime())) - ms(dob)) / DAY);
export function ageText(dob, on = new Date()) {
  const d = ageDays(dob, on); if (d < 0) return "not born yet"; if (d < 28) return `${d} days`;
  if (d < 730) return `${Math.floor(d / 30.44)} months`; return `${Math.floor(d / 365.25)} years`;
}

// India's national immunisation schedule (UIP) as a base. [code, vaccine, age due in days, label]. Your paediatrician's IAP schedule adds more (typhoid, varicella, hepatitis A, MMR).
export const SCHEDULE = [
  ["bcg", "BCG", 0, "Birth"], ["opv0", "OPV 0", 0, "Birth"], ["hepb0", "Hepatitis B birth dose", 0, "Birth"],
  ["opv1", "OPV 1", 42, "6 weeks"], ["penta1", "Pentavalent 1", 42, "6 weeks"], ["rota1", "Rotavirus 1", 42, "6 weeks"], ["fipv1", "fIPV 1", 42, "6 weeks"], ["pcv1", "PCV 1", 42, "6 weeks"],
  ["opv2", "OPV 2", 70, "10 weeks"], ["penta2", "Pentavalent 2", 70, "10 weeks"], ["rota2", "Rotavirus 2", 70, "10 weeks"],
  ["opv3", "OPV 3", 98, "14 weeks"], ["penta3", "Pentavalent 3", 98, "14 weeks"], ["rota3", "Rotavirus 3", 98, "14 weeks"], ["fipv2", "fIPV 2", 98, "14 weeks"], ["pcv2", "PCV 2", 98, "14 weeks"],
  ["mr1", "Measles-Rubella 1", 270, "9 months"], ["fipv3", "fIPV 3", 270, "9 months"], ["pcvb", "PCV booster", 270, "9 months"], ["je1", "JE 1 (where recommended)", 270, "9 months"],
  ["mr2", "Measles-Rubella 2", 487, "16 months"], ["dptb1", "DPT booster 1", 487, "16 months"], ["opvb", "OPV booster", 487, "16 months"], ["je2", "JE 2 (where recommended)", 487, "16 months"],
  ["dptb2", "DPT booster 2", 1826, "5 years"], ["td10", "Td", 3652, "10 years"], ["td16", "Td", 5844, "16 years"],
];
export const CODES = SCHEDULE.map((s) => s[0]);
// each dose is given on time up to 4 weeks after its age; later than that it is overdue. A dose is "due" from 2 weeks before its age.
export function vaccinePlan(dob, given, today = new Date()) {
  const age = ageDays(dob, today), got = new Map(given.map((g) => [g.code, g.date]));
  const items = SCHEDULE.map(([code, name, at, label]) => {
    const date = got.get(code), dueDate = iso(ms(dob) + at * DAY);
    const status = date ? "given" : age > at + 28 ? "overdue" : age >= at - 14 ? "due" : "upcoming";
    return { code, name, label, dueDate, status, givenOn: date || null };
  });
  const n = (s) => items.filter((i) => i.status === s).length;
  return { age: ageText(dob, today), items, given: n("given"), due: n("due"), overdue: n("overdue") };
}

// Weight-based doses. mgPerKg per dose, doses per day, a cap per dose and per day, youngest age, and common syrup strengths (mg per 5 ml).
// Cross-check against the hospital's own formulary before use: these are common starting figures, not a prescription.
export const DRUGS = {
  paracetamol: { name: "Paracetamol", mgPerKg: 15, perDay: 4, maxDose: 1000, maxDay: 4000, minDays: 0, syrup: [125, 250], note: "Every 6 hours as needed. Under 3 months: only on a doctor's advice." },
  ibuprofen: { name: "Ibuprofen", mgPerKg: 10, perDay: 3, maxDose: 400, maxDay: 1200, minDays: 91, syrup: [100], note: "Every 8 hours with food. Not for babies under 3 months or when dehydrated." },
  amoxicillin: { name: "Amoxicillin", mgPerKg: 20, perDay: 2, maxDose: 1000, maxDay: 3000, minDays: 0, syrup: [125, 250], note: "Every 12 hours (about 40 mg/kg/day). Use the infection's own dose if different." },
  azithromycin: { name: "Azithromycin", mgPerKg: 10, perDay: 1, maxDose: 500, maxDay: 500, minDays: 0, syrup: [200], note: "Once a day, usually for 3 days." },
  ondansetron: { name: "Ondansetron", mgPerKg: 0.15, perDay: 3, maxDose: 8, maxDay: 24, minDays: 180, syrup: [4], note: "Every 8 hours for vomiting. Not under 6 months." },
};
export function dose({ drug, weight, dob }, today = new Date()) {
  const d = DRUGS[drug], w = num(weight);
  if (!d) return { error: "Choose the medicine." };
  if (!(w >= 2 && w <= 40)) return { error: "Weight must be between 2 and 40 kg. Above 40 kg use the adult dose." };
  if (dob) { if (!isDate(dob)) return { error: "Date of birth is not valid." }; if (ageDays(dob, today) < d.minDays) return { error: `${d.name} is not given before ${Math.round(d.minDays / 30.44)} months.` }; }
  const raw = d.mgPerKg * w, perDose = Math.min(raw, d.maxDose), r = (x) => Math.round(x * 10) / 10, perDay = Math.min(perDose * d.perDay, d.maxDay);
  return { drug: d.name, weight: w, perDoseMg: r(perDose), capped: raw > d.maxDose, dosesPerDay: d.perDay, perDayMg: r(perDay), mgPerKg: d.mgPerKg, note: d.note,
    syrup: d.syrup.map((s) => ({ strength: `${s} mg / 5 ml`, ml: r((perDose / s) * 5) })) };
}

export function validateEntry(kind, b, dob) {
  const d = b.details || {}, notes = String(b.notes || "").trim().slice(0, 1000) || null;
  if (kind === "growth") {
    const o = {}; let any = false;
    for (const [k, lo, hi, nm] of [["weight", 0.3, 150, "Weight (kg)"], ["height", 20, 220, "Height or length (cm)"], ["head", 15, 65, "Head circumference (cm)"]]) {
      if (d[k] === "" || d[k] === undefined || d[k] === null) { o[k] = null; continue; }
      const v = num(d[k]); if (!(v >= lo && v <= hi)) return { error: `${nm}: ${lo} to ${hi}.` }; o[k] = v; any = true;
    }
    return any ? { details: o, notes } : { error: "Enter at least a weight, height or head size." };
  }
  if (kind === "vaccine") {
    if (!CODES.includes(d.code)) return { error: "Choose the vaccine from the schedule." };
    if (!isDate(d.date)) return { error: "Enter the date it was given." };
    if (d.date > iso(Date.now())) return { error: "The date it was given cannot be in the future." };
    if (dob && d.date < dob) return { error: "A vaccine cannot be given before the birth date." };
    return { details: { code: d.code, name: SCHEDULE.find((s) => s[0] === d.code)[1], date: d.date, batch: String(d.batch || "").slice(0, 40) }, notes };
  }
  if (kind === "nicu") {
    if (!isDate(d.admitted)) return { error: "Enter the admission date." };
    if (d.discharged && (!isDate(d.discharged) || d.discharged < d.admitted)) return { error: "Discharge date must be on or after admission." };
    if (!String(d.reason || "").trim()) return { error: "Say why the baby was admitted." };
    const w = num(d.birth_weight), g = num(d.gestation_weeks);
    if (!(w >= 0.3 && w <= 6.5)) return { error: "Birth weight (kg): 0.3 to 6.5." };
    if (!(g >= 22 && g <= 44)) return { error: "Gestation at birth (weeks): 22 to 44." };
    return { details: { admitted: d.admitted, discharged: d.discharged || null, reason: String(d.reason).trim().slice(0, 200), birth_weight: w, gestation_weeks: g, respiratory: ["none", "oxygen", "CPAP", "ventilator"].includes(d.respiratory) ? d.respiratory : "none", phototherapy: !!d.phototherapy, outcome: d.discharged ? (["discharged home", "transferred", "died"].includes(d.outcome) ? d.outcome : "discharged home") : null }, notes };
  }
  return { error: "Unknown entry type." };
}

export function summarize(patient, records, today = new Date()) {
  const dob = patient.dob, asc = [...records].sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
  const growth = asc.filter((r) => r.kind === "growth"), last = growth.at(-1), flags = [];
  const w = growth.filter((r) => r.details.weight !== null);
  if (w.length > 1) {
    const [a, b] = [w.at(-2), w.at(-1)], loss = (a.details.weight - b.details.weight) / a.details.weight;
    if (loss > 0.05) flags.push(`Weight fell ${Math.round(loss * 100)}% since the last reading (${a.details.weight} to ${b.details.weight} kg).`);
    const gap = (new Date(b.recorded_at) - new Date(a.recorded_at)) / DAY;
    if (ageDays(dob, today) < 730 && gap >= 60 && b.details.weight <= a.details.weight && loss <= 0.05) flags.push("No weight gain over the last two readings (under 2 years).");
  }
  const nicu = asc.filter((r) => r.kind === "nicu").map((r) => r.details);
  for (const n of nicu) { if (n.birth_weight < 1.5) flags.push("Very low birth weight (under 1.5 kg)."); else if (n.birth_weight < 2.5) flags.push("Low birth weight (under 2.5 kg)."); if (n.gestation_weeks < 37) flags.push(`Born preterm at ${n.gestation_weeks} weeks.`); }
  const plan = vaccinePlan(dob, asc.filter((r) => r.kind === "vaccine").map((r) => r.details), today);
  if (plan.overdue) flags.push(`${plan.overdue} vaccine${plan.overdue > 1 ? "s" : ""} overdue.`);
  return { age: plan.age, ageDays: ageDays(dob, today), lastGrowth: last ? { ...last.details, at: last.recorded_at } : null, flags: [...new Set(flags)], vaccines: plan, nicu: nicu.at(-1) || null,
    inNicu: nicu.some((n) => !n.discharged) };
}
