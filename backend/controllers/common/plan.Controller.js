import pool from "../../config/database.js";
import { seedFreeTrialPlanIfEmpty, seedDoctorPlans } from "../../utils/plansSeed.js";
import { FEATURE_KEYS, excludedFor, hiddenPages } from "../../utils/features.js";
import { quote, activeDoctors, seatPlan, syncView } from "../../utils/seats.js";
import { billingId, coveredBranches, quoteBranches, BRANCH_PRICES } from "../../utils/branches.js";
import { tenant } from "../../config/tenant.js";
import { creditState, CREDIT_PACKS, FREE_CREDITS } from "../../utils/credits.js";
import { platformPay, paymentInfo } from "../../routes/planPay.js";
import { isSuperAdmin } from "../../middleware/authz.js";
import {
  sendPlanActivatedEmail,
  sendPlanExpiringEmail,
} from "../../services/mailerService.js";

const getHospitalNotificationEmails = async (db, hospitalId) => {
  const res = await db.query(
    `SELECT
       h.hospital_name,
       h.email AS hospital_email,
       e.first_name,
       e.last_name,
       c.email_id AS admin_email
     FROM hospital_info h
     LEFT JOIN employees e
       ON e.hospital_id = h.hospital_id
      AND (e.is_admin = TRUE OR LOWER(COALESCE(e.role, '')) = 'admin')
      AND COALESCE(e.is_active, TRUE) = TRUE
     LEFT JOIN communication c ON c.contact_id = e.contact_id
     WHERE h.hospital_id = $1`,
    [hospitalId]
  );

  if (res.rows.length === 0) return { hospitalName: "", recipients: [] };

  const hospitalName = res.rows[0].hospital_name;
  const seen = new Set();
  const recipients = [];

  for (const row of res.rows) {
    if (row.admin_email) {
      const key = row.admin_email.trim().toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        recipients.push({
          email: row.admin_email.trim(),
          name:
            `${row.first_name || ""} ${row.last_name || ""}`.trim() ||
            "Hospital Admin",
        });
      }
    }
  }

  if (res.rows[0].hospital_email) {
    const key = res.rows[0].hospital_email.trim().toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      recipients.push({
        email: res.rows[0].hospital_email.trim(),
        name: "Hospital Admin",
      });
    }
  }

  return { hospitalName, recipients };
};

const notifySubscriptionExpiringOnce = async (db, subRow, daysRemaining) => {
  if (!subRow || subRow.expiry_alert_sent_at) return;
  try {
    const claimed = await db.query(
      `UPDATE hospital_subscriptions
       SET expiry_alert_sent_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE subscription_id = $1 AND expiry_alert_sent_at IS NULL
       RETURNING subscription_id`,
      [subRow.subscription_id]
    );
    if (claimed.rows.length === 0) return;

    const { hospitalName, recipients } = await getHospitalNotificationEmails(
      db,
      subRow.hospital_id
    );
    await Promise.all(
      recipients.map((r) =>
        sendPlanExpiringEmail({
          to: r.email,
          hospitalName,
          adminName: r.name,
          planName: subRow.plan_name,
          daysRemaining,
          endsAt: subRow.ends_at,
        })
      )
    );
  } catch (err) {
    console.error("Failed to send expiring subscription email:", err.message);
  }
};

export const checkAndSendExpiringSubscriptionEmails = async () => {
  try {
    const expiringRes = await pool.query(`
      SELECT
        hs.*,
        GREATEST(0, CEIL(EXTRACT(EPOCH FROM (hs.ends_at - CURRENT_TIMESTAMP)) / 86400))::int AS days_remaining
      FROM hospital_subscriptions hs
      WHERE hs.status = 'active'
        AND hs.ends_at > CURRENT_TIMESTAMP
        AND hs.ends_at <= CURRENT_TIMESTAMP + INTERVAL '7 days'
        AND hs.expiry_alert_sent_at IS NULL
    `);

    for (const row of expiringRes.rows) {
      await notifySubscriptionExpiringOnce(
        pool,
        row,
        Math.max(0, parseInt(row.days_remaining, 10) || 0)
      );
    }
    return { checked: expiringRes.rows.length };
  } catch (err) {
    console.error("Error in checkAndSendExpiringSubscriptionEmails:", err.message);
    return { checked: 0, error: err.message };
  }
};

