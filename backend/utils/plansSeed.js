import pool from "../config/database.js";
import { CLINIC_LEAVES_OUT } from "./features.js";

/**
 * Checks if the `plans` table is empty.
 * - If empty (count === 0), inserts the default 14-day Free Trial plan automatically.
 * - If non-empty (count > 0), skips cleanly without altering existing plans.
 */
export const seedFreeTrialPlanIfEmpty = async (db = pool) => {
  const countRes = await db.query(`SELECT COUNT(*)::int AS cnt FROM plans`);
  const count = countRes.rows[0]?.cnt || 0;
  if (count > 0) {
    return { skipped: true, count, inserted: 0 };
  }

  const res = await db.query(
    `INSERT INTO plans (
      plan_name,
      plan_code,
      description,
      price,
      currency,
      duration_days,
      is_free_trial,
      max_users,
      features,
      is_active
    ) VALUES (
      $1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, TRUE
    )
    ON CONFLICT (plan_code) DO NOTHING
    RETURNING *`,
    [
      "Free Trial",
      "FREE_TRIAL",
      "Explore full HealthXP hospital operations for 14 days at zero cost (one-time per hospital).",
      0,
      "INR",
      14,
      true,
      null,
      JSON.stringify([
        "14 Days Full Access",
        "OPD, IPD, Lab, Pharmacy & Billing",
        "Unlimited Patients & Staff Onboarding",
        "One-time activation per hospital",
      ]),
    ]
  );

  return {
    skipped: false,
    count: res.rows.length,
    inserted: res.rows.length,
    plan: res.rows[0] || null,
  };
};

// The per-doctor plans, including GST. Added once; the super admin can edit or switch them off (a deleted one returns at restart).
// [code, name, who, days, price, doctors included, price per extra doctor, what it says on the card]
const DOCTOR_PLANS = [
  ["CLINIC_M", "Clinic, monthly", "clinic", 30, 3999, 5, 799, "Up to 5 doctors, 3,999 a month"],
  ["CLINIC_Y", "Clinic, yearly", "clinic", 365, 35988, 5, 7191, "Up to 5 doctors, 2,999 a month, paid yearly"],
  ["HOSP_STARTER_M", "Hospital, monthly", "hospital", 30, 12999, 40, 799, "Up to 40 doctors, 12,999 a month"],
  ["HOSP_STARTER_Y", "Hospital, yearly", "hospital", 365, 131988, 40, 7191, "Up to 40 doctors, 10,999 a month, paid yearly"],
];
// the first price list: a plan still exactly as it was seeded moves to the new one, an edited plan is left alone
const OLD_PLANS = { CLINIC_M: [3999, 1], CLINIC_Y: [35988, 1], HOSP_STARTER_M: [10000, 3], HOSP_STARTER_Y: [96000, 3], HOSP_GROWTH_M: [15000, 6], HOSP_GROWTH_Y: [144000, 6] };
let doctorPlansSeeded = false;
export async function seedDoctorPlans(db = pool) {
  if (doctorPlansSeeded) return;
  for (const [code, name, facility, days, amount, included, extra, text] of DOCTOR_PLANS)
    await db.query(`INSERT INTO plans (plan_code, plan_name, facility, duration_days, price, included_doctors, extra_doctor_price, description, features)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'[]'::jsonb) ON CONFLICT DO NOTHING`, [code, name, facility, days, amount, included, extra, text]);
  for (const [code, name, , , amount, included, extra, text] of DOCTOR_PLANS)
    await db.query(`UPDATE plans SET plan_name = $2, price = $3, included_doctors = $4, extra_doctor_price = $5, description = $6
      WHERE plan_code = $1 AND price = $7 AND included_doctors = $8`, [code, name, amount, included, extra, text, ...OLD_PLANS[code]]);
  // Hospital Growth is replaced by the one Hospital plan
  for (const code of ["HOSP_GROWTH_M", "HOSP_GROWTH_Y"])
    await db.query("UPDATE plans SET is_active = FALSE, plan_name = plan_name || ' (old)' WHERE plan_code = $1 AND price = $2 AND included_doctors = $3 AND plan_name NOT LIKE '% (old)'", [code, ...OLD_PLANS[code]]);
  await db.query("UPDATE plans SET excluded_features = $1::jsonb WHERE plan_code IN ('CLINIC_M', 'CLINIC_Y') AND excluded_features IS NULL", [JSON.stringify(CLINIC_LEAVES_OUT)]);
  // one plan for any team size, everything included; the steps for doctors 2 and up are in teamPrice.js
  for (const [code, name, days, amount] of [["TEAM_M", "HealthXP, monthly", 30, 1299], ["TEAM_Y", "HealthXP, yearly", 365, 11988]])
    await db.query(`INSERT INTO plans (plan_code, plan_name, duration_days, price, included_doctors, description, features, excluded_features)
      VALUES ($1,$2,$3,$4,1,'Everything included, priced by your number of doctors','[]'::jsonb,'[]'::jsonb) ON CONFLICT DO NOTHING`, [code, name, days, amount]);
  doctorPlansSeeded = true;
}
