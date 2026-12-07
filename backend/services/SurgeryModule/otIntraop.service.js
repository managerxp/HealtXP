/**
 * Stage 7: Intra-Operative Surgery Management Service
 * Links surgery bookings, Pre-Op readiness gate, WHO 3-Phase Safety Checklist,
 * Anaesthesia documentation, Surgery execution & staff, Asset/Inventory consumption
 * (stock deduction ONLY via explicit consumption workflow -> non_asset_movement_history),
 * authorized sign-off, and immutable historical preservation.
 */

import { fetchHospitalUnifiedAssets } from "./otEquipment.service.js";
import { evaluatePreopReadiness } from "./otPreop.service.js";
import { recordBookingHistory } from "./otScheduling.service.js";

export const CHECKLIST_PHASES = ["SIGN_IN", "TIME_OUT", "SIGN_OUT"];

export const DEFAULT_WHO_CHECKLIST_ITEMS = [
  // Phase 1: SIGN_IN (Before Induction of Anaesthesia)
  {
    phase: "SIGN_IN",
    item_key: "si_identity_site_consent",
    item_label: "Patient confirmed identity, surgical site, procedure & written consent",
    is_mandatory: true,
    sort_order: 1,
  },
  {
    phase: "SIGN_IN",
    item_key: "si_site_marked",
    item_label: "Surgical site marked / marking not applicable verified",
    is_mandatory: true,
    sort_order: 2,
  },
  {
    phase: "SIGN_IN",
    item_key: "si_anaesthesia_safety",
    item_label: "Anaesthesia machine, circuit & medication safety check completed",
    is_mandatory: true,
    sort_order: 3,
  },
  {
    phase: "SIGN_IN",
    item_key: "si_pulse_oximeter",
    item_label: "Pulse oximeter on patient and functioning",
    is_mandatory: true,
    sort_order: 4,
  },
  {
    phase: "SIGN_IN",
    item_key: "si_allergies_airway_blood",
    item_label: "Known allergies, difficult airway/aspiration & blood loss risk assessed",
    is_mandatory: true,
    sort_order: 5,
  },

  // Phase 2: TIME_OUT (Before Skin Incision)
  {
    phase: "TIME_OUT",
    item_key: "to_team_introduction",
    item_label: "All surgical, anaesthesia & nursing team members introduced by name & role",
    is_mandatory: true,
    sort_order: 1,
  },
  {
    phase: "TIME_OUT",
    item_key: "to_patient_site_procedure",
    item_label: "Surgeon, Anaesthetist & Nurse verbally confirm patient, site & procedure",
    is_mandatory: true,
    sort_order: 2,
  },
  {
    phase: "TIME_OUT",
    item_key: "to_critical_events",
    item_label: "Anticipated critical events, operative duration & blood loss reviewed",
    is_mandatory: true,
    sort_order: 3,
  },
  {
    phase: "TIME_OUT",
    item_key: "to_antibiotic_prophylaxis",
    item_label: "Antibiotic prophylaxis administered within last 60 min (or N/A)",
    is_mandatory: true,
    sort_order: 4,
  },
  {
    phase: "TIME_OUT",
    item_key: "to_essential_imaging",
    item_label: "Essential imaging & patient investigations displayed in OT",
    is_mandatory: true,
    sort_order: 5,
  },

  // Phase 3: SIGN_OUT (Before Patient Leaves Operating Room)
  {
    phase: "SIGN_OUT",
    item_key: "so_procedure_recorded",
    item_label: "Nurse verbally confirms exact name of procedure performed and recorded",
    is_mandatory: true,
    sort_order: 1,
  },
  {
    phase: "SIGN_OUT",
    item_key: "so_counts_complete",
    item_label: "Instrument, sponge, and needle counts completed and reconciled",
    is_mandatory: true,
    sort_order: 2,
  },
  {
    phase: "SIGN_OUT",
    item_key: "so_specimen_labeling",
    item_label: "Surgical specimen (if any) correctly labeled with Patient Name & UMR No",
    is_mandatory: true,
    sort_order: 3,
  },
  {
    phase: "SIGN_OUT",
    item_key: "so_equipment_postop",
    item_label: "Equipment issues addressed & key post-op recovery concerns reviewed",
    is_mandatory: true,
    sort_order: 4,
  },
];

export const POST_OP_DESTINATIONS = [
  "PACU / Recovery Room",
  "Surgical ICU (SICU)",
  "Intensive Care Unit (ICU)",
  "High Dependency Unit (HDU)",
  "IPD Ward",
  "Day Care Recovery",
  "Mortuary",
];

/**
 * Seed default WHO Surgical Safety Checklist items (metadata only; no patient data).
 */