const parseFeatures = (features) => {
  if (Array.isArray(features)) return features.filter(Boolean).map(String);
  if (typeof features === "string") {
    try {
      const parsed = JSON.parse(features);
      if (Array.isArray(parsed)) return parsed.filter(Boolean).map(String);
    } catch {
      return features
        .split(/[\n,]/)
        .map((s) => s.trim())
        .filter(Boolean);
    }
  }
  return [];
};

export const getHospitalSubscriptionState = async (db, hospitalId) => {
  if (!hospitalId) {
    return {
      has_active_subscription: false,
      active_subscription: null,
      has_used_free_trial: false,
      can_use_free_trial: true,
    };
  }

  const planOf = await billingId(hospitalId);
  const [subRes, hospRes, trialRes] = await Promise.all([
    tenant.exit(() => pool.query(
      `SELECT
         hs.*,
         p.plan_code,
         p.duration_days,
         p.price,
         p.currency,
         p.features
       FROM hospital_subscriptions hs
       JOIN plans p ON p.plan_id = hs.plan_id
       WHERE hs.hospital_id = $1
         AND hs.status = 'active'
         AND hs.ends_at > CURRENT_TIMESTAMP
       ORDER BY hs.ends_at DESC, hs.subscription_id DESC
       LIMIT 1`,
      [planOf]
    )),
    db.query(
      `SELECT COALESCE(has_used_free_trial, FALSE) AS has_used_free_trial
       FROM hospital_info
       WHERE hospital_id = $1`,
      [hospitalId]
    ),
    db.query(
      `SELECT 1 FROM hospital_subscriptions
       WHERE hospital_id = $1 AND is_free_trial = TRUE
       LIMIT 1`,
      [hospitalId]
    ),
  ]);

  const activeSubRaw = subRes.rows[0] || null;
  let activeSub = null;
  if (activeSubRaw) {
    const nowMs = Date.now();
    const endMs = new Date(activeSubRaw.ends_at).getTime();
    const startMs = new Date(activeSubRaw.starts_at).getTime();
    const msRemaining = Math.max(0, endMs - nowMs);
    const daysRemaining = Math.max(0, Math.ceil(msRemaining / (1000 * 60 * 60 * 24)));
    const totalDays = Math.max(
      1,
      parseInt(activeSubRaw.duration_days, 10) ||
        Math.ceil((endMs - startMs) / (1000 * 60 * 60 * 24))
    );
    const elapsedDays = Math.min(totalDays, Math.max(0, totalDays - daysRemaining));
    const isExpiringSoon = daysRemaining <= 7;

    let expiryAlertMessage = null;
    if (daysRemaining === 0) {
      expiryAlertMessage = `Your ${activeSubRaw.plan_name} subscription expires today. Please renew or upgrade now.`;
    } else if (daysRemaining === 1) {
      expiryAlertMessage = `Only 1 day left on your ${activeSubRaw.plan_name} subscription.`;
    } else if (daysRemaining <= 7) {
      expiryAlertMessage = `Only ${daysRemaining} days remaining on your ${activeSubRaw.plan_name} subscription.`;
    }

    activeSub = {
      ...activeSubRaw,
      days_remaining: daysRemaining,
      total_duration_days: totalDays,
      elapsed_days: elapsedDays,
      is_expiring_soon: isExpiringSoon,
      expiry_alert_message: expiryAlertMessage,
    };

    if (isExpiringSoon && !activeSubRaw.expiry_alert_sent_at) {
      notifySubscriptionExpiringOnce(db, activeSubRaw, daysRemaining);
    }
  }

  const hasUsedFreeTrial =
    Boolean(hospRes.rows[0]?.has_used_free_trial) || trialRes.rows.length > 0;

  return {
    has_active_subscription: Boolean(activeSub),
    active_subscription: activeSub,
    covered_by_main: planOf !== Number(hospitalId),
    days_remaining: activeSub ? activeSub.days_remaining : 0,
    is_expiring_soon: activeSub ? activeSub.is_expiring_soon : false,
    expiry_alert_message: activeSub ? activeSub.expiry_alert_message : null,
    has_used_free_trial: hasUsedFreeTrial,
    can_use_free_trial: !hasUsedFreeTrial,
  };
};

