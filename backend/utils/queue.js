// Queue extras: priority order, waiting-time estimate, counters. Pure, no database.
export const PRIORITIES = ["normal", "priority", "emergency"];
const RANK = { normal: 0, priority: 1, emergency: 2 };
const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 1e9);

// emergency first, then priority (elderly, pregnant, disabled...), then token order. Rows: { priority, token, visitId }
export const sortQueue = (rows) => [...rows].sort((a, b) => (RANK[b.priority] ?? 0) - (RANK[a.priority] ?? 0) || num(a.token) - num(b.token) || String(a.visitId).localeCompare(String(b.visitId)));
// patients ahead x minutes each; the first in line waits for whoever is being seen now, so count one consult unless nobody is ahead and none is in
export const estimateMinutes = (ahead, avg) => Math.max(0, ahead) * avg;

export function validatePriority(b) {
  const priority = b?.priority;
  if (!PRIORITIES.includes(priority)) return { error: "Choose normal, priority or emergency." };
  const reason = String(b.reason ?? "").trim().slice(0, 100);
  if (priority !== "normal" && !reason) return { error: "Write the reason, for example senior citizen or pregnant." };
  return { value: { priority, reason: priority === "normal" ? null : reason } };
}
export function validateSettings(b) {
  const minutes = Number(b?.minutes);
  if (!Number.isInteger(minutes) || minutes < 1 || minutes > 120) return { error: "Minutes per patient must be a whole number from 1 to 120." };
  const counters = [...new Set((Array.isArray(b.counters) ? b.counters : []).map((c) => String(c).trim().slice(0, 30)).filter(Boolean))];
  if (counters.length > 20) return { error: "At most 20 counters or rooms." };
  return { value: { minutes, counters } };
}
// counter must be one of the hospital's list when it has one
export function validateCounter(counter, list) {
  const c = String(counter ?? "").trim().slice(0, 30);
  if (!c) return { value: null };
  if (list.length && !list.includes(c)) return { error: "Choose one of the counters or rooms set up for this hospital." };
  return { value: c };
}
