/**
 * Stage 10: OT Dashboard & Comprehensive Reports Service
 * Strictly queries real persisted database records (zero synthetic placeholders).
 * Scoped 100% by hospital_id to guarantee multi-hospital isolation.
 */

import { fetchHospitalUnifiedAssets } from "./otEquipment.service.js";

function buildDateFilter(alias, col, fromDate, toDate, params) {
  const conds = [];
  if (fromDate) {
    params.push(fromDate);
    conds.push(`DATE(${alias}.${col}) >= $${params.length}::date`);
  }
  if (toDate) {
    params.push(toDate);
    conds.push(`DATE(${alias}.${col}) <= $${params.length}::date`);
  }
  return conds.length ? ` AND ${conds.join(" AND ")}` : "";
}

/**
 * 1. Live Operational OT Dashboard Metrics (Real DB records only).
 */
export async function getOtDashboardSummary(db, hospitalId) {
  const [roomsRes, schedRes, recRes] = await Promise.all([
    db.query(
      `SELECT r.room_id, r.room_name, r.room_code, r.status AS room_status,
              COALESCE(otc.ot_type, 'General') AS ot_type,
              COALESCE(otc.operational_status, 'Available') AS operational_status,
              otc.operating_start_time, otc.operating_end_time, COALESCE(otc.is_24x7, FALSE) AS is_24x7,
              b.building_name, f.floor_name
       FROM rooms r
       JOIN floors f ON f.floor_code = r.floor_code
       JOIN buildings b ON b.building_id = f.building_id
       LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
       WHERE b.hospital_id = $1
         AND r.room_type = 'Operation Theater'
         AND LOWER(COALESCE(r.status, 'Active')) = 'active'
       ORDER BY r.room_name ASC`,
      [hospitalId]
    ),
    db.query(
      `SELECT
         COUNT(*) FILTER (WHERE schedule_status IN ('Scheduled', 'Confirmed', 'Rescheduled', 'Emergency Booking'))::int AS scheduled_surgeries,
         COUNT(*) FILTER (WHERE schedule_status = 'In Progress')::int AS in_progress_surgeries,
         COUNT(*) FILTER (WHERE schedule_status = 'Completed')::int AS completed_surgeries,
         COUNT(*) FILTER (WHERE schedule_status = 'Cancelled')::int AS cancelled_surgeries,
         COUNT(*) FILTER (WHERE schedule_status = 'Postponed')::int AS postponed_surgeries,
         COUNT(*)::int AS total_bookings
       FROM surgery_schedule
       WHERE hospital_id = $1`,
      [hospitalId]
    ),
    db.query(
      `SELECT
         COUNT(*) FILTER (WHERE recovery_status IN ('Awaiting Recovery', 'In Recovery', 'Under Observation', 'Ready for Transfer'))::int AS active_recovery_patients,
         COUNT(*) FILTER (WHERE recovery_status = 'Transferred')::int AS transferred_patients
       FROM ot_postop_recovery
       WHERE hospital_id = $1`,
      [hospitalId]
    ),
  ]);

  const rooms = roomsRes.rows;
  const s = schedRes.rows[0] || {};
  const rec = recRes.rows[0] || {};

  return {
    metrics: {
      total_configured_ots: rooms.length,
      available_ots: rooms.filter((r) => r.operational_status === "Available").length,
      in_use_ots: rooms.filter((r) => r.operational_status === "In-Use").length,
      cleaning_ots: rooms.filter((r) => r.operational_status === "Cleaning").length,
      maintenance_or_blocked_ots: rooms.filter((r) => ["Maintenance", "Blocked"].includes(r.operational_status)).length,
      scheduled_surgeries: s.scheduled_surgeries || 0,
      in_progress_surgeries: s.in_progress_surgeries || 0,
      completed_surgeries: s.completed_surgeries || 0,
      cancelled_surgeries: s.cancelled_surgeries || 0,
      postponed_surgeries: s.postponed_surgeries || 0,
      recovery_patients: rec.active_recovery_patients || 0,
      transferred_patients: rec.transferred_patients || 0,
    },
    rooms_snapshot: rooms,
  };
}