// Super Admin: Get all plans (auto-seeds 14-day Free Trial if empty)
export const getAllPlans = async (req, res) => {
  try {
    await seedFreeTrialPlanIfEmpty(pool);
    await seedDoctorPlans(pool);

    const result = await pool.query(`
      SELECT
        p.*,
        COUNT(hs.subscription_id) FILTER (
          WHERE hs.status = 'active' AND hs.ends_at > CURRENT_TIMESTAMP
        )::int AS active_subscribers
      FROM plans p
      LEFT JOIN hospital_subscriptions hs ON hs.plan_id = p.plan_id
      GROUP BY p.plan_id
      ORDER BY p.is_free_trial DESC, p.price ASC, p.plan_id ASC
    `);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching all plans:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch plans",
      error: error.message,
    });
  }
};

// Hospital / Public: Get active plans (+ hospital eligibility if hospital_id provided)
export const getActivePlans = async (req, res) => {
  try {
    await seedFreeTrialPlanIfEmpty(pool);
    await seedDoctorPlans(pool);

    const hospId = req.query.hospital_id ? parseInt(req.query.hospital_id, 10) : null;

    const plansRes = await pool.query(`
      SELECT *
      FROM plans
      WHERE is_active = TRUE
      ORDER BY is_free_trial DESC, price ASC, plan_id ASC
    `);

    let eligibility = null;
    if (hospId && !isNaN(hospId)) {
      eligibility = await getHospitalSubscriptionState(pool, hospId);
    }

    return res.status(200).json({
      success: true,
      count: plansRes.rows.length,
      data: plansRes.rows,
      eligibility,
    });
  } catch (error) {
    console.error("Error fetching active plans:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch active plans",
      error: error.message,
    });
  }
};

// Super Admin: Create new plan (Premium, Extreme, etc.)
export const createPlan = async (req, res) => {
  try {
    const {
      plan_name,
      plan_code,
      description,
      price = 0,
      currency = "INR",
      duration_days = 30,
      is_free_trial = false,
      max_users = null,
      features = [],
      is_active = true,
    } = req.body;

    if (!plan_name || !plan_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Plan name is required",
      });
    }

    const duration = parseInt(duration_days, 10);
    if (isNaN(duration) || duration <= 0) {
      return res.status(400).json({
        success: false,
        message: "Duration days must be a positive number",
      });
    }

    const numericPrice = parseFloat(price);
    if (isNaN(numericPrice) || numericPrice < 0) {
      return res.status(400).json({
        success: false,
        message: "Price cannot be negative",
      });
    }

    const generatedCode =
      (plan_code && plan_code.trim()) ||
      plan_name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "");

    const parsedFeatures = parseFeatures(features);
    const maxUsersVal =
      max_users !== null && max_users !== "" && !isNaN(parseInt(max_users, 10))
        ? parseInt(max_users, 10)
        : null;

    const result = await pool.query(
      `INSERT INTO plans (
        plan_name, plan_code, description, price, currency,
        duration_days, is_free_trial, max_users, features, is_active
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10)
      RETURNING *`,
      [
        plan_name.trim(),
        generatedCode,
        description?.trim() || null,
        Boolean(is_free_trial) ? 0 : numericPrice,
        (currency || "INR").toUpperCase(),
        duration,
        Boolean(is_free_trial),
        maxUsersVal,
        JSON.stringify(parsedFeatures),
        Boolean(is_active),
      ]
    );

    return res.status(201).json({
      success: true,
      message: "Plan created successfully",
      data: (await saveLimits(result.rows[0].plan_id, req.body)) || result.rows[0],
    });
  } catch (error) {
    console.error("Error creating plan:", error);
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A plan with this name or code already exists",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Failed to create plan",
      error: error.message,
    });
  }
};

