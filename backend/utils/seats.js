// Per-doctor plans: what a number of doctors costs, and whether another doctor fits. Prices include GST.
import pool from "../config/database.js";
import { tenant } from "../config/tenant.js";
import { billingId, coveredBranches } from "./branches.js";
import { isTeamPlan, teamExtra, viewFor } from "./teamPrice.js";
import { growIntoWards } from "../services/masterProvisioning.js";

export const DOCTOR_ROLES = ["doctor", "consultant doctor", "visiting doctor"];
export const isDoctor = (role) => String(role ?? "").toLowerCase().split(",").some((r) => DOCTOR_ROLES.includes(r.trim()));
const round = (n) => Math.round(n * 100) / 100;

// a plan without included_doctors is a flat price (older plans and the free trial): no seat limit
export const seatPlan = (plan) => plan?.included_doctors != null;
// extra doctors are cheaper together: 1 = 799, 2 = 1,499, 3 = 2,099 a month (the plan's extra_doctor_price is the price of one)
export const extraCost = (one, n) => (one * (Math.floor(n / 3) * 2099 + [0, 799, 1499][n % 3])) / 799;
const extra = (plan, seats) => (isTeamPlan(plan) ? teamExtra(plan, seats)
  : seatPlan(plan) ? extraCost(Number(plan.extra_doctor_price || 0), Math.max(0, seats - plan.included_doctors)) : 0);
export const price = (plan, seats) => round(Number(plan.price) + extra(plan, seats));

// What to charge. Adding doctors to the running plan costs only the days left; anything else is a fresh period.
export function quote(plan, seats, doctors, active, now = Date.now()) {
  if (!seatPlan(plan)) return { seats: null, amount: round(Number(plan.price)), kind: "new" };
  const asked = Number(seats), least = Math.max(doctors, 1);
  if (!Number.isInteger(asked) || asked < least || asked > 500) return { error: `Choose at least ${least} doctor${least > 1 ? "s" : ""}.` };
  const n = Math.max(asked, plan.included_doctors); // the included doctors come with the plan
  const same = active && active.plan_id === plan.plan_id && active.doctor_seats != null;
  if (!same) return { seats: n, amount: price(plan, n), kind: "new" };
  const left = Math.max(0, new Date(active.ends_at).getTime() - now) / 864e5;
  if (n > active.doctor_seats) return { seats: n, amount: round((price(plan, n) - price(plan, active.doctor_seats)) * Math.min(1, left / plan.duration_days)), kind: "add" };
  if (n < active.doctor_seats && left > 7) return { error: "Fewer doctors can be chosen when the plan is due for renewal." };
  return { seats: n, amount: price(plan, n), kind: "renew" };
}

const countDoctors = async (db, hospitalIds, exceptEmployee) => (await db.query(
  `SELECT COUNT(*)::int AS n FROM employees WHERE hospital_id = ANY($1::int[]) AND is_active IS NOT FALSE AND employee_id <> $3
      AND EXISTS (SELECT 1 FROM unnest(string_to_array(LOWER(role), ',')) r WHERE TRIM(r) = ANY($2::text[]))`, [hospitalIds, DOCTOR_ROLES, exceptEmployee])).rows[0].n;

// doctors on one plan: the main clinic and every branch its payment covers
export async function activeDoctors(db, hospitalId, exceptEmployee = 0) {
  const main = await billingId(hospitalId), branches = await coveredBranches(main);
  if (!branches.length) return countDoctors(db, [main], exceptEmployee);
  return tenant.exit(() => countDoctors(pool, [main, ...branches], exceptEmployee));
}

// Sets the menu again after the plan, the doctors or the overnight answer changed. Call after the change is saved.
// Accounts made before the question existed never lose pages; plans sold by type keep the type they were sold for.
export const syncView = (hospitalId) => tenant.exit(async () => {
  try {
    const main = await billingId(hospitalId);
    const h = (await pool.query(`SELECT h.facility_type, h.overnight_stays, h.planned_doctors, s.doctor_seats, s.facility
      FROM hospital_info h LEFT JOIN LATERAL (SELECT s.doctor_seats, p.facility FROM hospital_subscriptions s JOIN plans p ON p.plan_id = s.plan_id
        WHERE s.hospital_id = h.hospital_id AND s.status = 'active' AND s.ends_at > CURRENT_TIMESTAMP ORDER BY s.ends_at DESC LIMIT 1) s ON TRUE
      WHERE h.hospital_id = $1`, [main])).rows[0];
    if (!h || h.facility) return;
    const doctors = Math.max(h.doctor_seats ?? h.planned_doctors ?? 1, await activeDoctors(pool, main));
    const want = viewFor(doctors, h.overnight_stays ?? h.facility_type === "hospital");
    // a place with someone still in a bed keeps its ward pages, whatever the plan says
    const { rows } = await pool.query(`UPDATE hospital_info h SET facility_type = $2 WHERE hospital_id = ANY($1::int[]) AND facility_type <> $2
      AND ($2 = 'hospital' OR NOT EXISTS (SELECT 1 FROM admissions a WHERE a.hospital_id = h.hospital_id AND a.discharge_time IS NULL AND LOWER(COALESCE(a.status, '')) NOT IN ('discharged', 'cancelled')))
      RETURNING hospital_id`,
      [[main, ...(await coveredBranches(main))], want]);
    if (want === "hospital") for (const r of rows) await growIntoWards(r.hospital_id);
  } catch (e) { console.error("MENU SIZE:", e.message); } // the plan or doctor is already saved; never fail it over the menu
});

// The message to show if one more doctor does not fit, else null. Call inside the transaction that saves the doctor.
export async function seatProblem(db, hospitalId, exceptEmployee = 0) {
  const main = await billingId(hospitalId);
  await db.query("SELECT pg_advisory_xact_lock(hashtext('doctor_seats'), $1)", [main]); // two saves must not share the last seat
  const sub = (await tenant.exit(() => pool.query("SELECT doctor_seats FROM hospital_subscriptions WHERE hospital_id = $1 AND status = 'active' AND ends_at > CURRENT_TIMESTAMP ORDER BY ends_at DESC LIMIT 1", [main]))).rows[0];
  if (sub?.doctor_seats == null) return null;
  const used = await activeDoctors(db, hospitalId, exceptEmployee);
  return used < sub.doctor_seats ? null : `Your plan covers ${sub.doctor_seats} doctor${sub.doctor_seats > 1 ? "s" : ""} and all are in use. Add a doctor seat under My Plan, then save again.`;
}