/**
 * 2A. OT Utilization Report (OT-wise, Date-wise, Booked vs Actual duration, Occupied periods).
 */
export async function getOtUtilizationReport(db, hospitalId, { from_date, to_date, room_id } = {}) {
  const paramsOt = [hospitalId];
  const dateCondOt = buildDateFilter("ss", "scheduled_start_time", from_date, to_date, paramsOt);
  let roomFilterSql = "";
  if (room_id) {
    paramsOt.push(parseInt(room_id, 10));
    roomFilterSql = ` AND r.room_id = $${paramsOt.length}`;
  }

  const otWiseRes = await db.query(
    `SELECT
       r.room_id, r.room_name, r.room_code,
       COALESCE(otc.ot_type, 'General') AS ot_type,
       COALESCE(otc.operational_status, 'Available') AS operational_status,
       otc.operating_start_time, otc.operating_end_time, COALESCE(otc.is_24x7, FALSE) AS is_24x7,
       COUNT(ss.schedule_id)::int AS total_bookings,
       COUNT(ss.schedule_id) FILTER (WHERE ss.schedule_status = 'Completed')::int AS completed_count,
       COUNT(ss.schedule_id) FILTER (WHERE ss.schedule_status = 'In Progress')::int AS in_progress_count,
       COUNT(ss.schedule_id) FILTER (WHERE ss.schedule_status = 'Cancelled')::int AS cancelled_count,
       COALESCE(SUM(CASE
         WHEN ss.schedule_status <> 'Cancelled' THEN
           COALESCE(ss.expected_duration_minutes, GREATEST(0, ROUND(EXTRACT(EPOCH FROM (ss.scheduled_end_time - ss.scheduled_start_time))/60.0))::int)
         ELSE 0 END), 0)::int AS total_booked_minutes,
       COALESCE(SUM(CASE
         WHEN ss.actual_start_time IS NOT NULL AND ss.actual_end_time IS NOT NULL THEN
           GREATEST(0, ROUND(EXTRACT(EPOCH FROM (ss.actual_end_time - ss.actual_start_time))/60.0))::int
         ELSE 0 END), 0)::int AS total_actual_minutes
     FROM rooms r
     JOIN floors f ON f.floor_code = r.floor_code
     JOIN buildings b ON b.building_id = f.building_id
     LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
     LEFT JOIN surgery_schedule ss ON ss.room_id = r.room_id AND ss.hospital_id = $1 ${dateCondOt}
     WHERE b.hospital_id = $1
       AND r.room_type = 'Operation Theater'
       AND LOWER(COALESCE(r.status, 'Active')) = 'active'
       ${roomFilterSql}
     GROUP BY r.room_id, otc.ot_config_id
     ORDER BY r.room_name ASC`,
    paramsOt
  );

  const paramsDate = [hospitalId];
  const dateCondDate = buildDateFilter("ss", "scheduled_start_time", from_date, to_date, paramsDate);
  let roomFilterDateSql = "";
  if (room_id) {
    paramsDate.push(parseInt(room_id, 10));
    roomFilterDateSql = ` AND ss.room_id = $${paramsDate.length}`;
  }

  const [dateWiseRes, occupiedRes] = await Promise.all([
    db.query(
      `SELECT
         DATE(ss.scheduled_start_time) AS utilization_date,
         COUNT(*)::int AS total_bookings,
         COUNT(*) FILTER (WHERE ss.schedule_status = 'Completed')::int AS completed_count,
         COUNT(*) FILTER (WHERE ss.schedule_status = 'Cancelled')::int AS cancelled_count,
         COALESCE(SUM(COALESCE(ss.expected_duration_minutes, GREATEST(0, ROUND(EXTRACT(EPOCH FROM (ss.scheduled_end_time - ss.scheduled_start_time))/60.0))::int)), 0)::int AS booked_minutes,
         COALESCE(SUM(CASE WHEN ss.actual_start_time IS NOT NULL AND ss.actual_end_time IS NOT NULL
           THEN GREATEST(0, ROUND(EXTRACT(EPOCH FROM (ss.actual_end_time - ss.actual_start_time))/60.0))::int ELSE 0 END), 0)::int AS actual_minutes
       FROM surgery_schedule ss
       WHERE ss.hospital_id = $1 ${dateCondDate} ${roomFilterDateSql}
       GROUP BY DATE(ss.scheduled_start_time)
       ORDER BY utilization_date DESC`,
      paramsDate
    ),
    db.query(
      `SELECT
         ss.schedule_id, r.room_name, r.room_code, ss.schedule_status,
         ss.scheduled_start_time, ss.scheduled_end_time, ss.actual_start_time, ss.actual_end_time,
         sm.surgery_name, CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.umr_no
       FROM surgery_schedule ss
       JOIN rooms r ON r.room_id = ss.room_id
       JOIN patients p ON p.patient_id = ss.patient_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       WHERE ss.hospital_id = $1 AND ss.schedule_status NOT IN ('Cancelled', 'Postponed')
         ${dateCondDate} ${roomFilterDateSql}
       ORDER BY ss.scheduled_start_time DESC
       LIMIT 100`,
      paramsDate
    ),
  ]);

  return {
    ot_wise: otWiseRes.rows,
    date_wise: dateWiseRes.rows,
    occupied_periods: occupiedRes.rows,
  };
}

