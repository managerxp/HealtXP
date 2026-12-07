/**
 * Stage 9: Existing Billing, Service Master & Inventory Integration Service
 * Connects Surgery Master / Bookings / Consumed OT Inventory directly with:
 * - `service_item_mapping` ('Operation Surgery' & hospital configured services)
 * - `billing_invoice` & `billing_invoice_items` & `discount_master` & `postPatientInvoiceVoucher`
 * - `stock` & `non_asset_movement_history` (reconciliation & traceability)
 * Zero duplicate invoice/receipt tables, zero invented prices/services.
 */

import { postPatientInvoiceVoucher } from "../accounting/accountingEngine.service.js";
import { syncSurgeryToServiceItemMapping } from "./surgeryServiceSync.service.js";

export const BILLING_TRIGGER_POLICIES = ["FLEXIBLE", "AFTER_COMPLETION", "BEFORE_SURGERY"];

/**
 * Retrieve hospital OT billing trigger policy (metadata only).
 */
export async function getBillingPolicyConfig(db, hospitalId) {
  const res = await db.query(
    `SELECT * FROM ot_billing_policy_config WHERE hospital_id = $1`,
    [hospitalId]
  );
  if (res.rows.length > 0) return res.rows[0];
  return {
    hospital_id: hospitalId,
    billing_trigger_policy: "FLEXIBLE",
    reuse_existing_unpaid_invoice: true,
    allow_consumable_item_billing: true,
  };
}

/**
 * Generate standard sequential invoice number matching NewBill (`INV-DDMMYY-XXXX`).
 */
export async function generateNextInvoiceNumber(client, hospitalId) {
  const today = new Date();
  const day = String(today.getDate()).padStart(2, "0");
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const year = String(today.getFullYear()).slice(-2);
  const dateStr = day + month + year;

  const maxRes = await client.query(
    `SELECT MAX(CAST(SUBSTRING(invoice_number FROM '-(\\d{4})$') AS INTEGER)) AS max_seq
     FROM billing_invoice
     WHERE DATE(invoice_date) = CURRENT_DATE
       AND hospital_id = $1
       AND invoice_number LIKE $2`,
    [hospitalId, `INV-${dateStr}-%`]
  );

  const nextSeq = (parseInt(maxRes.rows[0]?.max_seq, 10) || 0) + 1;
  return `INV-${dateStr}-${String(nextSeq).padStart(4, "0")}`;
}

/**
 * Compute discount & final amount using existing `discount_master`.
 */
async function resolveDiscountAmount(client, hospitalId, discountId, grossTotal) {
  if (!discountId) return { discountData: null, discountAmount: 0, finalAmount: grossTotal };
  const discRes = await client.query(
    `SELECT discount_id, discount_code, discount_name, discount_type, discount_value
     FROM discount_master
     WHERE discount_id = $1 AND hospital_id = $2 AND is_active = TRUE
       AND (valid_to IS NULL OR valid_to >= CURRENT_DATE)`,
    [discountId, hospitalId]
  );
  if (discRes.rows.length === 0) {
    const err = new Error("Selected discount is invalid or expired");
    err.statusCode = 404;
    throw err;
  }
  const d = discRes.rows[0];
  let discAmt = 0;
  if (d.discount_type === "PERCENT") {
    discAmt = (grossTotal * parseFloat(d.discount_value)) / 100;
  } else if (d.discount_type === "FLAT") {
    discAmt = Math.min(grossTotal, parseFloat(d.discount_value));
  }
  return {
    discountData: d,
    discountAmount: discAmt,
    finalAmount: Math.max(0, grossTotal - discAmt),
  };
}

/**
 * Audit all active/inactive Surgery Master <-> Service Master ('Operation Surgery') 1:1 mappings.
 */
