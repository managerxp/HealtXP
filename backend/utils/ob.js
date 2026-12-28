// Obstetrics: due date, weeks pregnant, antenatal visits, risk flags, next visit, delivery. Pure, no database.
export const KINDS = ["visit", "scan", "vaccine", "delivery", "postnatal", "labour"];
export const LIQUOR = ["membranes intact", "clear", "meconium stained", "blood stained", "absent"];
export const PRESENTATION = ["not assessed", "cephalic", "breech", "transverse"];
export const PROTEIN = ["nil", "trace", "+", "++", "+++"];
export const VACCINES = ["Td/TT dose 1", "Td/TT dose 2", "Td/TT booster", "Tdap", "Influenza", "Other"];
export const DELIVERY_MODES = ["normal", "assisted (forceps/vacuum)", "caesarean"];
const DAY = 864e5, isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || "") && !isNaN(new Date(s));
const ms = (s) => Date.parse(s + "T00:00:00Z"), iso = (t) => new Date(t).toISOString().slice(0, 10);
const num = (v) => (v === "" || v === null || v === undefined ? NaN : Number(v));
const opt = (v, lo, hi, name) => { if (v === "" || v === undefined || v === null) return [null]; const n = num(v); return n >= lo && n <= hi ? [n] : [null, `${name}: ${lo} to ${hi}.`]; };

// Naegele's rule: last period + 280 days (assumes a 28-day cycle; an early scan date can override it)
export const eddFromLmp = (lmp) => iso(ms(lmp) + 280 * DAY);
export function gestation(lmp, on = new Date()) {
  const d = Math.floor((ms(iso(on)) - ms(lmp)) / DAY);
  return { days: d, weeks: Math.floor(d / 7), extra: d % 7, text: `${Math.floor(d / 7)}w ${d % 7}d`, trimester: d < 0 ? 0 : d < 13 * 7 ? 1 : d < 28 * 7 ? 2 : 3 };
}

export function validatePregnancy(b, today = new Date()) {
  if (!isDate(b.lmp)) return { error: "Enter the first day of the last period." };
  const d = gestation(b.lmp, today).days;
  if (d < 0) return { error: "The last period cannot be in the future." };
  if (d > 300) return { error: "That last period is over 42 weeks ago. Check the date." };
  const edd = b.edd_override ? (isDate(b.edd_override) ? b.edd_override : null) : eddFromLmp(b.lmp);
  if (!edd) return { error: "The due date is not a valid date." };
  const n = {}; for (const [k, hi] of [["gravida", 20], ["para", 20], ["abortions", 20], ["living", 20]]) { const v = num(b[k] ?? 0); if (!(Number.isInteger(v) && v >= 0 && v <= hi)) return { error: `${k}: whole number, 0 to ${hi}.` }; n[k] = v; }
  if (n.gravida < 1) return { error: "Gravida (pregnancies including this one) must be at least 1." };
  if (n.para + n.abortions > n.gravida - 1) return { error: "Births plus miscarriages cannot be more than the earlier pregnancies." };
  if (n.living > n.para) return { error: "Living children cannot be more than births." };
  const bg = b.blood_group || null; if (bg && !/^(A|B|AB|O)[+-]$/.test(bg)) return { error: "Blood group must be like A+ or O-." };
  return { value: { lmp: b.lmp, edd, edd_source: b.edd_override ? "scan" : "last period", ...n, previous_csection: !!b.previous_csection, blood_group: bg, notes: String(b.notes || "").slice(0, 500) || null } };
}