/**
 * 2B. Surgery Analytics Reports (Surgery-wise, Surgeon-wise, Specialty-wise, Date-wise, Completed/Cancelled).
 */
export async function getSurgeryAnalyticsReports(db, hospitalId, { from_date, to_date, surgeon_id, specialty } = {}) {
  const params = [hospitalId];
  let extra = buildDateFilter("ss", "scheduled_start_time", from_date, to_date, params);
  if (surgeon_id) {
    params.push(parseInt(surgeon_id, 10));
    extra += ` AND ss.primary_surgeon_id = $${params.length}`;
  }
  if (specialty) {
    params.push(specialty);
    extra += ` AND COALESCE(sm.specialty, 'General') = $${params.length}`;
  }

  const [bySurgery, bySurgeon, bySpecialty, byDate, ledger] = await Promise.all([
    db.query(
      `SELECT sm.surgery_id, COALESCE(sm.surgery_name, 'Unspecified') AS surgery_name, sm.surgery_code,
              COUNT(*)::int AS total_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Completed')::int AS completed_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Cancelled')::int AS cancelled_cases,
              ROUND(AVG(CASE WHEN ss.actual_start_time IS NOT NULL AND ss.actual_end_time IS NOT NULL
                THEN EXTRACT(EPOCH FROM (ss.actual_end_time - ss.actual_start_time))/60.0 END), 1) AS avg_actual_minutes
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       WHERE ss.hospital_id = $1 ${extra}
       GROUP BY sm.surgery_id
       ORDER BY total_cases DESC`,
      params
    ),
    db.query(
      `SELECT e.employee_id AS surgeon_id,
              COALESCE(NULLIF(TRIM(CONCAT(e.first_name, ' ', e.last_name)), ''), 'Unassigned') AS surgeon_name,
              COUNT(*)::int AS total_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Completed')::int AS completed_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Cancelled')::int AS cancelled_cases,
              ROUND(AVG(CASE WHEN ss.actual_start_time IS NOT NULL AND ss.actual_end_time IS NOT NULL
                THEN EXTRACT(EPOCH FROM (ss.actual_end_time - ss.actual_start_time))/60.0 END), 1) AS avg_actual_minutes
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN employees e ON e.employee_id = ss.primary_surgeon_id
       WHERE ss.hospital_id = $1 ${extra}
       GROUP BY e.employee_id
       ORDER BY total_cases DESC`,
      params
    ),
    db.query(
      `SELECT COALESCE(sm.specialty, 'General') AS specialty,
              COUNT(*)::int AS total_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Completed')::int AS completed_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Cancelled')::int AS cancelled_cases
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       WHERE ss.hospital_id = $1 ${extra}
       GROUP BY COALESCE(sm.specialty, 'General')
       ORDER BY total_cases DESC`,
      params
    ),
    db.query(
      `SELECT DATE(ss.scheduled_start_time) AS surgery_date,
              COUNT(*)::int AS total_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Completed')::int AS completed_cases,
              COUNT(*) FILTER (WHERE ss.schedule_status = 'Cancelled')::int AS cancelled_cases
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       WHERE ss.hospital_id = $1 ${extra}
       GROUP BY DATE(ss.scheduled_start_time)
       ORDER BY surgery_date DESC`,
      params
    ),
    db.query(
      `SELECT ss.schedule_id, ss.scheduled_start_time, ss.actual_start_time, ss.actual_end_time,
              ss.schedule_status, ss.status_reason,
              p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              sm.surgery_name, sm.specialty, r.room_name,
              CONCAT(e.first_name, ' ', e.last_name) AS surgeon_name,
              ir.outcome, ir.patient_status
       FROM surgery_schedule ss
       JOIN patients p ON p.patient_id = ss.patient_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN rooms r ON r.room_id = ss.room_id
       LEFT JOIN employees e ON e.employee_id = ss.primary_surgeon_id
       LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
       WHERE ss.hospital_id = $1 AND ss.schedule_status IN ('Completed', 'Cancelled') ${extra}
       ORDER BY ss.scheduled_start_time DESC
       LIMIT 100`,
      params
    ),
  ]);

  return {
    surgery_wise: bySurgery.rows,
    surgeon_wise: bySurgeon.rows,
    specialty_wise: bySpecialty.rows,
    date_wise: byDate.rows,
    completed_and_cancelled: ledger.rows,
  };
}

