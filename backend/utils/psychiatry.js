// Psychiatry: PHQ-9 and GAD-7 scoring, mental status exam, risk checklist, medicines. Pure, no database.
// PHQ-9 and GAD-7 are free to use. The risk level is a checklist aid, never a prediction: the doctor's judgement decides.
export const ANSWERS = ["Not at all", "Several days", "More than half the days", "Nearly every day"];
export const SCALES = {
  phq9: { label: "PHQ-9 (depression)", intro: "Over the last 2 weeks, how often have you been bothered by:", max: 27,
    bands: [[4, "minimal"], [9, "mild"], [14, "moderate"], [19, "moderately severe"], [27, "severe"]],
    items: ["Little interest or pleasure in doing things", "Feeling down, depressed or hopeless", "Trouble falling or staying asleep, or sleeping too much", "Feeling tired or having little energy", "Poor appetite or overeating",
      "Feeling bad about yourself, or that you are a failure or have let yourself or your family down", "Trouble concentrating on things, such as reading or watching television",
      "Moving or speaking so slowly that others could notice, or the opposite: being so fidgety or restless that you move around a lot more than usual", "Thoughts that you would be better off dead, or of hurting yourself in some way"] },
  gad7: { label: "GAD-7 (anxiety)", intro: "Over the last 2 weeks, how often have you been bothered by:", max: 21,
    bands: [[4, "minimal"], [9, "mild"], [14, "moderate"], [21, "severe"]],
    items: ["Feeling nervous, anxious or on edge", "Not being able to stop or control worrying", "Worrying too much about different things", "Trouble relaxing", "Being so restless that it is hard to sit still", "Becoming easily annoyed or irritable", "Feeling afraid, as if something awful might happen"] },
};
export const MSE = {
  appearance: ["well groomed", "unkempt", "inappropriately dressed"], behaviour: ["calm", "agitated", "restless", "withdrawn", "hostile", "slowed down"],
  speech: ["normal", "pressured", "slow", "soft", "mute"], affect: ["appropriate", "flat", "blunted", "labile", "euphoric", "restricted"],
  thought_process: ["logical", "circumstantial", "tangential", "flight of ideas", "disorganised"], thought_content: ["normal", "delusions", "obsessions", "phobias", "suicidal ideas", "homicidal ideas"],
  perception: ["normal", "auditory hallucinations", "visual hallucinations", "other"], orientation: ["intact", "impaired"], insight: ["good", "partial", "poor"], judgement: ["intact", "impaired"],
};
export const RISK = { suicidal_ideation: ["none", "passive", "active"], plan: ["no", "yes"], intent: ["no", "yes"], means_access: ["no", "yes"], previous_attempt: ["no", "yes"], homicidal_ideation: ["no", "yes"], substance_use: ["no", "yes"], hopelessness: ["no", "yes"], support: ["good", "limited", "none"] };
export const KINDS = ["phq9", "gad7", "mse", "risk", "session", "medication"];

export const band = (scale, score) => SCALES[scale].bands.find(([top]) => score <= top)[1];

export function riskLevel(d) {
  if (d.homicidal_ideation === "yes" || (d.suicidal_ideation === "active" && (d.plan === "yes" || d.intent === "yes"))) return "high";
  if (d.suicidal_ideation === "active" || (d.suicidal_ideation === "passive" && (d.previous_attempt === "yes" || d.means_access === "yes" || d.hopelessness === "yes"))) return "moderate";
  return "low";
}

