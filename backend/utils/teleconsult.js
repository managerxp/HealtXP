// Video visits and refill requests: rules only, no database. Pure.
import { randomBytes } from "node:crypto";
export const OPENS_BEFORE_MIN = 10, CLOSES_AFTER_MIN = 180;
export const JITSI = (process.env.JITSI_URL || "https://meet.jit.si").replace(/\/$/, "");
export const newRoom = (h) => `hxp-${h}-${randomBytes(9).toString("hex")}`;
export const linkFor = (room) => `${JITSI}/${room}`;
// "not_yet" / "open" / "closed" for a visit at `at`
export function windowState(at, now = new Date()) {
  const m = (new Date(at).getTime() - now.getTime()) / 60000;
  return m > OPENS_BEFORE_MIN ? "not_yet" : m < -CLOSES_AFTER_MIN ? "closed" : "open";
}
export function validateVisit(b, now = new Date()) {
  const patient_id = Number(b?.patient_id), doctor_id = Number(b?.doctor_id), at = new Date(b?.scheduled_at);
  if (!patient_id || !doctor_id) return { error: "Choose the patient and the doctor." };
  if (isNaN(at)) return { error: "Choose the date and time of the visit." };
  if (at.getTime() < now.getTime() - 15 * 60000) return { error: "The visit time is in the past." };
  return { value: { patient_id, doctor_id, scheduled_at: at.toISOString(), reason: String(b.reason ?? "").trim().slice(0, 300) || null } };
}
export const STATUS = ["scheduled", "completed", "no_show", "cancelled"];
export function validateRefill(b) {
  const id = String(b?.prescription_id ?? "").trim();
  if (!id) return { error: "Choose the prescription to refill." };
  return { value: { prescription_id: id, note: String(b.note ?? "").trim().slice(0, 500) || null } };
}
export function validateDecision(b) {
  if (b?.decision === "approve") return { value: { status: "approved", reason: null } };
  if (b?.decision === "decline") {
    const reason = String(b.reason ?? "").trim().slice(0, 300);
    return reason.length < 3 ? { error: "Give a short reason for declining." } : { value: { status: "declined", reason } };
  }
  return { error: "Choose approve or decline." };
}