export async function ensureHospitalIntraopChecklistConfig(db, hospitalId) {
  const existing = await db.query(
    `SELECT COUNT(*)::int AS cnt FROM ot_intraop_safety_checklist_config WHERE hospital_id = $1`,
    [hospitalId]
  );
  if (existing.rows[0].cnt === 0) {
    for (const item of DEFAULT_WHO_CHECKLIST_ITEMS) {
      await db.query(
        `INSERT INTO ot_intraop_safety_checklist_config (
           hospital_id, phase, item_key, item_label, is_mandatory, sort_order, is_active
         ) VALUES ($1,$2,$3,$4,$5,$6,TRUE)
         ON CONFLICT (hospital_id, phase, item_key) DO NOTHING`,
        [hospitalId, item.phase, item.item_key, item.item_label, item.is_mandatory, item.sort_order]
      );
    }
  }
}

/**
 * Record immutable Intra-Op audit log entry.
 */
export async function recordIntraopAudit(
  db,
  {
    hospitalId,
    scheduleId = null,
    entityType,
    entityId = null,
    action,
    previousValues = null,
    newValues = null,
    reason = null,
    performedBy = null,
  }
) {
  await db.query(
    `INSERT INTO ot_intraop_audit_logs (
       hospital_id, schedule_id, entity_type, entity_id, action,
       previous_values, new_values, reason, performed_by, performed_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_TIMESTAMP)`,
    [
      hospitalId,
      scheduleId,
      entityType,
      entityId,
      action,
      previousValues ? JSON.stringify(previousValues) : null,
      newValues ? JSON.stringify(newValues) : null,
      reason,
      performedBy,
    ]
  );
}

/**
 * Guard: Historical finalized surgery records cannot be overwritten.
 */
export async function assertIntraopMutable(db, hospitalId, scheduleId) {
  const res = await db.query(
    `SELECT intraop_id, is_finalized, finalized_at
     FROM ot_intraop_records
     WHERE hospital_id = $1 AND schedule_id = $2`,
    [hospitalId, scheduleId]
  );
  if (res.rows.length > 0 && res.rows[0].is_finalized) {
    const err = new Error(
      "This intra-operative record has already been finalized and signed off. Historical operation documentation is locked."
    );
    err.statusCode = 409;
    throw err;
  }
  return res.rows[0] || null;
}

/**
 * Ensure an intraop record shell exists linked strictly to the real booking & patient.
 */
export async function ensureIntraopRecord(db, hospitalId, scheduleId, userId = null) {
  const existing = await db.query(
    `SELECT * FROM ot_intraop_records WHERE hospital_id = $1 AND schedule_id = $2`,
    [hospitalId, scheduleId]
  );
  if (existing.rows.length > 0) return existing.rows[0];

  const schedRes = await db.query(
    `SELECT ss.*, so.surgery_id, sm.surgery_name
     FROM surgery_schedule ss
     LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
    [scheduleId, hospitalId]
  );
  if (schedRes.rows.length === 0) return null;
  const ss = schedRes.rows[0];

  const insRes = await db.query(
    `INSERT INTO ot_intraop_records (
       hospital_id, schedule_id, order_id, patient_id, surgery_id, room_id,
       surgeon_id, procedure_performed, created_by, updated_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)
     ON CONFLICT (schedule_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      hospitalId,
      scheduleId,
      ss.order_id,
      ss.patient_id,
      ss.surgery_id || null,
      ss.room_id || null,
      ss.primary_surgeon_id || null,
      ss.surgery_name || null,
      userId,
    ]
  );
  return insRes.rows[0];
}

/**
 * Evaluate WHO Surgical Safety Checklist phase completion & readiness for finalization.
 */
export async function evaluateSafetyChecklist(db, hospitalId, scheduleId) {
  await ensureHospitalIntraopChecklistConfig(db, hospitalId);

  const [cfgRes, respRes] = await Promise.all([
    db.query(
      `SELECT * FROM ot_intraop_safety_checklist_config
       WHERE hospital_id = $1 AND is_active = TRUE
       ORDER BY
         CASE phase WHEN 'SIGN_IN' THEN 1 WHEN 'TIME_OUT' THEN 2 ELSE 3 END,
         sort_order ASC, config_id ASC`,
      [hospitalId]
    ),
    db.query(
      `SELECT r.*, CONCAT(e.first_name, ' ', e.last_name) AS completed_by_name
       FROM ot_intraop_safety_checklist r
       LEFT JOIN employees e ON e.employee_id = r.completed_by
       WHERE r.hospital_id = $1 AND r.schedule_id = $2`,
      [hospitalId, scheduleId]
    ),
  ]);

  const respMap = new Map(respRes.rows.map((r) => [r.config_id, r]));
  const items = cfgRes.rows.map((c) => {
    const resp = respMap.get(c.config_id);
    return {
      config_id: c.config_id,
      phase: c.phase,
      item_key: c.item_key,
      item_label: c.item_label,
      is_mandatory: c.is_mandatory,
      sort_order: c.sort_order,
      status: resp?.status || "Pending",
      completed_by: resp?.completed_by || null,
      completed_by_name: resp?.completed_by_name || null,
      completed_at: resp?.completed_at || null,
      notes: resp?.notes || "",
    };
  });

  const phaseSummary = {};
  for (const ph of CHECKLIST_PHASES) {
    const phItems = items.filter((i) => i.phase === ph);
    const mandatory = phItems.filter((i) => i.is_mandatory);
    const doneMandatory = mandatory.filter((i) => ["Completed", "Not Applicable"].includes(i.status));
    phaseSummary[ph] = {
      total: phItems.length,
      mandatory_total: mandatory.length,
      mandatory_completed: doneMandatory.length,
      is_complete: mandatory.length === doneMandatory.length,
    };
  }

  const missingMandatory = items.filter(
    (i) => i.is_mandatory && !["Completed", "Not Applicable"].includes(i.status)
  );

  return {
    items,
    phases: phaseSummary,
    missing_mandatory_items: missingMandatory,
    all_mandatory_complete: missingMandatory.length === 0,
  };
}