// what a plan allows: only the fields that were sent are changed
async function saveLimits(planId, body) {
  const set = [], values = [planId];
  const put = (column, value, cast = "") => { values.push(value); set.push(`${column} = $${values.length}${cast}`); };
  const whole = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);
  if (Array.isArray(body.excluded_features)) put("excluded_features", JSON.stringify(body.excluded_features.filter((k) => FEATURE_KEYS.includes(k))), "::jsonb");
  if (body.max_departments !== undefined) put("max_departments", whole(body.max_departments));
  if (body.included_doctors !== undefined) put("included_doctors", whole(body.included_doctors));
  if (["clinic", "hospital", ""].includes(body.facility)) put("facility", body.facility || null);
  if (!set.length) return null;
  return (await pool.query(`UPDATE plans SET ${set.join(", ")} WHERE plan_id = $1 RETURNING *`, values)).rows[0];
}

export const getMyFeatures = async (req, res) => {
  try {
    const excluded = req.user?.hospital_id ? await excludedFor(req.user.hospital_id) : [];
    res.json({ success: true, excluded, hiddenPages: hiddenPages(excluded) });
  } catch (error) {
    console.error("Error reading plan features:", error.message);
    res.status(500).json({ success: false, message: "Failed to read the plan" });
  }
};

// Super Admin: Update existing plan
export const updatePlan = async (req, res) => {
  try {
    const { plan_id } = req.params;
    const {
      plan_name,
      plan_code,
      description,
      price,
      currency,
      duration_days,
      is_free_trial,
      max_users,
      features,
      is_active,
    } = req.body;

    if (!plan_name || !plan_name.trim()) {
      return res.status(400).json({
        success: false,
        message: "Plan name is required",
      });
    }

    const duration = parseInt(duration_days, 10);
    if (isNaN(duration) || duration <= 0) {
      return res.status(400).json({
        success: false,
        message: "Duration days must be a positive number",
      });
    }

    const numericPrice = parseFloat(price ?? 0);
    const generatedCode =
      (plan_code && plan_code.trim()) ||
      plan_name
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "");

    const parsedFeatures = parseFeatures(features);
    const maxUsersVal =
      max_users !== null && max_users !== "" && !isNaN(parseInt(max_users, 10))
        ? parseInt(max_users, 10)
        : null;

    const result = await pool.query(
      `UPDATE plans
       SET plan_name = $1,
           plan_code = $2,
           description = $3,
           price = $4,
           currency = $5,
           duration_days = $6,
           is_free_trial = $7,
           max_users = $8,
           features = $9::jsonb,
           is_active = COALESCE($10, is_active),
           updated_at = CURRENT_TIMESTAMP,
           extra_doctor_price = COALESCE($12, extra_doctor_price)
       WHERE plan_id = $11
       RETURNING *`,
      [
        plan_name.trim(),
        generatedCode,
        description?.trim() || null,
        Boolean(is_free_trial) ? 0 : numericPrice,
        (currency || "INR").toUpperCase(),
        duration,
        Boolean(is_free_trial),
        maxUsersVal,
        JSON.stringify(parsedFeatures),
        typeof is_active === "boolean" ? is_active : null,
        plan_id,
        Number(req.body.extra_doctor_price) > 0 ? Number(req.body.extra_doctor_price) : null,
      ]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Plan not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan updated successfully",
      data: (await saveLimits(result.rows[0].plan_id, req.body)) || result.rows[0],
    });
  } catch (error) {
    console.error("Error updating plan:", error);
    if (error.code === "23505") {
      return res.status(409).json({
        success: false,
        message: "A plan with this name or code already exists",
      });
    }
    return res.status(500).json({
      success: false,
      message: "Failed to update plan",
      error: error.message,
    });
  }
};