export async function auditSurgeryServiceMasterSync(db, hospitalId) {
  const res = await db.query(
    `SELECT
       sm.surgery_id, sm.surgery_name, sm.surgery_code, sm.specialty,
       sm.surgery_price, sm.tax_id, sm.is_active AS surgery_active, sm.service_id AS master_service_id,
       sim.service_id AS linked_service_id, sim.service_name AS linked_service_name,
       sim.price AS linked_service_price, sim.tax_id AS linked_tax_id,
       sim.is_active AS linked_service_active, sim.service_type,
       COALESCE(tm.tax_percent, 0) AS tax_percent
     FROM surgery_master sm
     LEFT JOIN service_item_mapping sim
       ON sim.hospital_id = sm.hospital_id
      AND sim.service_type = 'Operation Surgery'
      AND sim.service_ref_id = sm.surgery_id
     LEFT JOIN tax_master tm ON tm.tax_id = sim.tax_id
     WHERE sm.hospital_id = $1
     ORDER BY sm.surgery_name ASC`,
    [hospitalId]
  );

  return res.rows.map((r) => {
    const hasService = Boolean(r.linked_service_id);
    const priceMatch = hasService && Number(r.linked_service_price) === Number(r.surgery_price);
    const nameMatch = hasService && String(r.linked_service_name).trim() === String(r.surgery_name).trim();
    const isSynced = hasService && priceMatch && nameMatch && Number(r.master_service_id) === Number(r.linked_service_id);
    return {
      ...r,
      is_synced: isSynced,
    };
  });
}

/**
 * Sync any out-of-sync surgery_master records cleanly with service_item_mapping.
 */
export async function repairMissingSurgeryServiceSync(client, hospitalId) {
  const rows = await client.query(
    `SELECT * FROM surgery_master WHERE hospital_id = $1`,
    [hospitalId]
  );
  const synced = [];
  for (const s of rows.rows) {
    const res = await syncSurgeryToServiceItemMapping(client, s);
    synced.push(res);
  }
  return synced;
}

/**
 * Validate surgery billing eligibility (blocks Cancelled/Postponed, respects hospital policy, checks duplicate billing).
 */
export async function checkSurgeryBillingEligibility(db, hospitalId, scheduleId, policy = null) {
  const activePolicy = policy || (await getBillingPolicyConfig(db, hospitalId));

  const schedRes = await db.query(
    `SELECT ss.*,
            so.surgery_id, so.admission_id, so.visit_id, so.casesheet_id,
            sm.surgery_name, sm.surgery_code, sm.surgery_price, sm.is_active AS surgery_active,
            sim.service_id, sim.service_name, sim.service_type, sim.price AS service_price, sim.tax_id,
            COALESCE(tm.tax_percent, 0) AS tax_percent,
            p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
            ir.is_finalized
     FROM surgery_schedule ss
     LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
     LEFT JOIN service_item_mapping sim
       ON sim.hospital_id = ss.hospital_id
      AND sim.service_type = 'Operation Surgery'
      AND sim.service_ref_id = so.surgery_id
     LEFT JOIN tax_master tm ON tm.tax_id = sim.tax_id
     JOIN patients p ON p.patient_id = ss.patient_id
     LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
    [scheduleId, hospitalId]
  );

  if (schedRes.rows.length === 0) {
    const err = new Error("Surgery booking not found for this hospital");
    err.statusCode = 404;
    throw err;
  }

  const booking = schedRes.rows[0];
  if (["Cancelled", "Postponed"].includes(booking.schedule_status)) {
    const err = new Error(
      `Accidental billing prevented: Surgery #${scheduleId} is "${booking.schedule_status}" and cannot be billed.`
    );
    err.statusCode = 409;
    throw err;
  }

  const isCompleted = booking.schedule_status === "Completed" || Boolean(booking.is_finalized);
  if (activePolicy.billing_trigger_policy === "AFTER_COMPLETION" && !isCompleted) {
    const err = new Error(
      `Hospital billing policy (${activePolicy.billing_trigger_policy}) requires surgery completion before generating surgery charges.`
    );
    err.statusCode = 409;
    throw err;
  }

  const linksRes = await db.query(
    `SELECT l.*, bi.invoice_number, bi.is_paid, bi.total_amount AS invoice_total, bi.final_amount AS invoice_final_amount
     FROM ot_surgery_billing_links l
     JOIN billing_invoice bi ON bi.id = l.invoice_id
     WHERE l.hospital_id = $1 AND l.schedule_id = $2
     ORDER BY l.created_at DESC`,
    [hospitalId, scheduleId]
  );

  const primaryLink = linksRes.rows.find((l) => l.charge_category === "PRIMARY_SURGERY") || null;

  return {
    booking,
    policy: activePolicy,
    is_completed: isCompleted,
    primary_billed: Boolean(primaryLink),
    primary_link: primaryLink,
    existing_links: linksRes.rows,
  };
}