/**
 * Atomic stock consumption workflow for OT Consumables/Implants linked to Inventory (`stock`).
 * Only reduces stock here (NEVER when selecting/adding a draft row).
 * Logs ledger entry into existing `non_asset_movement_history`.
 */
export async function consumeInventoryStockItem(
  client,
  { hospitalId, scheduleId, usageId, userId, performerName = null, patientUmr = null, roomName = null }
) {
  const usageRes = await client.query(
    `SELECT * FROM ot_intraop_equipment_consumables
     WHERE usage_id = $1 AND hospital_id = $2 AND schedule_id = $3
     FOR UPDATE`,
    [usageId, hospitalId, scheduleId]
  );
  if (usageRes.rows.length === 0) {
    const err = new Error("Usage record not found for this surgery");
    err.statusCode = 404;
    throw err;
  }

  const usage = usageRes.rows[0];
  if (usage.consumption_status === "Consumed") {
    const err = new Error("Stock consumption has already been recorded for this item");
    err.statusCode = 409;
    throw err;
  }
  if (usage.source_type !== "INVENTORY_STOCK" || !usage.stock_id) {
    const err = new Error("Only items linked to an Inventory Stock batch can execute stock deduction");
    err.statusCode = 400;
    throw err;
  }

  const qtyNum = Number(usage.quantity);
  if (!Number.isInteger(qtyNum) || qtyNum <= 0) {
    const err = new Error("Inventory stock consumption requires a positive whole integer quantity");
    err.statusCode = 400;
    throw err;
  }

  const stockRes = await client.query(
    `SELECT s.*, im.item_name, sm.store_name
     FROM stock s
     JOIN item_master im ON im.item_id = s.item_id
     LEFT JOIN store_master sm ON sm.store_id = s.store_id
     WHERE s.id = $1 AND s.hospital_id = $2
     FOR UPDATE OF s`,
    [usage.stock_id, hospitalId]
  );
  if (stockRes.rows.length === 0) {
    const err = new Error("Linked Inventory stock batch no longer exists");
    err.statusCode = 404;
    throw err;
  }

  const stockRow = stockRes.rows[0];
  if (stockRow.expiry_date && /^\d{4}-\d{2}-\d{2}/.test(String(stockRow.expiry_date))) {
    const todayStr = new Date().toISOString().slice(0, 10);
    if (String(stockRow.expiry_date).slice(0, 10) < todayStr) {
      const err = new Error(
        `Batch ${stockRow.batch_no} expired on ${stockRow.expiry_date}. Expired stock cannot be consumed.`
      );
      err.statusCode = 400;
      throw err;
    }
  }

  const availableQty = parseInt(stockRow.quantity, 10) || 0;
  if (availableQty < qtyNum) {
    const err = new Error(
      `Insufficient stock for ${stockRow.item_name} (Batch ${stockRow.batch_no}). Available: ${availableQty}, Requested: ${qtyNum}`
    );
    err.statusCode = 409;
    throw err;
  }

  const updStock = await client.query(
    `UPDATE stock
     SET quantity = quantity - $1, updated_at = NOW()
     WHERE id = $2
     RETURNING quantity`,
    [qtyNum, stockRow.id]
  );

  const remarkParts = [
    `OT Surgery Schedule #${scheduleId}`,
    patientUmr ? `UMR ${patientUmr}` : null,
    roomName ? `OT ${roomName}` : null,
    usage.is_implant ? `Implant Serial: ${usage.serial_number || "N/A"}` : null,
    usage.remarks || null,
  ].filter(Boolean);

  const movRes = await client.query(
    `INSERT INTO non_asset_movement_history (
       hospital_id, item_id, item_varient_id, from_store_id, to_store_id,
       batch_no, expiry_date, quantity, movement_type, action,
       performed_by_id, performed_by_name, remarks, created_at
     ) VALUES ($1, $2, $3, $4, $4, $5, $6, $7, 'OT_SURGERY_CONSUMPTION', 'CONSUME', $8, $9, $10, NOW())
     RETURNING movement_id`,
    [
      hospitalId,
      stockRow.item_id,
      stockRow.item_varient_id,
      stockRow.store_id,
      stockRow.batch_no,
      stockRow.expiry_date || usage.expiry_date || null,
      qtyNum,
      userId,
      performerName,
      remarkParts.join(" | "),
    ]
  );

  const movementId = movRes.rows[0].movement_id;

  const updUsage = await client.query(
    `UPDATE ot_intraop_equipment_consumables
     SET consumption_status = 'Consumed',
         movement_id = $1,
         consumed_by = $2,
         consumed_at = CURRENT_TIMESTAMP
     WHERE usage_id = $3
     RETURNING *`,
    [movementId, userId, usageId]
  );

  await recordIntraopAudit(client, {
    hospitalId,
    scheduleId,
    entityType: "CONSUMABLE_STOCK_ISSUE",
    entityId: usageId,
    action: "STOCK_CONSUMED",
    previousValues: { stock_qty: availableQty, consumption_status: usage.consumption_status },
    newValues: {
      stock_qty: updStock.rows[0].quantity,
      consumed_qty: qtyNum,
      batch_no: stockRow.batch_no,
      movement_id: movementId,
      consumption_status: "Consumed",
    },
    performedBy: userId,
  });

  return {
    usage: updUsage.rows[0],
    movement_id: movementId,
    remaining_stock_qty: updStock.rows[0].quantity,
  };
}

