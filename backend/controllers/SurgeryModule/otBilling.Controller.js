import pool from "../../config/database.js";
import {
  BILLING_TRIGGER_POLICIES,
  auditSurgeryServiceMasterSync,
  billSurgeryIntoExistingBilling,
  checkSurgeryBillingEligibility,
  getBillingPolicyConfig,
  getSurgeryInventoryReconciliation,
  repairMissingSurgeryServiceSync,
} from "../../services/SurgeryModule/otBillingIntegration.service.js";

const resolveHospitalId = (req) => {
  const raw = req.user?.hospital_id ?? req.query?.hospital_id ?? req.body?.hospital_id;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const resolveUserId = (req) => {
  const raw = req.user?.employee_id ?? req.user?.id ?? req.body?.updated_by ?? req.body?.created_by;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

// GET /api/ot-billing/policy
export const getOtBillingPolicy = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const policy = await getBillingPolicyConfig(pool, hospitalId);
    res.status(200).json({ success: true, policies: BILLING_TRIGGER_POLICIES, data: policy });
  } catch (error) {
    console.error("Error in getOtBillingPolicy:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// PUT /api/ot-billing/policy
export const updateOtBillingPolicy = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const userId = resolveUserId(req);
    const {
      billing_trigger_policy = "FLEXIBLE",
      reuse_existing_unpaid_invoice = true,
      allow_consumable_item_billing = true,
    } = req.body;

    if (!hospitalId || !BILLING_TRIGGER_POLICIES.includes(billing_trigger_policy)) {
      return res.status(400).json({ success: false, message: "Valid hospital_id and billing_trigger_policy required" });
    }

    const resUpsert = await pool.query(
      `INSERT INTO ot_billing_policy_config (
         hospital_id, billing_trigger_policy, reuse_existing_unpaid_invoice, allow_consumable_item_billing, updated_by, updated_at
       ) VALUES ($1,$2,$3,$4,$5,CURRENT_TIMESTAMP)
       ON CONFLICT (hospital_id) DO UPDATE SET
         billing_trigger_policy = EXCLUDED.billing_trigger_policy,
         reuse_existing_unpaid_invoice = EXCLUDED.reuse_existing_unpaid_invoice,
         allow_consumable_item_billing = EXCLUDED.allow_consumable_item_billing,
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        hospitalId,
        billing_trigger_policy,
        Boolean(reuse_existing_unpaid_invoice),
        Boolean(allow_consumable_item_billing),
        userId,
      ]
    );
    res.status(200).json({ success: true, message: "Billing policy updated", data: resUpsert.rows[0] });
  } catch (error) {
    console.error("Error in updateOtBillingPolicy:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-billing/service-sync-audit
export const getServiceSyncAudit = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const rows = await auditSurgeryServiceMasterSync(pool, hospitalId);
    res.status(200).json({
      success: true,
      summary: {
        total_surgeries: rows.length,
        synced_count: rows.filter((r) => r.is_synced).length,
        unsynced_count: rows.filter((r) => !r.is_synced).length,
      },
      data: rows,
    });
  } catch (error) {
    console.error("Error in getServiceSyncAudit:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// POST /api/ot-billing/service-sync-repair
export const syncAllSurgeriesToServices = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const synced = await repairMissingSurgeryServiceSync(client, hospitalId);
    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: `Synchronized ${synced.length} Surgery Master record(s) with Service Master`,
      count: synced.length,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in syncAllSurgeriesToServices:", error);
    res.status(500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// GET /api/ot-billing/surgeries - List surgery bookings with Service Master pricing & Billing status
export const getBillableSurgeriesList = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });

    const { patient_id, only_unbilled, search } = req.query;
    const policy = await getBillingPolicyConfig(pool, hospitalId);

    const conditions = ["ss.hospital_id = $1"];
    const params = [hospitalId];
    let pIdx = 2;

    if (patient_id) {
      conditions.push(`ss.patient_id = $${pIdx++}`);
      params.push(parseInt(patient_id, 10));
    }

    const query = `
      SELECT
        ss.schedule_id, ss.order_id, ss.patient_id, ss.room_id,
        ss.scheduled_start_time, ss.actual_end_time, ss.schedule_status, ss.is_emergency,
        so.surgery_id, so.admission_id, so.visit_id, so.encounter_type,
        sm.surgery_name, sm.surgery_code, sm.surgery_price,
        sim.service_id, sim.service_name, sim.service_type, sim.price AS service_price, sim.currency,
        COALESCE(tm.tax_percent, 0) AS tax_percent,
        p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        r.room_name AS ot_room_name,
        CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
        COALESCE(ir.is_finalized, FALSE) AS is_intraop_finalized,
        MAX(CASE WHEN bl.charge_category = 'PRIMARY_SURGERY' THEN bi.invoice_number ELSE NULL END) AS primary_invoice_number,
        MAX(CASE WHEN bl.charge_category = 'PRIMARY_SURGERY' THEN bi.id ELSE NULL END) AS primary_invoice_id,
        BOOL_OR(bl.charge_category = 'PRIMARY_SURGERY') AS primary_billed,
        BOOL_OR(bi.is_paid) AS any_invoice_paid,
        COUNT(DISTINCT bl.link_id)::int AS billed_lines_count,
        COALESCE(SUM(bl.line_total), 0)::numeric AS total_billed_amount,
        COUNT(DISTINCT u.usage_id) FILTER (
          WHERE u.consumption_status = 'Consumed' AND u.record_type IN ('CONSUMABLE', 'IMPLANT')
        )::int AS consumed_items_count
      FROM surgery_schedule ss
      LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
      LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
      LEFT JOIN service_item_mapping sim
        ON sim.hospital_id = ss.hospital_id AND sim.service_type = 'Operation Surgery' AND sim.service_ref_id = so.surgery_id
      LEFT JOIN tax_master tm ON tm.tax_id = sim.tax_id
      JOIN patients p ON p.patient_id = ss.patient_id
      LEFT JOIN rooms r ON r.room_id = ss.room_id
      LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
      LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
      LEFT JOIN ot_surgery_billing_links bl ON bl.schedule_id = ss.schedule_id
      LEFT JOIN billing_invoice bi ON bi.id = bl.invoice_id
      LEFT JOIN ot_intraop_equipment_consumables u ON u.schedule_id = ss.schedule_id
      WHERE ${conditions.join(" AND ")}
      GROUP BY
        ss.schedule_id, so.order_id, sm.surgery_id, sim.service_id, tm.tax_id,
        p.patient_id, r.room_id, surg.employee_id, ir.intraop_id
      ORDER BY ss.scheduled_start_time DESC
    `;

    const resRows = await pool.query(query, params);
    const enriched = resRows.rows
      .map((row) => {
        const isCancelled = ["Cancelled", "Postponed"].includes(row.schedule_status);
        const isCompleted = row.schedule_status === "Completed" || row.is_intraop_finalized;
        const policyBlocked = policy.billing_trigger_policy === "AFTER_COMPLETION" && !isCompleted;
        const canBillPrimary = !isCancelled && !policyBlocked && !row.primary_billed && Boolean(row.service_id);
        return {
          ...row,
          can_bill_primary: canBillPrimary,
          billing_block_reason: isCancelled
            ? `Surgery is ${row.schedule_status}`
            : policyBlocked
            ? "Policy requires completion before billing"
            : row.primary_billed
            ? `Already billed (${row.primary_invoice_number})`
            : !row.service_id
            ? "Missing Operation Surgery service link"
            : null,
        };
      })
      .filter((r) => {
        if (only_unbilled === "true" && !r.can_bill_primary) return false;
        if (search && String(search).trim()) {
          const t = String(search).trim().toLowerCase();
          const hay = `${r.patient_name} ${r.umr_no} ${r.surgery_name} ${r.primary_invoice_number || ""}`.toLowerCase();
          if (!hay.includes(t)) return false;
        }
        return true;
      });

    res.status(200).json({ success: true, policy, count: enriched.length, data: enriched });
  } catch (error) {
    console.error("Error in getBillableSurgeriesList:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// GET /api/ot-billing/surgeries/:scheduleId/detail - Configurable billing preview + existing services & consumables
export const getSurgeryBillingDetail = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const scheduleId = parseInt(req.params.scheduleId, 10);
    if (!hospitalId || Number.isNaN(scheduleId)) {
      return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
    }

    let eligibility;
    try {
      eligibility = await checkSurgeryBillingEligibility(pool, hospitalId, scheduleId);
    } catch (eligErr) {
      return res.status(eligErr.statusCode || 400).json({ success: false, message: eligErr.message });
    }

    const [servicesRes, consumedRes, discountsRes, openInvoicesRes] = await Promise.all([
      pool.query(
        `SELECT sim.service_id, sim.service_name, sim.service_type, sim.price, sim.currency,
                COALESCE(tm.tax_percent, 0) AS tax_percent
         FROM service_item_mapping sim
         LEFT JOIN tax_master tm ON tm.tax_id = sim.tax_id
         WHERE sim.hospital_id = $1 AND COALESCE(sim.is_active, TRUE) = TRUE
           AND sim.service_type <> 'Operation Surgery'
         ORDER BY sim.service_type ASC, sim.service_name ASC`,
        [hospitalId]
      ),
      pool.query(
        `SELECT u.*, s.selling_price, st.store_name, bl.link_id IS NOT NULL AS already_billed,
                bi.invoice_number AS billed_invoice_number
         FROM ot_intraop_equipment_consumables u
         LEFT JOIN stock s ON s.id = u.stock_id
         LEFT JOIN store_master st ON st.store_id = u.store_id
         LEFT JOIN ot_surgery_billing_links bl ON bl.usage_id = u.usage_id
         LEFT JOIN billing_invoice bi ON bi.id = bl.invoice_id
         WHERE u.hospital_id = $1 AND u.schedule_id = $2 AND u.consumption_status = 'Consumed'
         ORDER BY u.consumed_at DESC`,
        [hospitalId, scheduleId]
      ),
      pool.query(
        `SELECT discount_id, discount_code, discount_name, discount_type, discount_value
         FROM discount_master
         WHERE hospital_id = $1 AND is_active = TRUE AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)
         ORDER BY discount_name ASC`,
        [hospitalId]
      ),
      pool.query(
        `SELECT id AS invoice_id, invoice_number, total_amount, final_amount, is_paid, created_at
         FROM billing_invoice
         WHERE hospital_id = $1 AND patient_id = $2 AND is_paid = FALSE
         ORDER BY created_at DESC`,
        [hospitalId, eligibility.booking.patient_id]
      ),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...eligibility,
        additional_configured_services: servicesRes.rows,
        consumed_traceable_items: consumedRes.rows,
        discounts: discountsRes.rows,
        open_unpaid_invoices: openInvoicesRes.rows,
      },
    });
  } catch (error) {
    console.error("Error in getSurgeryBillingDetail:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};

// POST /api/ot-billing/surgeries/:scheduleId/bill - Generate/append invoice inside existing billing_invoice
export const billSurgeryHandler = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await billSurgeryIntoExistingBilling(client, {
      hospitalId,
      scheduleId,
      userId,
      ...req.body,
    });
    await client.query("COMMIT");
    res.status(result.reused_existing_invoice ? 200 : 201).json({
      success: true,
      message: result.reused_existing_invoice
        ? `Surgery charges added to existing unpaid Invoice ${result.invoice.invoice_number}`
        : `Created Invoice ${result.invoice.invoice_number} in existing Billing`,
      data: result,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in billSurgeryHandler:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// GET /api/ot-billing/inventory-reconciliation
export const getInventoryReconciliationHandler = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) return res.status(400).json({ success: false, message: "hospital_id is required" });
    const data = await getSurgeryInventoryReconciliation(pool, hospitalId, req.query.schedule_id || null);
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getInventoryReconciliationHandler:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};
