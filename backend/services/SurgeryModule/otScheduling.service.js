import { checkEquipmentAvailabilityForSchedule } from "./otEquipment.service.js";

/**
 * Statuses that actively hold/block an OT room and surgical team.
 * Cancelled, Postponed, and Completed bookings do NOT block rooms or staff.
 */
export const BLOCKING_SCHEDULE_STATUSES = [
  "Scheduled",
  "Confirmed",
  "Rescheduled",
  "Emergency Booking",
  "In Progress",
];

export const ALL_BOOKING_STATUSES = [
  "Scheduled",
  "Confirmed",
  "Rescheduled",
  "Postponed",
  "Cancelled",
  "Emergency Booking",
  "In Progress",
  "Completed",
];

/**
 * Controlled state transition matrix for OT bookings.
 */
export const BOOKING_TRANSITIONS = {
  Scheduled: ["Confirmed", "Rescheduled", "Postponed", "Cancelled", "Emergency Booking", "In Progress"],
  "Emergency Booking": ["Confirmed", "Rescheduled", "Postponed", "Cancelled", "In Progress"],
  Confirmed: ["Rescheduled", "Postponed", "Cancelled", "In Progress"],
  Rescheduled: ["Confirmed", "Rescheduled", "Postponed", "Cancelled", "Emergency Booking", "In Progress"],
  Postponed: ["Scheduled", "Confirmed", "Rescheduled", "Cancelled", "Emergency Booking"],
  "In Progress": ["Completed", "Cancelled"],
  Completed: [],
  Cancelled: [],
};

const pad2 = (n) => String(n).padStart(2, "0");

