// Performance appraisals: cycle criteria, ratings, weighted score and grade, status flow. Pure.
export const DEFAULT_CRITERIA = [
  { name: "Quality of work", weight: 30 }, { name: "Patient care and service", weight: 25 }, { name: "Teamwork", weight: 15 },
  { name: "Punctuality and attendance", weight: 15 }, { name: "Learning and initiative", weight: 15 },
];
export const STATUS = ["assigned", "self_done", "reviewed", "final"];
export function validateCycle(b) {
  const name = String(b?.name ?? "").trim().slice(0, 80);
  if (name.length < 3) return { error: "Give the cycle a name, for example April 2026 to March 2027." };
  const s = new Date(b?.period_start), e = new Date(b?.period_end);
  if (isNaN(s) || isNaN(e)) return { error: "Give the start and end dates of the period." };
  if (e <= s) return { error: "The end date must be after the start date." };
  const criteria = (Array.isArray(b?.criteria) && b.criteria.length ? b.criteria : DEFAULT_CRITERIA).map((c) => ({ name: String(c?.name ?? "").trim().slice(0, 60), weight: Number(c?.weight) }));
  if (criteria.length > 10) return { error: "Use at most 10 criteria." };
  if (criteria.some((c) => !c.name || !(c.weight > 0))) return { error: "Every criterion needs a name and a weight above zero." };
  if (new Set(criteria.map((c) => c.name.toLowerCase())).size !== criteria.length) return { error: "A criterion is listed twice." };
  if (Math.round(criteria.reduce((a, c) => a + c.weight, 0) * 100) / 100 !== 100) return { error: "The weights must add up to 100." };
  return { value: { name, period_start: s.toISOString().slice(0, 10), period_end: e.toISOString().slice(0, 10), criteria } };
}
// every criterion rated 1 to 5
export function validateRatings(criteria, r) {
  const out = {};
  for (const c of criteria) {
    const v = Number(r?.[c.name]);
    if (!Number.isInteger(v) || v < 1 || v > 5) return { error: `Rate "${c.name}" from 1 to 5.` };
    out[c.name] = v;
  }
  return { value: out };
}
export const score = (criteria, r) => Math.round(criteria.reduce((a, c) => a + (c.weight * Number(r[c.name])) / 100, 0) * 100) / 100;
export const grade = (s) => (s >= 4.5 ? "Outstanding" : s >= 3.5 ? "Exceeds expectations" : s >= 2.5 ? "Meets expectations" : s >= 1.5 ? "Needs improvement" : "Unsatisfactory");
export function validateGoals(g) {
  const goals = (Array.isArray(g) ? g : []).map((x) => ({ text: String(x?.text ?? "").trim().slice(0, 200), done: x?.done === true })).filter((x) => x.text);
  return goals.length > 10 ? { error: "Use at most 10 goals." } : { value: goals };
}