export function validateEntry(kind, b) {
  const d = b.details || {}, notes = String(b.notes || "").trim().slice(0, 1000) || null;
  if (!KINDS.includes(kind)) return { error: "Unknown entry type." };
  if (kind === "visit") {
    const o = {}; let e;
    const sys = num(d.bp_sys), dia = num(d.bp_dia);
    if (!(sys >= 60 && sys <= 260 && dia >= 30 && dia <= 160 && sys > dia)) return { error: "Enter the blood pressure (top number must be higher than the bottom)." };
    o.bp_sys = sys; o.bp_dia = dia;
    for (const [k, lo, hi, nm] of [["weight", 25, 200, "Weight (kg)"], ["fundal_height", 5, 50, "Fundal height (cm)"], ["fhr", 60, 220, "Baby's heart rate"], ["hb", 3, 20, "Haemoglobin (g/dL)"]]) { [o[k], e] = opt(d[k], lo, hi, nm); if (e) return { error: e }; }
    o.presentation = d.presentation || "not assessed"; if (!PRESENTATION.includes(o.presentation)) return { error: "Choose the baby's position from the list." };
    o.urine_protein = d.urine_protein || "nil"; if (!PROTEIN.includes(o.urine_protein)) return { error: "Urine protein: nil, trace, +, ++ or +++." };
    o.oedema = !!d.oedema; o.movements = d.movements === "reduced" ? "reduced" : "normal";
    return { details: o, notes };
  }
  if (kind === "scan") {
    if (!String(d.type || "").trim()) return { error: "Say which scan it was (dating, anomaly, growth...)." };
    const o = { type: String(d.type).trim().slice(0, 60), findings: String(d.findings || "").slice(0, 500) }; let e;
    for (const [k, lo, hi, nm] of [["ga_weeks", 4, 43, "Weeks on scan"], ["efw", 50, 6000, "Estimated baby weight (g)"], ["afi", 0, 40, "Fluid index (cm)"]]) { [o[k], e] = opt(d[k], lo, hi, nm); if (e) return { error: e }; }
    return { details: o, notes };
  }
  if (kind === "vaccine") { if (!VACCINES.includes(d.vaccine)) return { error: "Choose the vaccine." }; return { details: { vaccine: d.vaccine, batch: String(d.batch || "").slice(0, 40) }, notes }; }
  if (kind === "delivery") {
    if (!DELIVERY_MODES.includes(d.mode)) return { error: "Choose how the baby was born." };
    if (!isDate(d.date)) return { error: "Enter the date of birth." };
    if (!["male", "female"].includes(d.baby_sex)) return { error: "Choose the baby's sex." };
    const o = { mode: d.mode, date: d.date, baby_sex: d.baby_sex, outcome: d.outcome === "stillbirth" ? "stillbirth" : "live birth", complications: String(d.complications || "").slice(0, 300),
      birth_time: /^([01]\d|2[0-3]):[0-5]\d$/.test(d.birth_time || "") ? d.birth_time : null, father_name: String(d.father_name || "").slice(0, 80), conducted_by: String(d.conducted_by || "").slice(0, 80) }; let e;
    for (const [k, lo, hi, nm] of [["baby_weight", 0.3, 6.5, "Baby weight (kg)"], ["apgar1", 0, 10, "Apgar at 1 minute"], ["apgar5", 0, 10, "Apgar at 5 minutes"], ["blood_loss", 0, 5000, "Blood loss (ml)"]]) { [o[k], e] = opt(d[k], lo, hi, nm); if (e) return { error: e }; }
    return { details: o, notes };
  }
  if (kind === "labour") {
    const o = {}; let e;
    for (const [k, lo, hi, nm] of [["dilatation", 0, 10, "Cervix opening (cm)"], ["descent", 0, 5, "Head felt above the brim (fifths)"], ["fhr", 60, 220, "Baby's heart rate"], ["contractions", 0, 10, "Contractions in 10 minutes"], ["duration", 0, 180, "Length of a contraction (seconds)"], ["pulse", 30, 220, "Mother's pulse"], ["bp_sys", 60, 260, "BP top"], ["bp_dia", 30, 160, "BP bottom"], ["temperature", 34, 42, "Temperature (C)"]]) { [o[k], e] = opt(d[k], lo, hi, nm); if (e) return { error: e }; }
    if (o.dilatation === null && o.fhr === null) return { error: "Enter at least the cervix opening or the baby's heart rate." };
    o.liquor = LIQUOR.includes(d.liquor) ? d.liquor : null;
    o.drugs = String(d.drugs || "").slice(0, 300);
    return { details: o, notes };
  }
  const o = { breastfeeding: d.breastfeeding === "no" ? "no" : "yes", bleeding: ["normal", "heavy", "none"].includes(d.bleeding) ? d.bleeding : "normal", wound: ["healthy", "infected", "not applicable"].includes(d.wound) ? d.wound : "not applicable" }; let e;
  const sys = num(d.bp_sys), dia = num(d.bp_dia); if (!(sys >= 60 && sys <= 260 && dia >= 30 && dia <= 160 && sys > dia)) return { error: "Enter the blood pressure." }; o.bp_sys = sys; o.bp_dia = dia;
  [o.temperature, e] = opt(d.temperature, 34, 42, "Temperature (C)"); if (e) return { error: e };
  return { details: o, notes };
}

// how often a woman should be seen: 4-weekly to 28 weeks, 2-weekly to 36, then weekly
export const visitGapDays = (weeks) => (weeks < 28 ? 28 : weeks < 36 ? 14 : 7);