/**
 * Reverses a previously consumed OT stock batch when unused sterile pack/implant is returned.
 */
export async function returnInventoryStockItem(
  client,
  { hospitalId, scheduleId, usageId, userId, performerName = null, reason = "Unused OT item returned" }
) {
  const usageRes = await client.query(
    `SELECT * FROM ot_intraop_equipment_consumables
     WHERE usage_id = $1 AND hospital_id = $2 AND schedule_id = $3
     FOR UPDATE`,
    [usageId, hospitalId, scheduleId]
  );
  if (usageRes.rows.length === 0) {
    const err = new Error("Usage record not found");
    err.statusCode = 404;
    throw err;
  }

  const usage = usageRes.rows[0];
  if (usage.consumption_status !== "Consumed" || !usage.stock_id) {
    const err = new Error("Only consumed inventory stock items can be returned");
    err.statusCode = 400;
    throw err;
  }

  const qtyNum = Number(usage.quantity);
  const stockRes = await client.query(
    `SELECT * FROM stock WHERE id = $1 AND hospital_id = $2 FOR UPDATE`,
    [usage.stock_id, hospitalId]
  );
  if (stockRes.rows.length === 0) {
    const err = new Error("Linked inventory stock row not found");
    err.statusCode = 404;
    throw err;
  }

  const stockRow = stockRes.rows[0];
  const prevQty = parseInt(stockRow.quantity, 10) || 0;

  const updStock = await client.query(
    `UPDATE stock SET quantity = quantity + $1, updated_at = NOW() WHERE id = $2 RETURNING quantity`,
    [qtyNum, stockRow.id]
  );

  const movRes = await client.query(
    `INSERT INTO non_asset_movement_history (
       hospital_id, item_id, item_varient_id, from_store_id, to_store_id,
       batch_no, expiry_date, quantity, movement_type, action,
       performed_by_id, performed_by_name, remarks, created_at
     ) VALUES ($1, $2, $3, $4, $4, $5, $6, $7, 'OT_SURGERY_RETURN', 'RETURN', $8, $9, $10, NOW())
     RETURNING movement_id`,
    [
      hospitalId,
      stockRow.item_id,
      stockRow.item_varient_id,
      stockRow.store_id,
      stockRow.batch_no,
      stockRow.expiry_date || usage.expiry_date || null,
      qtyNum,
      userId,
      performerName,
      `OT Return (Schedule #${scheduleId}): ${reason}`,
    ]
  );

  const updUsage = await client.query(
    `UPDATE ot_intraop_equipment_consumables
     SET consumption_status = 'Returned',
         returned_by = $1,
         returned_at = CURRENT_TIMESTAMP,
         remarks = CONCAT(COALESCE(remarks, ''), CASE WHEN COALESCE(remarks, '') = '' THEN '' ELSE ' | ' END, 'Returned: ', $2::text)
     WHERE usage_id = $3
     RETURNING *`,
    [userId, reason, usageId]
  );

  await recordIntraopAudit(client, {
    hospitalId,
    scheduleId,
    entityType: "CONSUMABLE_STOCK_RETURN",
    entityId: usageId,
    action: "STOCK_RETURNED",
    previousValues: { stock_qty: prevQty, consumption_status: "Consumed" },
    newValues: {
      stock_qty: updStock.rows[0].quantity,
      returned_qty: qtyNum,
      movement_id: movRes.rows[0].movement_id,
      consumption_status: "Returned",
    },
    reason,
    performedBy: userId,
  });

  return {
    usage: updUsage.rows[0],
    movement_id: movRes.rows[0].movement_id,
    restored_stock_qty: updStock.rows[0].quantity,
  };
}