/**
 * 2C. Operational Reports (Equipment Utilization & Availability, Consumables, Implant Traceability, Recovery Duration, Transfers).
 */
export async function getOperationalReports(db, hospitalId, { from_date, to_date } = {}) {
  const paramsObs = [hospitalId];
  const dateObs = buildDateFilter("u", "selected_at", from_date, to_date, paramsObs);

  const paramsRec = [hospitalId];
  const dateRec = buildDateFilter("pr", "created_at", from_date, to_date, paramsRec);

  const paramsTx = [hospitalId];
  const dateTx = buildDateFilter("pt", "transfer_time", from_date, to_date, paramsTx);

  const [
    unifiedAssets,
    equipUsageRes,
    consumablesRes,
    implantsRes,
    recoveryDurRes,
    transfersRes,
  ] = await Promise.all([
    fetchHospitalUnifiedAssets(db, hospitalId),
    db.query(
      `SELECT u.source_type, u.item_name, u.item_code, u.serial_number,
              COUNT(*)::int AS usage_count, MAX(u.selected_at) AS last_used_at
       FROM ot_intraop_equipment_consumables u
       WHERE u.hospital_id = $1 AND u.record_type = 'EQUIPMENT' ${dateObs}
       GROUP BY u.source_type, u.item_name, u.item_code, u.serial_number
       ORDER BY usage_count DESC`,
      paramsObs
    ),
    db.query(
      `SELECT u.usage_id, u.schedule_id, u.item_name, u.quantity, u.batch_no, u.expiry_date,
              u.consumption_status, u.movement_id, u.consumed_at, u.returned_at,
              p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              sm.surgery_name, st.store_name
       FROM ot_intraop_equipment_consumables u
       JOIN patients p ON p.patient_id = u.patient_id
       JOIN surgery_schedule ss ON ss.schedule_id = u.schedule_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN store_master st ON st.store_id = u.store_id
       WHERE u.hospital_id = $1 AND u.record_type IN ('CONSUMABLE', 'IMPLANT') ${dateObs}
       ORDER BY u.selected_at DESC`,
      paramsObs
    ),
    db.query(
      `SELECT u.usage_id, u.schedule_id, u.item_name, u.implant_details, u.serial_number,
              u.batch_no, u.expiry_date, u.quantity, u.consumption_status, u.movement_id, u.consumed_at,
              p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              sm.surgery_name, CONCAT(surg.first_name, ' ', surg.last_name) AS surgeon_name
       FROM ot_intraop_equipment_consumables u
       JOIN patients p ON p.patient_id = u.patient_id
       JOIN surgery_schedule ss ON ss.schedule_id = u.schedule_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
       WHERE u.hospital_id = $1 AND (u.is_implant = TRUE OR u.record_type = 'IMPLANT') ${dateObs}
       ORDER BY u.selected_at DESC`,
      paramsObs
    ),
    db.query(
      `SELECT pr.recovery_id, pr.schedule_id, pr.recovery_status, pr.recovery_location_text,
              pr.arrival_time, pr.ready_for_transfer_at,
              MAX(pt.transfer_time) AS transferred_at,
              p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              sm.surgery_name,
              ROUND(EXTRACT(EPOCH FROM (COALESCE(MAX(pt.transfer_time), pr.ready_for_transfer_at, CURRENT_TIMESTAMP) - pr.arrival_time))/60.0, 1) AS recovery_duration_minutes
       FROM ot_postop_recovery pr
       JOIN patients p ON p.patient_id = pr.patient_id
       JOIN surgery_schedule ss ON ss.schedule_id = pr.schedule_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN ot_postop_transfers pt ON pt.recovery_id = pr.recovery_id
       WHERE pr.hospital_id = $1 AND pr.arrival_time IS NOT NULL ${dateRec}
       GROUP BY pr.recovery_id, p.patient_id, sm.surgery_id
       ORDER BY pr.arrival_time DESC`,
      paramsRec
    ),
    db.query(
      `SELECT pt.*, p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
              sm.surgery_name, CONCAT(es.first_name, ' ', es.last_name) AS responsible_staff_name
       FROM ot_postop_transfers pt
       JOIN patients p ON p.patient_id = pt.patient_id
       JOIN surgery_schedule ss ON ss.schedule_id = pt.schedule_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN employees es ON es.employee_id = pt.responsible_staff_id
       WHERE pt.hospital_id = $1 ${dateTx}
       ORDER BY pt.transfer_time DESC`,
      paramsTx
    ),
  ]);

  return {
    equipment_availability: unifiedAssets,
    equipment_utilization: equipUsageRes.rows,
    consumables_used: consumablesRes.rows,
    implant_traceability: implantsRes.rows,
    recovery_duration: recoveryDurRes.rows,
    patient_transfer_history: transfersRes.rows,
  };
}