// Super Admin: Toggle active status
export const togglePlanStatus = async (req, res) => {
  try {
    const { plan_id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== "boolean") {
      return res.status(400).json({
        success: false,
        message: "is_active boolean is required",
      });
    }

    const result = await pool.query(
      `UPDATE plans
       SET is_active = $1, updated_at = CURRENT_TIMESTAMP
       WHERE plan_id = $2
       RETURNING *`,
      [is_active, plan_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Plan not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Plan ${is_active ? "activated" : "deactivated"}`,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error toggling plan status:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to toggle plan status",
      error: error.message,
    });
  }
};

// Super Admin: Delete plan (if not used in subscriptions)
export const deletePlan = async (req, res) => {
  try {
    const { plan_id } = req.params;
    const usage = await pool.query(
      `SELECT COUNT(*)::int AS cnt FROM hospital_subscriptions WHERE plan_id = $1`,
      [plan_id]
    );
    if (usage.rows[0].cnt > 0) {
      return res.status(409).json({
        success: false,
        message: `Cannot delete plan with ${usage.rows[0].cnt} hospital subscription record(s). Deactivate it instead.`,
      });
    }

    const result = await pool.query(
      `DELETE FROM plans WHERE plan_id = $1 RETURNING *`,
      [plan_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Plan not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Plan deleted successfully",
    });
  } catch (error) {
    console.error("Error deleting plan:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to delete plan",
      error: error.message,
    });
  }
};

// Get a hospital's current subscription & free-trial eligibility + history
export const getHospitalSubscription = async (req, res) => {
  try {
    const hospId = parseInt(req.params.hospital_id, 10);
    if (isNaN(hospId)) {
      return res.status(400).json({
        success: false,
        message: "Valid hospital_id is required",
      });
    }

    const [state, historyRes] = await Promise.all([
      getHospitalSubscriptionState(pool, hospId),
      pool.query(
        `SELECT hs.*, p.plan_code, p.duration_days, p.currency
         FROM hospital_subscriptions hs
         JOIN plans p ON p.plan_id = hs.plan_id
         WHERE hs.hospital_id = $1
         ORDER BY hs.created_at DESC, hs.subscription_id DESC`,
        [hospId]
      ),
    ]);

    return res.status(200).json({
      success: true,
      data: {
        ...state,
        history: historyRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching hospital subscription:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch hospital subscription",
      error: error.message,
    });
  }
};

// Subscribe a hospital to a plan (enforces single-use Free Trial & 1 active subscription at a time)
export const subscribeHospitalToPlan = async (req, res) => {
  const client = await pool.connect();
  try {
    const { hospital_id, plan_id } = req.body;
    const hospId = parseInt(hospital_id, 10);
    const planId = parseInt(plan_id, 10);

    if (isNaN(hospId) || isNaN(planId)) {
      return res.status(400).json({
        success: false,
        message: "Valid hospital_id and plan_id are required",
      });
    }

    await client.query("BEGIN");

    const hospRes = await client.query(
      `SELECT hospital_id, hospital_name, COALESCE(has_used_free_trial, FALSE) AS has_used_free_trial
       FROM hospital_info
       WHERE hospital_id = $1
       FOR UPDATE`,
      [hospId]
    );
    if (hospRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Hospital not found",
      });
    }

    const planRes = await client.query(
      `SELECT * FROM plans WHERE plan_id = $1 AND is_active = TRUE`,
      [planId]
    );
    if (planRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({
        success: false,
        message: "Selected plan not found or inactive",
      });
    }

    const hospital = hospRes.rows[0];
    const plan = planRes.rows[0];

    // Enforce one-time Free Trial rule per hospital
    if (plan.is_free_trial) {
      const priorTrialRes = await client.query(
        `SELECT subscription_id FROM hospital_subscriptions
         WHERE hospital_id = $1 AND is_free_trial = TRUE
         LIMIT 1`,
        [hospId]
      );

      if (hospital.has_used_free_trial || priorTrialRes.rows.length > 0) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message:
            "Free trial has already been claimed by this hospital. Each hospital can only use the free trial once.",
        });
      }
    }

    if (!plan.is_free_trial && (await billingId(hospId)) !== hospId && !isSuperAdmin(req.user)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "This branch is covered by your main clinic's plan. Change the plan from the main clinic." });
    }

    // what it costs for this number of doctors
    if (plan.facility) {
      const type = (await client.query("SELECT facility_type FROM hospital_info WHERE hospital_id = $1", [hospId])).rows[0]?.facility_type === "clinic" ? "clinic" : "hospital";
      if (type !== plan.facility) {
        await client.query("ROLLBACK");
        return res.status(400).json({ success: false, message: "This plan does not fit your number of doctors. Please choose another plan." });
      }
    }
    const active = (await client.query(
      `SELECT * FROM hospital_subscriptions WHERE hospital_id = $1 AND status = 'active' AND ends_at > CURRENT_TIMESTAMP ORDER BY ends_at DESC LIMIT 1`, [hospId])).rows[0];
    const q = quote(plan, req.body.seats ?? active?.doctor_seats ?? plan.included_doctors, await activeDoctors(client, hospId), active);
    if (q.error) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: q.error });
    }

    // A clinic asks for a paid plan; it starts when paid online (routes/planPay.js) or when the super admin switches it on.
    if ((seatPlan(plan) || (platformPay() && q.amount > 0)) && !isSuperAdmin(req.user)) {
      await client.query("DELETE FROM hospital_subscriptions WHERE hospital_id = $1 AND status = 'requested'", [hospId]);
      await client.query(
        `INSERT INTO hospital_subscriptions (hospital_id, plan_id, plan_name, status, starts_at, ends_at, amount_paid, doctor_seats)
         VALUES ($1,$2,$3,'requested',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,$4,$5)`, [hospId, plan.plan_id, plan.plan_name, q.amount, q.seats]);
      await client.query("COMMIT");
      return res.status(202).json({ success: true, requested: true, message: platformPay() ? "Press Pay now to start it." : "Request sent. Your plan starts once payment is confirmed.", data: { amount: q.amount, seats: q.seats } });
    }
    await client.query("DELETE FROM hospital_subscriptions WHERE hospital_id = $1 AND status = 'requested'", [hospId]);

    // Deactivate/replace any previous active subscription so only one is active at a time
    await client.query(
      `UPDATE hospital_subscriptions
       SET status = 'replaced', updated_at = CURRENT_TIMESTAMP
       WHERE hospital_id = $1 AND status = 'active'`,
      [hospId]
    );

    const durationDays = parseInt(plan.duration_days, 10) || 14;
    const subInsert = await client.query(
      `INSERT INTO hospital_subscriptions (
        hospital_id, plan_id, plan_name, is_free_trial, status,
        starts_at, ends_at, amount_paid, created_at, updated_at, doctor_seats
      ) VALUES (
        $1, $2, $3, $4, 'active',
        CURRENT_TIMESTAMP,
        COALESCE($7::timestamp, CURRENT_TIMESTAMP) + ($5 || ' days')::interval,
        $6,
        CURRENT_TIMESTAMP,
        CURRENT_TIMESTAMP,
        $8
      )
      RETURNING *`,
      [
        hospId,
        plan.plan_id,
        plan.plan_name,
        Boolean(plan.is_free_trial),
        q.kind === "add" ? 0 : durationDays,
        plan.is_free_trial ? 0 : q.amount,
        q.kind === "new" ? null : active.ends_at,
        q.seats,
      ]
    );

    if (plan.is_free_trial) {
      await client.query(
        `UPDATE hospital_info
         SET has_used_free_trial = TRUE, date_updated = CURRENT_TIMESTAMP
         WHERE hospital_id = $1`,
        [hospId]
      );
    }

    await client.query("COMMIT");
    await syncView(hospId);

    const updatedState = await getHospitalSubscriptionState(pool, hospId);

    const newSub = subInsert.rows[0];
    getHospitalNotificationEmails(pool, hospId)
      .then(({ hospitalName, recipients }) =>
        Promise.all(
          recipients.map((r) =>
            sendPlanActivatedEmail({
              to: r.email,
              hospitalName: hospitalName || hospital.hospital_name,
              adminName: r.name,
              planName: plan.plan_name,
              price: plan.price,
              currency: plan.currency,
              durationDays,
              startsAt: newSub.starts_at,
              endsAt: newSub.ends_at,
              isFreeTrial: Boolean(plan.is_free_trial),
            })
          )
        )
      )
      .catch((err) =>
        console.error("Failed to send plan activation email:", err.message)
      );

    return res.status(201).json({
      success: true,
      message: `${plan.plan_name} plan activated for ${hospital.hospital_name}`,
      data: {
        subscription: subInsert.rows[0],
        ...updatedState,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error subscribing hospital to plan:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to activate plan",
      error: error.message,
    });
  }
};

// Super Admin: List all hospital subscriptions
export const getAllSubscriptions = async (req, res) => {
  try {
    const result = await pool.query(`
      SELECT
        hs.*,
        h.hospital_name,
        h.email AS hospital_email,
        h.has_used_free_trial,
        p.plan_code,
        p.duration_days,
        p.currency,
        GREATEST(0, CEIL(EXTRACT(EPOCH FROM (hs.ends_at - CURRENT_TIMESTAMP)) / 86400))::int AS days_remaining,
        CASE
          WHEN hs.status = 'active' AND hs.ends_at <= CURRENT_TIMESTAMP THEN 'expired'
          ELSE hs.status
        END AS effective_status
      FROM hospital_subscriptions hs
      JOIN hospital_info h ON h.hospital_id = hs.hospital_id
      JOIN plans p ON p.plan_id = hs.plan_id
      ORDER BY hs.created_at DESC, hs.subscription_id DESC
    `);
    for (const row of result.rows) if (row.doctor_seats != null) row.active_doctors = await activeDoctors(pool, row.hospital_id);

    return res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error fetching all subscriptions:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch subscriptions",
      error: error.message,
    });
  }
};

// How many doctors the signed-in hospital has, what it pays for, and any request waiting.
export const getSeats = async (req, res) => {
  const id = req.user?.hospital_id || (req.user && isSuperAdmin(req.user) && Number(req.query.hospital_id));
  if (!id) return res.status(400).json({ success: false, message: "Sign in as a hospital user" });
  try {
    const planOf = await billingId(id);
    const rows = (await tenant.exit(async () => pool.query(
      `SELECT plan_id, plan_name, status, ends_at, doctor_seats, amount_paid::float AS amount FROM hospital_subscriptions
        WHERE hospital_id = $1 AND (status = 'requested' OR (status = 'active' AND ends_at > CURRENT_TIMESTAMP)) ORDER BY ends_at DESC`, [planOf]))).rows;
    const h = (await pool.query("SELECT facility_type, planned_doctors FROM hospital_info WHERE hospital_id = $1", [id])).rows[0];
    const facility = h?.facility_type === "clinic" ? "clinic" : "hospital";
    res.json({ success: true, data: { facility, planned: h?.planned_doctors ?? null, payment: await paymentInfo(id), credits: await creditState(id), creditOffer: { packs: CREDIT_PACKS, free: FREE_CREDITS[facility] }, branches: await branchState(id), doctors: await activeDoctors(pool, id), active: rows.find((r) => r.status === "active") || null, requested: rows.find((r) => r.status === "requested") || null } });
  } catch (error) {
    console.error("Error reading seats:", error);
    res.status(500).json({ success: false, message: "Failed to read the plan" });
  }
};

// extra branches: how many this clinic has, what is paid for, and any request waiting
const branchRows = async (id) => (await tenant.exit(() => pool.query(
  `SELECT addon_id, branches, status, amount::float AS amount, ends_at FROM branch_addons
    WHERE hospital_id = $1 AND (status = 'requested' OR (status = 'active' AND ends_at > CURRENT_TIMESTAMP)) ORDER BY addon_id DESC`, [id]))).rows;

async function branchState(id) {
  const info = (await tenant.exit(() => pool.query(
    `SELECT h.facility_type, h.parent_hospital_id, m.hospital_name AS main_name,
        (SELECT COUNT(*)::int FROM hospital_info b WHERE b.parent_hospital_id = h.hospital_id) AS have
       FROM hospital_info h LEFT JOIN hospital_info m ON m.hospital_id = h.parent_hospital_id WHERE h.hospital_id = $1`, [id]))).rows[0] || {};
  const rows = await branchRows(id);
  return {
    is_branch: Boolean(info.parent_hospital_id), main_name: info.main_name || null, covered_by_main: (await billingId(id)) !== Number(id),
    have: info.have || 0, covered: (await coveredBranches(id)).length,
    prices: BRANCH_PRICES[info.facility_type === "clinic" ? "clinic" : "hospital"],
    active: rows.find((r) => r.status === "active") || null, requested: rows.find((r) => r.status === "requested") || null,
  };
}

// The main clinic asks for extra branches; the super admin switches them on once paid.
export const setBranches = async (req, res) => {
  const boss = isSuperAdmin(req.user);
  const id = Number(boss ? req.body?.hospital_id : req.user?.hospital_id);
  const roles = String(req.user?.role || "").toLowerCase().split(",").map((r) => r.trim());
  if (!id || !(boss || roles.includes("admin"))) return res.status(403).json({ success: false, message: "Only an administrator can add branches" });
  try {
    await tenant.exit(async () => {
      const h = (await pool.query(
        `SELECT facility_type, parent_hospital_id, EXISTS (SELECT 1 FROM hospital_subscriptions s WHERE s.hospital_id = $1 AND s.status = 'active'
            AND s.ends_at > CURRENT_TIMESTAMP AND COALESCE(s.is_free_trial, FALSE) = FALSE) AS paid FROM hospital_info WHERE hospital_id = $1`, [id])).rows[0];
      if (!h) return res.status(404).json({ success: false, message: "Clinic not found" });
      if (h.parent_hospital_id) return res.status(400).json({ success: false, message: "Branches are added from the main clinic." });
      if (!h.paid) return res.status(400).json({ success: false, message: "Start a paid plan first, then add branches." });
      const n = Number(req.body?.branches), active = (await branchRows(id)).find((r) => r.status === "active");
      const q = quoteBranches(h.facility_type === "clinic" ? "clinic" : "hospital", n, active);
      if (q.error) return res.status(400).json({ success: false, message: q.error });
      await pool.query("DELETE FROM branch_addons WHERE hospital_id = $1 AND status = 'requested'", [id]);
      if (boss) await pool.query("UPDATE branch_addons SET status = 'replaced', updated_at = CURRENT_TIMESTAMP WHERE hospital_id = $1 AND status = 'active'", [id]);
      await pool.query(
        `INSERT INTO branch_addons (hospital_id, branches, status, amount, ends_at)
         VALUES ($1, $2, $3::varchar, $4, CASE WHEN $3::varchar = 'active' THEN COALESCE($5::timestamptz, CURRENT_TIMESTAMP) + $6 * INTERVAL '1 day' END)`,
        // more branches end with the paid year; an early renewal is added after it, so no days are lost
        [id, n, boss ? "active" : "requested", q.amount, q.kind === "new" ? null : active.ends_at, q.kind === "add" ? 0 : 365]);
      res.status(boss ? 201 : 202).json({ success: true, message: boss ? "Branches switched on." : (platformPay() ? "Press Pay now to cover them." : "Request sent. The branches are covered once payment is confirmed."), data: { amount: q.amount, branches: n } });
    });
  } catch (error) {
    console.error("Error adding branches:", error);
    res.status(500).json({ success: false, message: "Failed to add branches" });
  }
};

// Super Admin: requests for extra branches waiting for payment
export const getBranchRequests = async (req, res) => {
  if (!isSuperAdmin(req.user)) return res.status(403).json({ success: false, message: "Super admin only" });
  try {
    const { rows } = await pool.query(
      `SELECT a.addon_id, a.hospital_id, h.hospital_name, a.branches, a.amount::float AS amount FROM branch_addons a
         JOIN hospital_info h ON h.hospital_id = a.hospital_id WHERE a.status = 'requested' ORDER BY a.addon_id`);
    res.json({ success: true, data: rows });
  } catch (error) {
    console.error("Error reading branch requests:", error);
    res.status(500).json({ success: false, message: "Failed to read branch requests" });
  }
};