export function isClinicallyAuthorizedUser(user, booking = null, intraopRecord = null) {
  if (user?.is_admin) return true;
  const role = String(user?.role || "").toLowerCase();
  if (["admin", "doctor", "surgeon", "anesthetist", "anaesthetist"].some((kw) => role.includes(kw))) {
    return true;
  }
  const rawUid = user?.employee_id ?? user?.id;
  const uid = parseInt(rawUid, 10);
  if (!Number.isInteger(uid) || uid <= 0) return false;
  return [
    booking?.primary_surgeon_id,
    booking?.anesthetist_id,
    intraopRecord?.surgeon_id,
    intraopRecord?.assistant_surgeon_id,
  ]
    .filter(Boolean)
    .map(Number)
    .includes(uid);
}

/**
 * Authorize & finalize Intra-Operative record:
 * Verifies checklist completion, timestamps, sign-offs, no unconsumed inventory stock drafts,
 * locks `ot_intraop_records.is_finalized = TRUE`, syncs `surgery_execution` & `surgery_schedule` -> Completed.
 */
export async function finalizeIntraopOperation(
  client,
  { hospitalId, scheduleId, userId, payload = {} }
) {
  await assertIntraopMutable(client, hospitalId, scheduleId);

  const schedRes = await client.query(
    `SELECT ss.*, so.surgery_id, so.order_id, sm.surgery_name
     FROM surgery_schedule ss
     LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2
     FOR UPDATE OF ss`,
    [scheduleId, hospitalId]
  );
  if (schedRes.rows.length === 0) {
    const err = new Error("Surgery booking not found");
    err.statusCode = 404;
    throw err;
  }
  const ss = schedRes.rows[0];
  if (["Cancelled", "Postponed"].includes(ss.schedule_status)) {
    const err = new Error(`Cannot finalize a ${ss.schedule_status} surgery booking`);
    err.statusCode = 409;
    throw err;
  }

  const record = await ensureIntraopRecord(client, hospitalId, scheduleId, userId);

  const anesRes = await client.query(
    `SELECT * FROM ot_intraop_anaesthesia WHERE hospital_id = $1 AND schedule_id = $2`,
    [hospitalId, scheduleId]
  );
  const anaesthesia = anesRes.rows[0] || null;

  const checklistEval = await evaluateSafetyChecklist(client, hospitalId, scheduleId);
  if (!checklistEval.all_mandatory_complete) {
    const err = new Error(
      `Surgical Safety Checklist incomplete: ${checklistEval.missing_mandatory_items.length} mandatory item(s) still pending (${checklistEval.missing_mandatory_items.map((i) => `${i.phase}: ${i.item_label}`).slice(0, 3).join("; ")})`
    );
    err.statusCode = 409;
    err.missing_checklist_items = checklistEval.missing_mandatory_items;
    throw err;
  }

  const unconsumedRes = await client.query(
    `SELECT usage_id, item_name, batch_no
     FROM ot_intraop_equipment_consumables
     WHERE hospital_id = $1 AND schedule_id = $2
       AND source_type = 'INVENTORY_STOCK'
       AND consumption_status = 'Selected'`,
    [hospitalId, scheduleId]
  );
  if (unconsumedRes.rows.length > 0) {
    const err = new Error(
      `Pending unconsumed stock selection(s): ${unconsumedRes.rows.map((r) => `${r.item_name} (${r.batch_no || "no batch"})`).join(", ")}. Record Stock Consumption or remove unused selections before finalizing.`
    );
    err.statusCode = 409;
    throw err;
  }

  const otEntryTime = record.ot_entry_time;
  const startTime = payload.actual_surgery_start_time || record.actual_surgery_start_time;
  const endTime = payload.actual_surgery_end_time || record.actual_surgery_end_time;
  const procedurePerformed = payload.procedure_performed || record.procedure_performed || ss.surgery_name;
  const postOpDestination = payload.post_op_destination || record.post_op_destination;
  const postOpInstructions = payload.post_op_instructions || record.post_op_instructions;
  const outcome = payload.outcome || record.outcome || "Successful";
  const patientStatus = payload.patient_status || record.patient_status || "Stable";

  const surgeonSigned = Boolean(payload.surgeon_signed_off ?? record.surgeon_signed_off);
  const anaesthesiaSigned = Boolean(payload.anaesthesia_signed_off ?? record.anaesthesia_signed_off);
  const requiresAnaesthesiaSignoff = Boolean(
    anaesthesia?.anaesthesia_type || anaesthesia?.anaesthetist_id || ss.anesthetist_id
  );

  if (!otEntryTime) {
    const err = new Error("OT Patient Entry must be documented before finalizing surgery");
    err.statusCode = 400;
    throw err;
  }
  if (!startTime || !endTime) {
    const err = new Error("Actual surgery start time and completion time are required before finalizing");
    err.statusCode = 400;
    throw err;
  }
  if (new Date(endTime) < new Date(startTime)) {
    const err = new Error("Surgery completion time cannot be earlier than actual surgery start time");
    err.statusCode = 400;
    throw err;
  }
  if (!procedurePerformed || !String(procedurePerformed).trim()) {
    const err = new Error("Procedure performed must be documented before finalizing");
    err.statusCode = 400;
    throw err;
  }
  if (!postOpDestination || !String(postOpDestination).trim()) {
    const err = new Error("Destination after surgery is required before finalizing");
    err.statusCode = 400;
    throw err;
  }
  if (!surgeonSigned) {
    const err = new Error("Authorized Surgeon Sign-Off is required to finalize the surgery record");
    err.statusCode = 400;
    throw err;
  }
  if (requiresAnaesthesiaSignoff && !anaesthesiaSigned) {
    const err = new Error("Anaesthesia Sign-Off is required because anaesthesia is recorded/assigned for this case");
    err.statusCode = 400;
    throw err;
  }

  const finalRes = await client.query(
    `UPDATE ot_intraop_records
     SET actual_surgery_start_time = $1,
         actual_surgery_end_time = $2,
         procedure_performed = $3,
         outcome = $4,
         patient_status = $5,
         post_op_instructions = COALESCE($6, post_op_instructions),
         post_op_destination = $7,
         surgeon_signed_off = TRUE,
         surgeon_signoff_by = COALESCE(surgeon_signoff_by, $8),
         surgeon_signoff_at = COALESCE(surgeon_signoff_at, CURRENT_TIMESTAMP),
         anaesthesia_signed_off = $9,
         anaesthesia_signoff_by = CASE WHEN $9 THEN COALESCE(anaesthesia_signoff_by, $8) ELSE anaesthesia_signoff_by END,
         anaesthesia_signoff_at = CASE WHEN $9 THEN COALESCE(anaesthesia_signoff_at, CURRENT_TIMESTAMP) ELSE anaesthesia_signoff_at END,
         is_finalized = TRUE,
         finalized_by = $8,
         finalized_at = CURRENT_TIMESTAMP,
         updated_by = $8,
         updated_at = CURRENT_TIMESTAMP
     WHERE hospital_id = $10 AND schedule_id = $11
     RETURNING *`,
    [
      startTime,
      endTime,
      String(procedurePerformed).trim(),
      outcome,
      patientStatus,
      postOpInstructions || null,
      String(postOpDestination).trim(),
      userId,
      anaesthesiaSigned,
      hospitalId,
      scheduleId,
    ]
  );

  const finalized = finalRes.rows[0];

  // Sync existing surgery_execution table without replacing other clinical tables (keeps Analytics working)
  if (ss.surgery_id && ss.order_id) {
    const execCheck = await client.query(
      `SELECT execution_id FROM surgery_execution WHERE schedule_id = $1 LIMIT 1`,
      [scheduleId]
    );
    if (execCheck.rows.length > 0) {
      await client.query(
        `UPDATE surgery_execution
         SET intra_op_observations = $1,
             outcome = $2,
             complications = $3,
             post_op_plan = $4,
             patient_status = $5,
             procedure_notes = $6,
             surgon_notes = $7,
             updated_by = $8,
             updated_at = CURRENT_TIMESTAMP
         WHERE execution_id = $9`,
        [
          finalized.operative_findings || null,
          finalized.outcome || "Successful",
          finalized.complications || null,
          finalized.post_op_instructions || null,
          finalized.patient_status || "Stable",
          finalized.procedure_performed || null,
          finalized.surgical_notes || null,
          userId,
          execCheck.rows[0].execution_id,
        ]
      );
    } else {
      await client.query(
        `INSERT INTO surgery_execution (
           hospital_id, schedule_id, order_id, patient_id, surgery_id,
           intra_op_observations, outcome, complications, post_op_plan,
           patient_status, procedure_notes, surgon_notes, created_by, updated_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$13)`,
        [
          hospitalId,
          scheduleId,
          ss.order_id,
          ss.patient_id,
          ss.surgery_id,
          finalized.operative_findings || null,
          finalized.outcome || "Successful",
          finalized.complications || null,
          finalized.post_op_instructions || null,
          finalized.patient_status || "Stable",
          finalized.procedure_performed || null,
          finalized.surgical_notes || null,
          userId,
        ]
      );
    }
  }

  // Update schedule -> Completed with actual timestamps & history
  await client.query(
    `UPDATE surgery_schedule
     SET schedule_status = 'Completed',
         actual_start_time = $1,
         actual_end_time = $2,
         updated_by = $3,
         updated_at = CURRENT_TIMESTAMP
     WHERE schedule_id = $4 AND hospital_id = $5`,
    [startTime, endTime, userId, scheduleId, hospitalId]
  );

  if (ss.order_id) {
    await client.query(
      `UPDATE surgery_orders
       SET status = 'Completed', updated_by = $1, updated_at = CURRENT_TIMESTAMP
       WHERE order_id = $2`,
      [userId, ss.order_id]
    );
  }

  // Transition OT Room operational status to Cleaning after completion if configured
  if (ss.room_id) {
    await client.query(
      `UPDATE ot_room_configurations
       SET operational_status = 'Cleaning', updated_by = $1, updated_at = CURRENT_TIMESTAMP
       WHERE room_id = $2 AND hospital_id = $3 AND operational_status = 'In-Use'`,
      [userId, ss.room_id, hospitalId]
    );
  }

  if (ss.schedule_status !== "Completed") {
    await recordBookingHistory(client, {
      hospitalId,
      scheduleId,
      orderId: ss.order_id,
      actionType: "COMPLETED",
      previousStatus: ss.schedule_status,
      newStatus: "Completed",
      previousRoomId: ss.room_id,
      newRoomId: ss.room_id,
      previousStartTime: ss.scheduled_start_time,
      previousEndTime: ss.scheduled_end_time,
      newStartTime: startTime,
      newEndTime: endTime,
      reason: `Intra-Operative record finalized -> Patient transferred to ${finalized.post_op_destination}`,
      performedBy: userId,
    });
  }

  await recordIntraopAudit(client, {
    hospitalId,
    scheduleId,
    entityType: "INTRAOP_FINALIZATION",
    entityId: finalized.intraop_id,
    action: "SURGERY_FINALIZED",
    previousValues: { schedule_status: ss.schedule_status, is_finalized: false },
    newValues: {
      schedule_status: "Completed",
      is_finalized: true,
      outcome: finalized.outcome,
      patient_status: finalized.patient_status,
      post_op_destination: finalized.post_op_destination,
    },
    performedBy: userId,
  });

  return finalized;
}