const toLocalHHMMSS = (dt) => {
  const d = new Date(dt);
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`;
};

const toLocalDateStr = (dt) => {
  const d = new Date(dt);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
};

/**
 * Check OT room availability, existing bookings, configured timings,
 * operational status, surgeon/anaesthetist/supporting staff schedules,
 * and required equipment readiness.
 */
export async function checkOtSchedulingConflicts(
  db,
  {
    hospitalId,
    roomId,
    startTime,
    endTime,
    primarySurgeonId = null,
    anesthetistId = null,
    supportingStaffIds = [],
    surgeryId = null,
    excludeScheduleId = null,
    isEmergency = false,
  }
) {
  const conflicts = [];
  const warnings = [];

  if (!startTime || !endTime) {
    conflicts.push({ type: "INVALID_TIME", message: "Start time and expected end time are required." });
    return { has_blocking_conflicts: true, conflicts, warnings, room_info: null, equipment_check: null };
  }

  const startDt = new Date(startTime);
  const endDt = new Date(endTime);
  if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime()) || endDt <= startDt) {
    conflicts.push({ type: "INVALID_TIME", message: "End time must be strictly after start time." });
    return { has_blocking_conflicts: true, conflicts, warnings, room_info: null, equipment_check: null };
  }

  let roomInfo = null;
  const parsedRoomId = roomId ? parseInt(roomId, 10) : null;
  if (!parsedRoomId) {
    conflicts.push({ type: "ROOM_REQUIRED", message: "An Operation Theater room must be selected." });
    return { has_blocking_conflicts: true, conflicts, warnings, room_info: null, equipment_check: null };
  }

  // 1. Verify active Operation Theater room & configured timings / operational status
  const roomRes = await db.query(
    `SELECT r.room_id, r.room_name, r.room_code, r.room_type, r.status,
            b.hospital_id, b.building_name, f.floor_name,
            COALESCE(otc.ot_type, 'General') AS ot_type,
            otc.operating_start_time, otc.operating_end_time,
            COALESCE(otc.is_24x7, FALSE) AS is_24x7,
            COALESCE(otc.turnaround_minutes, 30) AS turnaround_minutes,
            COALESCE(otc.operational_status, 'Available') AS operational_status
     FROM rooms r
     JOIN floors f ON r.floor_code = f.floor_code
     JOIN buildings b ON f.building_id = b.building_id
     LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
     WHERE r.room_id = $1 AND b.hospital_id = $2`,
    [parsedRoomId, hospitalId]
  );

  if (roomRes.rows.length === 0) {
    conflicts.push({ type: "ROOM_NOT_FOUND", message: "Selected room does not belong to this hospital." });
    return { has_blocking_conflicts: true, conflicts, warnings, room_info: null, equipment_check: null };
  }

  roomInfo = roomRes.rows[0];
  if (roomInfo.room_type !== "Operation Theater") {
    conflicts.push({ type: "NOT_AN_OT", message: `Room "${roomInfo.room_name}" is not classified as an Operation Theater.` });
  }
  if (String(roomInfo.status || "Active").toLowerCase() !== "active") {
    conflicts.push({ type: "ROOM_INACTIVE", message: `OT Room "${roomInfo.room_name}" is marked Inactive in Room Master.` });
  }
  if (["Maintenance", "Blocked"].includes(roomInfo.operational_status)) {
    conflicts.push({
      type: "ROOM_OPERATIONAL_BLOCKED",
      message: `OT Room "${roomInfo.room_name}" is currently under "${roomInfo.operational_status}".`,
    });
  } else if (roomInfo.operational_status === "Cleaning") {
    warnings.push({
      type: "ROOM_CLEANING",
      message: `OT Room "${roomInfo.room_name}" currently has operational status Cleaning.`,
    });
  }

  // Check Room Configured Timings
  if (!roomInfo.is_24x7 && roomInfo.operating_start_time && roomInfo.operating_end_time) {
    const startHHMMSS = toLocalHHMMSS(startDt);
    const endHHMMSS = toLocalHHMMSS(endDt);
    const sameDay = toLocalDateStr(startDt) === toLocalDateStr(endDt);
    const openStr = String(roomInfo.operating_start_time);
    const closeStr = String(roomInfo.operating_end_time);

    if (!sameDay || startHHMMSS < openStr || endHHMMSS > closeStr) {
      const msg = `Requested slot (${startHHMMSS.slice(0, 5)}-${endHHMMSS.slice(0, 5)}) is outside configured OT timings (${openStr.slice(0, 5)}-${closeStr.slice(0, 5)}).`;
      if (isEmergency) {
        warnings.push({ type: "OUTSIDE_TIMINGS_EMERGENCY_OVERRIDE", message: `${msg} Emergency booking bypass applied.` });
      } else {
        conflicts.push({ type: "OUTSIDE_OPERATING_HOURS", message: msg });
      }
    }
  }

  // 2. Check existing overlapping OT bookings (Cancelled / Postponed / Completed do NOT block)
  const bufferMins = Number(roomInfo.turnaround_minutes || 0);
  const overlapRes = await db.query(
    `SELECT ss.schedule_id, ss.order_id, ss.scheduled_start_time, ss.scheduled_end_time, ss.schedule_status,
            sm.surgery_name, CONCAT(p.first_name, ' ', p.last_name) AS patient_name
     FROM surgery_schedule ss
     LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
     LEFT JOIN patients p ON p.patient_id = ss.patient_id
     WHERE ss.hospital_id = $1
       AND ss.room_id = $2
       AND ss.schedule_status = ANY($3)
       AND ($4::int IS NULL OR ss.schedule_id != $4)
       AND (ss.scheduled_start_time - ($5::int * INTERVAL '1 minute')) < $7::timestamp
       AND (ss.scheduled_end_time + ($5::int * INTERVAL '1 minute')) > $6::timestamp
     ORDER BY ss.scheduled_start_time ASC`,
    [hospitalId, parsedRoomId, BLOCKING_SCHEDULE_STATUSES, excludeScheduleId || null, bufferMins, startTime, endTime]
  );

  for (const ov of overlapRes.rows) {
    const directOverlap = new Date(ov.scheduled_start_time) < endDt && new Date(ov.scheduled_end_time) > startDt;
    conflicts.push({
      type: directOverlap ? "OT_ROOM_OVERLAP" : "TURNAROUND_BUFFER_CONFLICT",
      schedule_id: ov.schedule_id,
      message: directOverlap
        ? `OT Room already booked for "${ov.surgery_name || `Schedule #${ov.schedule_id}`}" (${new Date(ov.scheduled_start_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} - ${new Date(ov.scheduled_end_time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}).`
        : `Violates ${bufferMins}-minute turnaround buffer around "${ov.surgery_name || `Schedule #${ov.schedule_id}`}".`,
    });
  }

  // 3. Check Surgeon, Anaesthetist & Supporting Staff schedule overlaps
  const staffToCheck = Array.from(
    new Set(
      [primarySurgeonId, anesthetistId, ...(Array.isArray(supportingStaffIds) ? supportingStaffIds : [])]
        .map((id) => parseInt(id, 10))
        .filter((id) => Number.isInteger(id) && id > 0)
    )
  );

  if (staffToCheck.length > 0) {
    const staffConflictRes = await db.query(
      `SELECT DISTINCT
         e.employee_id,
         CONCAT(e.first_name, ' ', e.last_name) AS employee_name,
         st.team_role,
         ss.schedule_id,
         ss.scheduled_start_time,
         ss.scheduled_end_time,
         r.room_name,
         sm.surgery_name
       FROM surgery_schedule ss
       JOIN surgery_team st ON st.schedule_id = ss.schedule_id
       JOIN employees e ON e.employee_id = st.employee_id
       LEFT JOIN rooms r ON r.room_id = ss.room_id
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       WHERE ss.hospital_id = $1
         AND ss.schedule_status = ANY($2)
         AND ($3::int IS NULL OR ss.schedule_id != $3)
         AND st.employee_id = ANY($4)
         AND ss.scheduled_start_time < $6::timestamp
         AND ss.scheduled_end_time > $5::timestamp`,
      [hospitalId, BLOCKING_SCHEDULE_STATUSES, excludeScheduleId || null, staffToCheck, startTime, endTime]
    );

    for (const sc of staffConflictRes.rows) {
      const roleLabel =
        Number(sc.employee_id) === Number(primarySurgeonId)
          ? "Surgeon"
          : Number(sc.employee_id) === Number(anesthetistId)
          ? "Anaesthetist"
          : sc.team_role || "Supporting Staff";
      conflicts.push({
        type: "STAFF_SCHEDULE_CONFLICT",
        employee_id: sc.employee_id,
        schedule_id: sc.schedule_id,
        message: `${roleLabel} Dr./Staff ${sc.employee_name} is already assigned to "${sc.surgery_name || `Schedule #${sc.schedule_id}`}" in ${sc.room_name || "another OT"} during this time.`,
      });
    }

    // Read-only OPD appointment advisory for Surgeon/Anaesthetist on same date
    const bookingDateStr = toLocalDateStr(startDt);
    const apptRes = await db.query(
      `SELECT a.appointment_id, a.emp_id, CONCAT(e.first_name, ' ', e.last_name) AS doctor_name,
              COUNT(*) OVER (PARTITION BY a.emp_id)::int AS appt_count
       FROM appointments a
       JOIN employees e ON e.employee_id = a.emp_id
       WHERE a.hospital_id = $1
         AND a.emp_id = ANY($2)
         AND a.appointment_date = $3::date
         AND COALESCE(a.status, '') NOT IN ('Cancelled', 'Completed', 'No Show')
       LIMIT 5`,
      [hospitalId, staffToCheck, bookingDateStr]
    );
    const seenDocs = new Set();
    for (const ap of apptRes.rows) {
      if (seenDocs.has(ap.emp_id)) continue;
      seenDocs.add(ap.emp_id);
      warnings.push({
        type: "OPD_APPOINTMENT_NOTICE",
        message: `${ap.doctor_name} has ${ap.appt_count} active OPD appointment(s) on ${bookingDateStr}.`,
      });
    }
  }

  // 4. Required Equipment Readiness Check (reuses Stage 4 engine)
  let equipmentCheck = null;
  if (surgeryId || parsedRoomId) {
    equipmentCheck = await checkEquipmentAvailabilityForSchedule(db, {
      hospitalId,
      surgeryId: surgeryId ? parseInt(surgeryId, 10) : null,
      otRoomId: parsedRoomId,
      startTime,
      endTime,
    });

    if (equipmentCheck.overall_status === "BLOCKED") {
      const blockedItems = equipmentCheck.requirement_evaluations
        .filter((e) => e.is_mandatory && ["UNAVAILABLE", "UNDER_MAINTENANCE", "ALLOCATED_ELSEWHERE", "TRANSFERRED"].includes(e.status))
        .map((e) => `${e.equipment_label} (${e.status.replace(/_/g, " ")})`);
      if (blockedItems.length > 0) {
        conflicts.push({
          type: "EQUIPMENT_UNAVAILABLE",
          message: `Required equipment not available: ${blockedItems.join(", ")}.`,
        });
      }
    } else if (equipmentCheck.overall_status === "TRANSFER_REQUIRED") {
      warnings.push({
        type: "EQUIPMENT_TRANSFER_REQUIRED",
        message: "Required equipment is available in Store and should be transferred to this OT room before surgery.",
      });
    }
  }

  return {
    has_blocking_conflicts: conflicts.length > 0,
    conflicts,
    warnings,
    room_info: roomInfo,
    equipment_check: equipmentCheck,
  };
}

/**
 * Append immutable audit record to surgery_booking_history.
 */
export async function recordBookingHistory(
  db,
  {
    hospitalId,
    scheduleId,
    orderId = null,
    actionType,
    previousStatus = null,
    newStatus = null,
    previousRoomId = null,
    newRoomId = null,
    previousStartTime = null,
    previousEndTime = null,
    newStartTime = null,
    newEndTime = null,
    reason = null,
    remarks = null,
    performedBy = null,
  }
) {
  await db.query(
    `INSERT INTO surgery_booking_history (
       hospital_id, schedule_id, order_id, action_type,
       previous_status, new_status,
       previous_room_id, new_room_id,
       previous_start_time, previous_end_time,
       new_start_time, new_end_time,
       reason, remarks, performed_by, performed_at
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,CURRENT_TIMESTAMP)`,
    [
      hospitalId,
      scheduleId,
      orderId,
      actionType,
      previousStatus,
      newStatus,
      previousRoomId,
      newRoomId,
      previousStartTime,
      previousEndTime,
      newStartTime,
      newEndTime,
      reason,
      remarks,
      performedBy,
    ]
  );
}

/**
 * Synchronize team assignments in surgery_team for a schedule.
 */
export async function syncScheduleTeamMembers(
  db,
  {
    scheduleId,
    orderId,
    patientId,
    primarySurgeonId = null,
    anesthetistId = null,
    supportingStaffIds = [],
    createdBy = null,
  }
) {
  await db.query(`DELETE FROM surgery_team WHERE schedule_id = $1`, [scheduleId]);

  const rowsToInsert = [];
  const seen = new Set();

  if (primarySurgeonId) {
    const id = parseInt(primarySurgeonId, 10);
    rowsToInsert.push({ employee_id: id, is_primary: true, team_role: "Primary Surgeon" });
    seen.add(id);
  }
  if (anesthetistId) {
    const id = parseInt(anesthetistId, 10);
    if (!seen.has(id)) {
      rowsToInsert.push({ employee_id: id, is_primary: false, team_role: "Anaesthetist" });
      seen.add(id);
    }
  }
  for (const rawId of supportingStaffIds || []) {
    const id = parseInt(rawId, 10);
    if (Number.isInteger(id) && id > 0 && !seen.has(id)) {
      rowsToInsert.push({ employee_id: id, is_primary: false, team_role: "Supporting Staff" });
      seen.add(id);
    }
  }

  for (const member of rowsToInsert) {
    await db.query(
      `INSERT INTO surgery_team (
         schedule_id, order_id, patient_id, employee_id,
         is_primary, team_role, created_by, created_at, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`,
      [scheduleId, orderId, patientId, member.employee_id, member.is_primary, member.team_role, createdBy]
    );
  }
}