export function validateEntry(kind, b) {
  const notes = String(b.notes || "").trim().slice(0, 1000) || null, d = b.details || {};
  if (!KINDS.includes(kind)) return { error: "Unknown entry type." };
  if (kind === "phq9" || kind === "gad7") {
    const n = SCALES[kind].items.length, a = b.answers;
    if (!Array.isArray(a) || a.length !== n || !a.every((x) => Number.isInteger(x) && x >= 0 && x <= 3)) return { error: `Answer all ${n} questions.` };
    const score = a.reduce((t, x) => t + x, 0);
    return { score, details: { answers: a, severity: band(kind, score), ...(kind === "phq9" ? { item9: a[8] } : {}) }, notes };
  }
  if (kind === "mse") {
    const out = {}; for (const [k, opts] of Object.entries(MSE)) { if (!opts.includes(d[k])) return { error: `Mental status exam: choose a value for ${k.replaceAll("_", " ")}.` }; out[k] = d[k]; }
    out.mood = String(d.mood || "").trim().slice(0, 200);
    out.concern = out.thought_content === "suicidal ideas" || out.thought_content === "homicidal ideas";
    return { score: null, details: out, notes };
  }
  if (kind === "risk") {
    const out = {}; for (const [k, opts] of Object.entries(RISK)) { if (!opts.includes(d[k])) return { error: `Risk checklist: choose a value for ${k.replaceAll("_", " ")}.` }; out[k] = d[k]; }
    out.protective = String(d.protective || "").trim().slice(0, 300); out.level = riskLevel(out);
    return { score: null, details: out, notes };
  }
  if (kind === "session") {
    const mins = Number(d.minutes), summary = String(d.summary || "").trim();
    if (!summary) return { error: "Write the session summary." };
    if (!(mins >= 5 && mins <= 300)) return { error: "Session length must be 5 to 300 minutes." };
    return { score: null, details: { type: String(d.type || "Individual").slice(0, 40), minutes: mins, summary: summary.slice(0, 4000), plan: String(d.plan || "").trim().slice(0, 1000) }, notes: null };
  }
  const name = String(d.name || "").trim().slice(0, 80);
  if (!name) return { error: "Medicine name is required." };
  if (!["start", "change", "stop"].includes(d.action)) return { error: "Choose start, change or stop." };
  if (d.action !== "stop" && !String(d.dose || "").trim()) return { error: "Dose is required." };
  return { score: null, details: { name, action: d.action, dose: String(d.dose || "").trim().slice(0, 60), frequency: String(d.frequency || "").trim().slice(0, 60), side_effects: String(d.side_effects || "").trim().slice(0, 300) }, notes };
}

const trendOf = (change) => (change <= -5 ? "improving" : change >= 5 ? "worsening" : "stable"); // 5 points is the usual meaningful change
function course(rows, scale) {
  if (!rows.length) return null;
  const last = rows.at(-1), first = rows[0], prev = rows.at(-2), s = Number(last.score);
  return { score: s, severity: band(scale, s), at: last.at, count: rows.length, baseline: Number(first.score),
    change: prev ? s - Number(prev.score) : null, trend: prev ? trendOf(s - Number(prev.score)) : null,
    fromBaselinePct: rows.length > 1 && Number(first.score) > 0 ? Math.round(((Number(first.score) - s) / Number(first.score)) * 100) : null };
}
export function summarize(records) {
  const asc = [...records].map((r) => ({ ...r, at: new Date(r.recorded_at) })).sort((a, b) => a.at - b.at);
  const of = (k) => asc.filter((r) => r.kind === k);
  const phq = of("phq9"), risk = of("risk").at(-1), mse = of("mse").at(-1);
  const meds = new Map();
  for (const r of of("medication")) { const k = r.details.name.toLowerCase(); if (r.details.action === "stop") meds.delete(k); else meds.set(k, { name: r.details.name, dose: r.details.dose, frequency: r.details.frequency, since: r.at.toISOString().slice(0, 10) }); }
  const alerts = [];
  if (phq.at(-1)?.details.item9 > 0) alerts.push("Latest PHQ-9: the patient reports thoughts of death or self-harm (question 9). Review today.");
  if (risk?.details.level === "high") alerts.push("Latest risk checklist: HIGH risk.");
  else if (risk?.details.level === "moderate") alerts.push("Latest risk checklist: moderate risk.");
  if (mse?.details.concern) alerts.push("Latest mental status exam records suicidal or homicidal ideas.");
  return { phq9: course(phq, "phq9"), gad7: course(of("gad7"), "gad7"), risk: risk ? { level: risk.details.level, at: risk.at } : null, medicines: [...meds.values()], sessions: of("session").length, alerts };
}