/**
 * Link externally created invoice items (from NewBill `/create-invoice` or Billing.jsx) back to `ot_surgery_billing_links`.
 * Enforces cancellation prevention, billing trigger policy, and duplicate surgery charge prevention.
 */
export async function validateAndLinkExternalSurgeryItems(
  client,
  { hospitalId, patientId, invoiceId, insertedItemsWithMeta = [], userId = null }
) {
  const linked = [];
  const policy = await getBillingPolicyConfig(client, hospitalId);

  for (const entry of insertedItemsWithMeta) {
    const scheduleId = entry.schedule_id ? parseInt(entry.schedule_id, 10) : null;
    if (!scheduleId) continue;

    const elig = await checkSurgeryBillingEligibility(client, hospitalId, scheduleId, policy);
    if (Number(elig.booking.patient_id) !== Number(patientId)) {
      const err = new Error(`Surgery booking #${scheduleId} does not belong to selected patient`);
      err.statusCode = 400;
      throw err;
    }

    const isPrimary =
      entry.charge_category === "PRIMARY_SURGERY" ||
      (entry.service_id && Number(entry.service_id) === Number(elig.booking.service_id));

    if (isPrimary && elig.primary_billed) {
      const err = new Error(
        `Duplicate surgery charge blocked: Primary surgery for Schedule #${scheduleId} is already billed on Invoice ${elig.primary_link.invoice_number}.`
      );
      err.statusCode = 409;
      throw err;
    }

    const linkRes = await client.query(
      `INSERT INTO ot_surgery_billing_links (
         hospital_id, schedule_id, order_id, patient_id, surgery_id, service_id,
         invoice_id, invoice_item_id, charge_category, usage_id,
         quantity, unit_price, tax_percent, line_total, billing_trigger_stage, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [
        hospitalId,
        scheduleId,
        elig.booking.order_id || null,
        patientId,
        elig.booking.surgery_id || null,
        entry.service_id || null,
        invoiceId,
        entry.inserted_item_id,
        isPrimary ? "PRIMARY_SURGERY" : entry.charge_category || "ADDITIONAL_SERVICE",
        entry.usage_id || null,
        entry.quantity || 1,
        entry.unit_price || 0,
        elig.booking.tax_percent || 0,
        entry.total_price || 0,
        elig.is_completed ? "POST_COMPLETION" : "PRE_SURGERY",
        userId,
      ]
    );
    linked.push(linkRes.rows[0]);
  }
  return linked;
}

/**
 * Bill Surgery Charges, Additional Configured Services, and Consumed Traceable Consumables
 * directly into existing `billing_invoice` & `billing_invoice_items`.
 * Reuses an existing open unpaid invoice for the patient/admission if configured & present,
 * or creates a new standard `billing_invoice` + Accounting Voucher. Never overwrites paid historical invoices.
 */
export async function billSurgeryIntoExistingBilling(
  client,
  {
    hospitalId,
    scheduleId,
    userId = null,
    include_primary_surgery = true,
    additional_service_ids = [],
    consumable_usage_ids = [],
    discount_id = null,
    reuse_existing_invoice = null,
  }
) {
  const policy = await getBillingPolicyConfig(client, hospitalId);
  const shouldReuse =
    typeof reuse_existing_invoice === "boolean"
      ? reuse_existing_invoice
      : Boolean(policy.reuse_existing_unpaid_invoice);

  const elig = await checkSurgeryBillingEligibility(client, hospitalId, scheduleId, policy);
  const booking = elig.booking;

  const pendingLines = [];

  // 1. Primary Surgery Service (1:1 Operation Surgery from Service Master)
  if (include_primary_surgery) {
    if (elig.primary_billed) {
      const err = new Error(
        `Duplicate billing prevented: Surgery "${booking.surgery_name}" (Schedule #${scheduleId}) is already billed on Invoice ${elig.primary_link.invoice_number}.`
      );
      err.statusCode = 409;
      throw err;
    }
    if (!booking.service_id) {
      const err = new Error(
        `Surgery Master "${booking.surgery_name}" is missing an Operation Surgery entry in Service Master. Sync Service Master first.`
      );
      err.statusCode = 409;
      throw err;
    }

    const basePrice = parseFloat(booking.service_price);
    const taxPct = parseFloat(booking.tax_percent || 0);
    const taxedUnit = basePrice * (1 + taxPct / 100);

    pendingLines.push({
      charge_category: "PRIMARY_SURGERY",
      service_id: booking.service_id,
      service_name: booking.service_name,
      service_type: booking.service_type,
      usage_id: null,
      quantity: 1,
      unit_price: Math.round(taxedUnit * 100) / 100,
      tax_percent: taxPct,
      total_price: Math.round(taxedUnit * 100) / 100,
    });
  }

  // 2. Additional Configured Hospital Services (e.g. OT Usage, Anaesthesia, Surgeon Charges — strictly existing services)
  const addIds = [...new Set((additional_service_ids || []).map((id) => parseInt(id, 10)).filter((n) => n > 0))];
  if (addIds.length > 0) {
    const svcRes = await client.query(
      `SELECT sim.*, COALESCE(tm.tax_percent, 0) AS tax_percent
       FROM service_item_mapping sim
       LEFT JOIN tax_master tm ON tm.tax_id = sim.tax_id
       WHERE sim.hospital_id = $1 AND sim.service_id = ANY($2) AND COALESCE(sim.is_active, TRUE) = TRUE`,
      [hospitalId, addIds]
    );
    if (svcRes.rows.length !== addIds.length) {
      const err = new Error("One or more selected additional services do not exist or are inactive in Service Master");
      err.statusCode = 400;
      throw err;
    }
    for (const s of svcRes.rows) {
      const base = parseFloat(s.price);
      const taxPct = parseFloat(s.tax_percent || 0);
      const unitWithTax = Math.round(base * (1 + taxPct / 100) * 100) / 100;
      pendingLines.push({
        charge_category: "ADDITIONAL_SERVICE",
        service_id: s.service_id,
        service_name: s.service_name,
        service_type: s.service_type,
        usage_id: null,
        quantity: 1,
        unit_price: unitWithTax,
        tax_percent: taxPct,
        total_price: unitWithTax,
      });
    }
  }

  // 3. Consumed Surgery Consumables / Implants (strictly Consumed rows, checks duplicate billing, real stock price)
  const usageIds = [...new Set((consumable_usage_ids || []).map((id) => parseInt(id, 10)).filter((n) => n > 0))];
  if (usageIds.length > 0) {
    const usageRes = await client.query(
      `SELECT u.*, s.selling_price, im.item_name AS master_item_name,
              sim.service_id AS mapped_service_id, sim.price AS mapped_service_price
       FROM ot_intraop_equipment_consumables u
       LEFT JOIN stock s ON s.id = u.stock_id
       LEFT JOIN item_master im ON im.item_id = u.item_id
       LEFT JOIN service_item_mapping sim
         ON sim.hospital_id = u.hospital_id AND sim.service_ref_id = u.item_id AND LOWER(sim.service_type) IN ('pharmacy', 'consumable', 'implant')
       WHERE u.hospital_id = $1 AND u.schedule_id = $2 AND u.usage_id = ANY($3)`,
      [hospitalId, scheduleId, usageIds]
    );
    if (usageRes.rows.length !== usageIds.length) {
      const err = new Error("One or more selected consumable/implant rows were not found for this surgery");
      err.statusCode = 404;
      throw err;
    }

    const billedCheck = await client.query(
      `SELECT usage_id FROM ot_surgery_billing_links WHERE hospital_id = $1 AND usage_id = ANY($2)`,
      [hospitalId, usageIds]
    );
    if (billedCheck.rows.length > 0) {
      const err = new Error("Duplicate charge prevented: One or more consumed items have already been billed");
      err.statusCode = 409;
      throw err;
    }

    for (const u of usageRes.rows) {
      if (u.consumption_status !== "Consumed") {
        const err = new Error(
          `Item "${u.item_name}" has status "${u.consumption_status}". Only actually consumed items can be billed.`
        );
        err.statusCode = 409;
        throw err;
      }
      const rawRate = u.selling_price ?? u.mapped_service_price ?? null;
      if (rawRate === null || rawRate === undefined || Number(rawRate) <= 0) {
        const err = new Error(
          `Item "${u.item_name}" (Batch ${u.batch_no || "N/A"}) does not have a configured selling/service price.`
        );
        err.statusCode = 400;
        throw err;
      }
      const qtyInt = Math.max(1, Math.round(Number(u.quantity)));
      const unitRate = Math.round(Number(rawRate) * 100) / 100;
      const label = `${u.item_name}${u.batch_no ? ` [Batch ${u.batch_no}]` : ""}${u.is_implant && u.serial_number ? ` [S/N ${u.serial_number}]` : ""}`;
      pendingLines.push({
        charge_category: "CONSUMABLE_IMPLANT",
        service_id: u.mapped_service_id || null,
        service_name: label,
        service_type: "OT Consumable",
        usage_id: u.usage_id,
        quantity: qtyInt,
        unit_price: unitRate,
        tax_percent: 0,
        total_price: Math.round(unitRate * qtyInt * 100) / 100,
      });
    }
  }

  if (pendingLines.length === 0) {
    const err = new Error("No billable surgery charges, services, or consumed items selected");
    err.statusCode = 400;
    throw err;
  }

  // Locate an existing open unpaid invoice for this patient/admission if reusing
  let targetInvoice = null;
  let reusedExisting = false;

  if (shouldReuse) {
    const openInvRes = await client.query(
      `SELECT * FROM billing_invoice
       WHERE hospital_id = $1 AND patient_id = $2 AND is_paid = FALSE
         AND ($3::int IS NULL OR admission_id = $3)
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [hospitalId, booking.patient_id, booking.admission_id || null]
    );
    if (openInvRes.rows.length > 0) {
      targetInvoice = openInvRes.rows[0];
      reusedExisting = true;
    }
  }

  if (!targetInvoice) {
    const invoiceNumber = await generateNextInvoiceNumber(client, hospitalId);
    const addedTotal = pendingLines.reduce((sum, l) => sum + Number(l.total_price), 0);
    const { discountData, finalAmount } = await resolveDiscountAmount(client, hospitalId, discount_id, addedTotal);

    const invRes = await client.query(
      `INSERT INTO billing_invoice (
         patient_id, hospital_id, visits_id, admission_id, umr_number, invoice_number,
         invoice_date, total_amount, discount_id, final_amount, is_paid, created_by, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP,$7,$8,$9,FALSE,$10,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
       RETURNING *`,
      [
        booking.patient_id,
        hospitalId,
        booking.visit_id || null,
        booking.admission_id || null,
        booking.umr_no || null,
        invoiceNumber,
        addedTotal,
        discountData?.discount_id || null,
        finalAmount,
        userId,
      ]
    );
    targetInvoice = invRes.rows[0];
  }

  // Insert real line items into `billing_invoice_items` & traceability links into `ot_surgery_billing_links`
  const insertedItems = [];
  const createdLinks = [];

  for (const line of pendingLines) {
    const itemRes = await client.query(
      `INSERT INTO billing_invoice_items (
         invoice_id, service_id, service_name, quantity, unit_price, total_price, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
       RETURNING *`,
      [targetInvoice.id, line.service_id, line.service_name, line.quantity, line.unit_price, line.total_price]
    );
    const insertedItem = itemRes.rows[0];
    insertedItems.push({ ...insertedItem, service_type: line.service_type });

    const linkRes = await client.query(
      `INSERT INTO ot_surgery_billing_links (
         hospital_id, schedule_id, order_id, patient_id, surgery_id, service_id,
         invoice_id, invoice_item_id, charge_category, usage_id,
         quantity, unit_price, tax_percent, line_total, billing_trigger_stage, created_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING *`,
      [
        hospitalId,
        scheduleId,
        booking.order_id || null,
        booking.patient_id,
        booking.surgery_id || null,
        line.service_id,
        targetInvoice.id,
        insertedItem.id,
        line.charge_category,
        line.usage_id || null,
        line.quantity,
        line.unit_price,
        line.tax_percent || 0,
        line.total_price,
        elig.is_completed ? "POST_COMPLETION" : "PRE_SURGERY",
        userId,
      ]
    );
    createdLinks.push(linkRes.rows[0]);
  }

  if (reusedExisting) {
    const sumRes = await client.query(
      `SELECT COALESCE(SUM(total_price), 0)::numeric AS sum_total FROM billing_invoice_items WHERE invoice_id = $1`,
      [targetInvoice.id]
    );
    const updatedGross = parseFloat(sumRes.rows[0].sum_total || 0);
    const effDiscId = discount_id || targetInvoice.discount_id || null;
    const { finalAmount } = await resolveDiscountAmount(client, hospitalId, effDiscId, updatedGross);

    const updInv = await client.query(
      `UPDATE billing_invoice
       SET total_amount = $1, final_amount = $2, discount_id = $3, updated_by = $4, updated_at = CURRENT_TIMESTAMP
       WHERE id = $5
       RETURNING *`,
      [updatedGross, finalAmount, effDiscId, userId, targetInvoice.id]
    );
    targetInvoice = updInv.rows[0];
  } else {
    // Post standard Accounting Sales Voucher inside same transaction (consistent with NewBill)
    await postPatientInvoiceVoucher(client, {
      hospitalId,
      invoiceId: targetInvoice.id,
      invoiceNumber: targetInvoice.invoice_number,
      invoiceDate: targetInvoice.invoice_date,
      patientId: booking.patient_id,
      totalAmount: targetInvoice.total_amount,
      finalAmount: targetInvoice.final_amount,
      items: insertedItems,
      createdBy: userId,
    });
  }

  return {
    invoice: targetInvoice,
    reused_existing_invoice: reusedExisting,
    inserted_items: insertedItems,
    billing_links: createdLinks,
  };
}

/**
 * Inventory Stock Reconciliation & Surgery Traceability report.
 */
export async function getSurgeryInventoryReconciliation(db, hospitalId, scheduleId = null) {
  const [usageRes, stockSummaryRes] = await Promise.all([
    db.query(
      `SELECT
         u.usage_id, u.schedule_id, u.patient_id, u.record_type, u.source_type,
         u.item_id, u.item_name, u.quantity, u.batch_no, u.expiry_date,
         u.is_implant, u.implant_details, u.serial_number, u.consumption_status,
         u.movement_id, u.consumed_at, u.returned_at,
         p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
         sm.surgery_name, ss.schedule_status,
         st.store_name, s.quantity AS current_batch_stock_qty, s.selling_price,
         mov.action AS movement_action, mov.movement_type, mov.created_at AS movement_logged_at,
         bl.invoice_id, bi.invoice_number, bi.is_paid AS invoice_is_paid
       FROM ot_intraop_equipment_consumables u
       JOIN patients p ON p.patient_id = u.patient_id
       JOIN surgery_schedule ss ON ss.schedule_id = u.schedule_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN store_master st ON st.store_id = u.store_id
       LEFT JOIN stock s ON s.id = u.stock_id
       LEFT JOIN non_asset_movement_history mov ON mov.movement_id = u.movement_id
       LEFT JOIN ot_surgery_billing_links bl ON bl.usage_id = u.usage_id
       LEFT JOIN billing_invoice bi ON bi.id = bl.invoice_id
       WHERE u.hospital_id = $1
         AND u.record_type IN ('CONSUMABLE', 'IMPLANT')
         AND ($2::int IS NULL OR u.schedule_id = $2)
       ORDER BY u.selected_at DESC`,
      [hospitalId, scheduleId ? parseInt(scheduleId, 10) : null]
    ),
    db.query(
      `SELECT
         s.id AS stock_id, s.item_id, im.item_name, im.item_code,
         st.store_name, s.batch_no, s.expiry_date, s.quantity AS current_stock_qty, s.selling_price,
         COALESCE(SUM(CASE WHEN u.consumption_status = 'Consumed' THEN u.quantity ELSE 0 END), 0)::numeric AS ot_consumed_qty,
         COALESCE(SUM(CASE WHEN u.consumption_status = 'Returned' THEN u.quantity ELSE 0 END), 0)::numeric AS ot_returned_qty,
         COALESCE(SUM(CASE WHEN u.consumption_status = 'Selected' THEN u.quantity ELSE 0 END), 0)::numeric AS ot_pending_draft_qty
       FROM stock s
       JOIN item_master im ON im.item_id = s.item_id
       LEFT JOIN store_master st ON st.store_id = s.store_id
       LEFT JOIN ot_intraop_equipment_consumables u ON u.stock_id = s.id AND u.hospital_id = s.hospital_id
       WHERE s.hospital_id = $1
       GROUP BY s.id, im.item_id, st.store_id
       ORDER BY im.item_name ASC, s.expiry_date ASC NULLS LAST`,
      [hospitalId]
    ),
  ]);

  return {
    traceable_usages: usageRes.rows,
    stock_reconciliation: stockSummaryRes.rows,
  };
}
