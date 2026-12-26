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

// The per-doctor plans, before GST. Added once; the super admin can edit or switch them off (a deleted one returns at restart).
// [code, name, who, days, price, doctors included, price per extra doctor, what it says on the card]
const DOCTOR_PLANS = [
  ["CLINIC_M", "Clinic, monthly", "clinic", 30, 3999, 1, 3999, "3,999 per doctor each month"],
  ["CLINIC_Y", "Clinic, yearly", "clinic", 365, 35988, 1, 35988, "2,999 per doctor each month, paid yearly (25% less)"],
  ["HOSP_STARTER_M", "Hospital Starter, monthly", "hospital", 30, 10000, 3, 2500, "3 doctors included, then 2,500 each a month"],
  ["HOSP_STARTER_Y", "Hospital Starter, yearly", "hospital", 365, 96000, 3, 24000, "3 doctors included, then 2,000 each a month, paid yearly"],
  ["HOSP_GROWTH_M", "Hospital Growth, monthly", "hospital", 30, 15000, 6, 2000, "6 doctors included, then 2,000 each a month"],
  ["HOSP_GROWTH_Y", "Hospital Growth, yearly", "hospital", 365, 144000, 6, 19200, "6 doctors included, then 1,600 each a month, paid yearly"],
];
let doctorPlansSeeded = false;
export async function seedDoctorPlans(db = pool) {
  if (doctorPlansSeeded) return;
  for (const [code, name, facility, days, amount, included, extra, text] of DOCTOR_PLANS)
    await db.query(`INSERT INTO plans (plan_code, plan_name, facility, duration_days, price, included_doctors, extra_doctor_price, description, features)
      VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'[]'::jsonb) ON CONFLICT DO NOTHING`, [code, name, facility, days, amount, included, extra, text]);
  await db.query("UPDATE plans SET excluded_features = $1::jsonb WHERE plan_code IN ('CLINIC_M', 'CLINIC_Y') AND excluded_features IS NULL", [JSON.stringify(CLINIC_LEAVES_OUT)]);
  doctorPlansSeeded = true;
}
