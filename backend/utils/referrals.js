// Referral tracking: status flow, overdue rule, entry checks. Pure, no database.
export const KINDS = ["internal", "external"];
export const URGENCY = ["routine", "urgent", "emergency"];
export const STATUSES = ["requested", "accepted", "declined", "seen", "completed", "cancelled"];
// which statuses may follow which
export const NEXT = { requested: ["accepted", "declined", "cancelled"], accepted: ["seen", "cancelled"], seen: ["completed"], declined: [], completed: [], cancelled: [] };
export const OPEN = ["requested", "accepted", "seen"];
const DAY = 864e5, LIMIT_DAYS = { emergency: 1, urgent: 3, routine: 14 };

export function validateReferral(b) {
  const t = (k, n) => String(b[k] ?? "").trim().slice(0, n);
  if (!KINDS.includes(b.kind)) return { error: "Choose internal (inside this hospital) or external (another hospital)." };
  if (!URGENCY.includes(b.urgency || "routine")) return { error: "Choose how urgent it is." };
  const to_department = t("to_department", 100), to_facility = t("to_facility", 150);
  if (!to_department && !t("to_doctor", 100)) return { error: "Say which department or doctor the patient is referred to." };
  if (b.kind === "external" && !to_facility) return { error: "Enter the name of the other hospital or clinic." };
  if (!t("reason", 500)) return { error: "Write the reason for the referral." };
  return { value: { kind: b.kind, urgency: b.urgency || "routine", to_department: to_department || null, to_doctor: t("to_doctor", 100) || null, to_facility: b.kind === "external" ? to_facility : null, reason: t("reason", 500), clinical_summary: t("clinical_summary", 2000) || null } };
}
// returns { value } or { error }
export function validateStatusChange(current, b) {
  const to = b.status;
  if (!NEXT[current]) return { error: "Unknown current status." };
  if (!NEXT[current].includes(to)) return { error: NEXT[current].length ? `From “${current}” a referral can only move to: ${NEXT[current].join(", ")}.` : `A ${current} referral is closed.` };
  const note = String(b.note || "").trim().slice(0, 1000);
  if (["declined", "cancelled"].includes(to) && !note) return { error: "Write the reason." };
  if (to === "completed" && !note) return { error: "Write the outcome or advice received before completing the referral." };
  return { value: { status: to, note: note || null } };
}
export function overdue(r, now = new Date()) {
  return OPEN.includes(r.status) && r.status !== "seen" && now.getTime() - new Date(r.created_at).getTime() > LIMIT_DAYS[r.urgency] * DAY;
}
export const waitDays = (r, now = new Date()) => Math.floor((now.getTime() - new Date(r.created_at).getTime()) / DAY);