/**
 * 2D. Existing Billing References Report (Reads real `billing_invoice` & `billing_payments` links only).
 */
export async function getSurgeryBillingReferencesReport(db, hospitalId, { from_date, to_date } = {}) {
  const params = [hospitalId];
  const dateCond = buildDateFilter("bi", "invoice_date", from_date, to_date, params);

  const res = await db.query(
    `SELECT
       bl.link_id, bl.schedule_id, bl.charge_category, bl.quantity, bl.unit_price, bl.tax_percent, bl.line_total,
       bl.billing_trigger_stage,
       bi.id AS invoice_id, bi.invoice_number, bi.invoice_date, bi.total_amount AS invoice_total_amount,
       bi.final_amount AS invoice_final_amount, bi.is_paid,
       p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
       sm.surgery_name, sim.service_name, sim.service_type,
       bp.payment_mode, bp.payment_reference, bp.received_at
     FROM ot_surgery_billing_links bl
     JOIN billing_invoice bi ON bi.id = bl.invoice_id
     JOIN patients p ON p.patient_id = bl.patient_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = bl.surgery_id
     LEFT JOIN service_item_mapping sim ON sim.service_id = bl.service_id
     LEFT JOIN LATERAL (
       SELECT payment_mode, payment_reference, received_at
       FROM billing_payments
       WHERE invoice_id = bi.id
       ORDER BY received_at DESC
       LIMIT 1
     ) bp ON TRUE
     WHERE bl.hospital_id = $1 ${dateCond}
     ORDER BY bi.invoice_date DESC, bl.link_id DESC`,
    params
  );

  return res.rows;
}