// The modified WHO partograph used in India's labour rooms (LaQshya): charting starts at 4 cm and the first reading sits on
// the alert line (1 cm an hour); the action line runs 4 hours to its right. x is hours along the chart.
// ponytail: one labour per pregnancy. A false start that reached 4 cm has to be removed from the record.
export function partograph(records) {
  const readings = records.filter((r) => r.kind === "labour" && r.details.dilatation !== null).sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
  const first = readings.find((r) => r.details.dilatation >= 4);
  if (!first) return { points: [], flags: [] };
  const t0 = new Date(first.recorded_at).getTime(), x0 = first.details.dilatation - 4;
  const points = readings.filter((r) => new Date(r.recorded_at).getTime() >= t0).map((r) => ({ x: Math.round((x0 + (new Date(r.recorded_at).getTime() - t0) / 36e5) * 100) / 100, cm: r.details.dilatation, at: r.recorded_at }));
  const last = points.at(-1), past = (from) => last.x > from && last.cm < Math.min(10, 4 + last.x - from) - 0.05;
  return { points, flags: past(4) ? ["Labour has crossed the action line: the obstetrician must review now."] : past(0) ? ["Labour has crossed the alert line: progress is slow."] : [] };
}

export function summarize(preg, records, today = new Date()) {
  const g = gestation(preg.lmp, today), day = iso(today.getTime()), asc = [...records].sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at));
  const visits = asc.filter((r) => r.kind === "visit"), last = visits.at(-1), flags = [];
  const age = preg.age;
  if (age && age < 18) flags.push("Mother is under 18.");
  if (age && age >= 35) flags.push("Mother is 35 or older.");
  if (preg.previous_csection) flags.push("Previous caesarean section.");
  if (preg.blood_group && preg.blood_group.endsWith("-")) flags.push(`Rh negative (${preg.blood_group}): check anti-D plan.`);
  if (preg.gravida >= 5) flags.push("Fifth or later pregnancy.");
  if (last) {
    const v = last.details, w = gestation(preg.lmp, new Date(last.recorded_at)).weeks;
    if (v.bp_sys >= 160 || v.bp_dia >= 110) flags.push(`Severe high blood pressure at last visit (${v.bp_sys}/${v.bp_dia}): urgent review.`);
    else if (v.bp_sys >= 140 || v.bp_dia >= 90) flags.push(`High blood pressure at last visit (${v.bp_sys}/${v.bp_dia}).${v.urine_protein !== "nil" && v.urine_protein !== "trace" ? " With protein in urine: possible pre-eclampsia." : ""}`);
    if (v.hb !== null) { if (v.hb < 7) flags.push(`Severe anaemia (Hb ${v.hb}).`); else if (v.hb < 11) flags.push(`Anaemia (Hb ${v.hb}).`); }
    if (v.fhr !== null && w >= 12 && (v.fhr < 110 || v.fhr > 160)) flags.push(`Baby's heart rate ${v.fhr} is outside 110 to 160.`);
    if (v.fundal_height !== null && w >= 20 && Math.abs(v.fundal_height - w) > 2) flags.push(`Fundal height ${v.fundal_height} cm does not match ${w} weeks.`);
    if (v.movements === "reduced") flags.push("Baby's movements reduced.");
    if (v.presentation === "breech" && w >= 36) flags.push("Baby is breech at 36 weeks or later.");
  }
  if (preg.status === "active" && g.days > 41 * 7) flags.push("Past 41 weeks: plan induction or review.");
  const chart = partograph(asc);
  if (preg.status === "active") {
    flags.push(...chart.flags);
    const now = asc.filter((r) => r.kind === "labour").at(-1)?.details;
    if (now?.fhr && (now.fhr < 110 || now.fhr > 160)) flags.push(`Baby's heart rate in labour is ${now.fhr}, outside 110 to 160.`);
    if (/meconium|blood/.test(now?.liquor || "")) flags.push(`Waters are ${now.liquor}.`);
  }
  const doses = asc.filter((r) => r.kind === "vaccine" && /Td\/TT dose/.test(r.details.vaccine)).length;
  let next = null;
  if (preg.status === "active") { const from = last ? iso(new Date(last.recorded_at).getTime()) : day; next = iso(ms(from) + visitGapDays(g.weeks) * DAY); }
  const gains = visits.filter((v) => v.details.weight !== null);
  return { ga: g, edd: preg.edd, daysToEdd: Math.round((ms(preg.edd) - ms(day)) / DAY), visitCount: visits.length, nextVisit: next, nextOverdue: !!next && next < day, tdDoses: doses, partograph: chart.points, weightGain: gains.length > 1 ? Math.round((gains.at(-1).details.weight - gains[0].details.weight) * 10) / 10 : null, flags,
    delivery: asc.find((r) => r.kind === "delivery")?.details || null };
}
