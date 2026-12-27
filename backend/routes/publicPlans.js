// Prices for the website, straight from the super admin's plans. No login: nothing here is private.
import express from "express";
import pool from "../config/database.js";
import { seedDoctorPlans } from "../utils/plansSeed.js";
import { FEATURES } from "../utils/features.js";
import { CREDIT_PACKS } from "../utils/credits.js";

const router = express.Router();
router.get("/", async (req, res) => {
  try {
    await seedDoctorPlans(pool);
    const { rows } = await pool.query(`SELECT plan_code, plan_name, facility, duration_days, price::float AS price, included_doctors, extra_doctor_price::float AS extra_doctor_price,
        max_departments, COALESCE(excluded_features, '[]'::jsonb) AS excluded_features
      FROM plans WHERE is_active IS NOT FALSE AND is_free_trial IS NOT TRUE AND included_doctors IS NOT NULL ORDER BY price`);
    res.json({ success: true, plans: rows, packs: CREDIT_PACKS, features: FEATURES.filter((f) => f.key !== "abdm" || process.env.SHOW_ABDM === "true") // ABDM is still in testing: not advertised
        .map(({ key, label }) => ({ key, label })) });
  } catch (e) {
    console.error("PUBLIC PLANS:", e.message);
    res.status(500).json({ success: false, message: "Prices could not be loaded." });
  }
});
export default router;