/**
 * Assemble complete Intra-Operative Workspace for a surgery booking.
 */
export async function fetchIntraopWorkspaceData(db, hospitalId, scheduleId) {
  const bookingRes = await db.query(
    `SELECT
       ss.*,
       so.surgery_id, so.admission_id, so.visit_id, so.casesheet_id, so.encounter_type, so.priority,
       sm.surgery_name, sm.surgery_code, sm.specialty, sm.risk_level, sm.surgery_type,
       p.umr_no, p.first_name, p.last_name,
       CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
       p.age AS patient_age, p.gender AS patient_gender, p.blood_group, p.allergies AS patient_allergies,
       adm.admission_number, b.bed_number,
       r.room_name, r.room_code, COALESCE(otc.ot_type, 'General') AS ot_type,
       COALESCE(otc.operational_status, 'Available') AS room_operational_status,
       CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
       CONCAT(anes.first_name, ' ', anes.last_name) AS anesthetist_name
     FROM surgery_schedule ss
     LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
     JOIN patients p ON p.patient_id = ss.patient_id
     LEFT JOIN admissions adm ON adm.admission_id = so.admission_id
     LEFT JOIN beds b ON b.bed_id = adm.bed_id
     LEFT JOIN rooms r ON r.room_id = ss.room_id
     LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
     LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
     LEFT JOIN employees anes ON anes.employee_id = ss.anesthetist_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
    [scheduleId, hospitalId]
  );

  if (bookingRes.rows.length === 0) return null;
  const booking = bookingRes.rows[0];

  const [
    intraopRes,
    anesRes,
    checklistData,
    preopReadiness,
    teamRes,
    usageRes,
    auditRes,
    stockRes,
    unifiedAssets,
  ] = await Promise.all([
    db.query(
      `SELECT r.*,
              CONCAT(es.first_name, ' ', es.last_name) AS surgeon_name,
              CONCAT(ea.first_name, ' ', ea.last_name) AS assistant_surgeon_name,
              CONCAT(ei.first_name, ' ', ei.last_name) AS identity_verified_by_name,
              CONCAT(ep.first_name, ' ', ep.last_name) AS procedure_verified_by_name,
              CONCAT(er.first_name, ' ', er.last_name) AS entry_responsible_staff_name,
              CONCAT(ess.first_name, ' ', ess.last_name) AS surgeon_signoff_by_name,
              CONCAT(eas.first_name, ' ', eas.last_name) AS anaesthesia_signoff_by_name,
              CONCAT(ef.first_name, ' ', ef.last_name) AS finalized_by_name
       FROM ot_intraop_records r
       LEFT JOIN employees es ON es.employee_id = r.surgeon_id
       LEFT JOIN employees ea ON ea.employee_id = r.assistant_surgeon_id
       LEFT JOIN employees ei ON ei.employee_id = r.identity_verified_by
       LEFT JOIN employees ep ON ep.employee_id = r.procedure_verified_by
       LEFT JOIN employees er ON er.employee_id = r.entry_responsible_staff_id
       LEFT JOIN employees ess ON ess.employee_id = r.surgeon_signoff_by
       LEFT JOIN employees eas ON eas.employee_id = r.anaesthesia_signoff_by
       LEFT JOIN employees ef ON ef.employee_id = r.finalized_by
       WHERE r.hospital_id = $1 AND r.schedule_id = $2`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT a.*, CONCAT(e.first_name, ' ', e.last_name) AS anaesthetist_name
       FROM ot_intraop_anaesthesia a
       LEFT JOIN employees e ON e.employee_id = a.anaesthetist_id
       WHERE a.hospital_id = $1 AND a.schedule_id = $2`,
      [hospitalId, scheduleId]
    ),
    evaluateSafetyChecklist(db, hospitalId, scheduleId),
    evaluatePreopReadiness(db, hospitalId, scheduleId),
    db.query(
      `SELECT st.*, CONCAT(e.first_name, ' ', e.last_name) AS employee_name, e.role, e.specialization
       FROM surgery_team st
       JOIN employees e ON e.employee_id = st.employee_id
       WHERE st.schedule_id = $1
       ORDER BY st.is_primary DESC, st.team_id ASC`,
      [scheduleId]
    ),
    db.query(
      `SELECT u.*,
              sm.store_name,
              s.quantity AS current_batch_stock_qty,
              CONCAT(esel.first_name, ' ', esel.last_name) AS selected_by_name,
              CONCAT(econ.first_name, ' ', econ.last_name) AS consumed_by_name,
              CONCAT(eret.first_name, ' ', eret.last_name) AS returned_by_name
       FROM ot_intraop_equipment_consumables u
       LEFT JOIN store_master sm ON sm.store_id = u.store_id
       LEFT JOIN stock s ON s.id = u.stock_id
       LEFT JOIN employees esel ON esel.employee_id = u.selected_by
       LEFT JOIN employees econ ON econ.employee_id = u.consumed_by
       LEFT JOIN employees eret ON eret.employee_id = u.returned_by
       WHERE u.hospital_id = $1 AND u.schedule_id = $2
       ORDER BY u.selected_at DESC, u.usage_id DESC`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT l.*, CONCAT(e.first_name, ' ', e.last_name) AS performed_by_name
       FROM ot_intraop_audit_logs l
       LEFT JOIN employees e ON e.employee_id = l.performed_by
       WHERE l.hospital_id = $1 AND l.schedule_id = $2
       ORDER BY l.performed_at DESC, l.audit_id DESC
       LIMIT 60`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT s.id AS stock_id, s.store_id, sm.store_name, s.item_id, im.item_name, im.item_code,
              cat.category_name, s.item_varient_id, iv.varient_name, s.batch_no, s.expiry_date,
              s.quantity, s.selling_price
       FROM stock s
       JOIN item_master im ON im.item_id = s.item_id
       LEFT JOIN item_varient iv ON iv.id = s.item_varient_id
       LEFT JOIN items_category_master cat ON cat.category_id = im.category_id
       LEFT JOIN store_master sm ON sm.store_id = s.store_id
       WHERE s.hospital_id = $1 AND s.quantity > 0
       ORDER BY im.item_name ASC, s.expiry_date ASC NULLS LAST`,
      [hospitalId]
    ),
    fetchHospitalUnifiedAssets(db, hospitalId),
  ]);

  const otAssets = unifiedAssets.filter((a) =>
    !booking.room_id ||
    Number(a.current_room_id) === Number(booking.room_id) ||
    !["Out of Service", "Disposed"].includes(a.operational_status)
  );

  return {
    booking_context: {
      schedule_id: booking.schedule_id,
      order_id: booking.order_id,
      patient_id: booking.patient_id,
      patient_name: booking.patient_name,
      umr_no: booking.umr_no,
      age: booking.patient_age,
      gender: booking.patient_gender,
      blood_group: booking.blood_group,
      allergies: booking.patient_allergies,
      encounter_type: booking.encounter_type,
      admission_number: booking.admission_number,
      bed_number: booking.bed_number,
      surgery_id: booking.surgery_id,
      surgery_name: booking.surgery_name,
      surgery_code: booking.surgery_code,
      specialty: booking.specialty,
      room_id: booking.room_id,
      room_name: booking.room_name,
      room_code: booking.room_code,
      ot_type: booking.ot_type,
      room_operational_status: booking.room_operational_status,
      primary_surgeon_id: booking.primary_surgeon_id,
      primary_surgeon_name: booking.primary_surgeon_name,
      anesthetist_id: booking.anesthetist_id,
      anesthetist_name: booking.anesthetist_name,
      scheduled_start_time: booking.scheduled_start_time,
      scheduled_end_time: booking.scheduled_end_time,
      actual_start_time: booking.actual_start_time,
      actual_end_time: booking.actual_end_time,
      schedule_status: booking.schedule_status,
      is_emergency: booking.is_emergency,
    },
    preop_summary: preopReadiness.summary,
    intraop_record: intraopRes.rows[0] || null,
    anaesthesia: anesRes.rows[0] || null,
    safety_checklist: checklistData,
    surgical_team: teamRes.rows,
    equipment_consumables: usageRes.rows,
    available_inventory_batches: stockRes.rows,
    hospital_assets: otAssets,
    audit_logs: auditRes.rows,
  };
}
