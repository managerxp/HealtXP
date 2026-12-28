// Extra branches: the main clinic pays a yearly fee, and each paid-for branch then runs on the main clinic's plan.
// Branch rows belong to different hospitals, so these look-ups step outside the per-hospital isolation (tenant.exit).
import pool from "../config/database.js";
import { tenant } from "../config/tenant.js";

// per year, including GST: 1, 2 and 3 extra branches; larger numbers are made of threes
export const BRANCH_PRICES = { clinic: [9999, 18999, 26999], hospital: [27999, 52999, 74999] };
export const branchPrice = (facility, n) => Math.floor(n / 3) * BRANCH_PRICES[facility][2] + [0, ...BRANCH_PRICES[facility]][n % 3];

// What to charge. More branches during the paid year cost only the days left; anything else is a fresh year.
export function quoteBranches(facility, n, active, now = Date.now()) {
  if (!Number.isInteger(n) || n < 1 || n > 60) return { error: "Choose how many extra branches." };
  if (!active) return { amount: branchPrice(facility, n), kind: "new" };
  const left = Math.max(0, new Date(active.ends_at).getTime() - now) / 864e5;
  if (n > active.branches) return { amount: Math.round((branchPrice(facility, n) - branchPrice(facility, active.branches)) * Math.min(1, left / 365) * 100) / 100, kind: "add" };
  if (left > 30) return { error: n === active.branches ? "These branches are already paid for." : "Fewer branches can be chosen when the year is due for renewal." };
  return { amount: branchPrice(facility, n), kind: "renew" };
}

const PAID = (id) => `EXISTS (SELECT 1 FROM hospital_subscriptions s WHERE s.hospital_id = ${id} AND s.status = 'active' AND s.ends_at > CURRENT_TIMESTAMP AND COALESCE(s.is_free_trial, FALSE) = FALSE)`;

// the branches of a main clinic that its payment covers: the oldest first, only while the main plan is paid for
export const coveredBranches = (main) => tenant.exit(async () => (await pool.query(
  `SELECT b.hospital_id FROM hospital_info b WHERE b.parent_hospital_id = $1 AND ${PAID("$1")}
    ORDER BY b.hospital_id LIMIT COALESCE((SELECT branches FROM branch_addons WHERE hospital_id = $1 AND status = 'active' AND ends_at > CURRENT_TIMESTAMP ORDER BY addon_id DESC LIMIT 1), 0)`,
  [main])).rows.map((r) => r.hospital_id));

// whose plan this hospital runs on: its own, or its main clinic's if it is a covered branch without a paid plan of its own
export const billingId = (hospitalId) => tenant.exit(async () => {
  const main = (await pool.query(`SELECT parent_hospital_id AS id FROM hospital_info WHERE hospital_id = $1 AND NOT ${PAID("$1")}`, [hospitalId])).rows[0]?.id;
  return main && (await coveredBranches(main)).includes(Number(hospitalId)) ? main : Number(hospitalId);
});
