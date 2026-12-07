import pool from "../../config/database.js";
import {
  ALL_BOOKING_STATUSES,
  BOOKING_TRANSITIONS,
  checkOtSchedulingConflicts,
  recordBookingHistory,
  syncScheduleTeamMembers,
} from "../../services/SurgeryModule/otScheduling.service.js";
import { checkEquipmentAvailabilityForSchedule } from "../../services/SurgeryModule/otEquipment.service.js";
import { enforcePreopGateBeforeSurgery } from "../../services/SurgeryModule/otPreop.service.js";

const resolveHospitalId = (req) => {
  const raw = req.user?.hospital_id ?? req.query?.hospital_id ?? req.body?.hospital_id;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

const resolveUserId = (req) => {
  const raw = req.user?.employee_id ?? req.user?.id ?? req.body?.created_by ?? req.body?.updated_by;
  const parsed = parseInt(raw, 10);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
};

// GET /api/ot-bookings/lookups - Existing Patients (with Encounters/Admissions), Employees, Surgeries & OT Rooms
export const getOtBookingLookups = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    const [patientsRes, admissionsRes, visitsRes, casesheetsRes, surgeriesRes, otRoomsRes, employeesRes, pendingOrdersRes] =
      await Promise.all([
        pool.query(
          `SELECT patient_id, umr_no, first_name, last_name, age, gender, blood_group
           FROM patients
           WHERE hospital_id = $1
           ORDER BY first_name ASC, last_name ASC`,
          [hospitalId]
        ),
        pool.query(
          `SELECT a.admission_id, a.patient_id, a.admission_number, a.admission_type, a.status,
                  a.admission_time, a.diagnosis, b.bed_number
           FROM admissions a
           LEFT JOIN beds b ON b.bed_id = a.bed_id
           WHERE a.hospital_id = $1
           ORDER BY a.admission_time DESC NULLS LAST, a.admission_id DESC`,
          [hospitalId]
        ),
        pool.query(
          `SELECT visit_id, patient_id, visit_date, visit_type, diagnosis, cheif_complaint
           FROM opd_visits
           WHERE hospital_id = $1
           ORDER BY visit_date DESC NULLS LAST`,
          [hospitalId]
        ),
        pool.query(
          `SELECT casesheet_id, patient_id, chief_complaint, pre_daignosis, is_ipd, is_opd, is_emergency, status
           FROM casesheets
           WHERE hospital_id = $1
           ORDER BY casesheet_id DESC`,
          [hospitalId]
        ),
        pool.query(
          `SELECT surgery_id, surgery_name, surgery_code, specialty, default_duration_minutes,
                  surgery_price, required_ot_type, surgery_type, risk_level
           FROM surgery_master
           WHERE hospital_id = $1 AND is_active = TRUE
           ORDER BY surgery_name ASC`,
          [hospitalId]
        ),
        pool.query(
          `SELECT r.room_id, r.room_name, r.room_code, b.building_name, f.floor_name,
                  COALESCE(otc.ot_type, 'General') AS ot_type,
                  otc.operating_start_time, otc.operating_end_time,
                  COALESCE(otc.is_24x7, FALSE) AS is_24x7,
                  COALESCE(otc.turnaround_minutes, 30) AS turnaround_minutes,
                  COALESCE(otc.operational_status, 'Available') AS operational_status
           FROM rooms r
           JOIN floors f ON r.floor_code = f.floor_code
           JOIN buildings b ON f.building_id = b.building_id
           LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
           WHERE b.hospital_id = $1
             AND r.room_type = 'Operation Theater'
             AND LOWER(COALESCE(r.status, 'Active')) = 'active'
           ORDER BY r.room_name ASC`,
          [hospitalId]
        ),
        pool.query(
          `SELECT employee_id, first_name, last_name, role, designation, specialization, department, is_active
           FROM employees
           WHERE hospital_id = $1 AND COALESCE(is_active, TRUE) = TRUE
           ORDER BY first_name ASC, last_name ASC`,
          [hospitalId]
        ),
        pool.query(
          `SELECT so.order_id, so.patient_id, so.surgery_id, so.admission_id, so.visit_id, so.casesheet_id,
                  so.priority, so.status, CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.umr_no,
                  sm.surgery_name
           FROM surgery_orders so
           JOIN patients p ON p.patient_id = so.patient_id
           JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
           WHERE so.hospital_id = $1
             AND so.status IN ('Scheduled', 'Fitness Clearance', 'Pre-Surgery Clearance', 'Rescheduled')
           ORDER BY so.created_at DESC`,
          [hospitalId]
        ),
      ]);

    res.status(200).json({
      success: true,
      data: {
        patients: patientsRes.rows,
        admissions: admissionsRes.rows,
        opd_visits: visitsRes.rows,
        casesheets: casesheetsRes.rows,
        surgeries: surgeriesRes.rows,
        ot_rooms: otRoomsRes.rows,
        employees: employeesRes.rows,
        pending_orders: pendingOrdersRes.rows,
        booking_statuses: ALL_BOOKING_STATUSES,
        transitions: BOOKING_TRANSITIONS,
      },
    });
  } catch (error) {
    console.error("Error in getOtBookingLookups:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// POST /api/ot-bookings/check-availability
export const checkOtAvailability = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    const {
      room_id,
      scheduled_start_time,
      scheduled_end_time,
      expected_duration_minutes,
      primary_surgeon_id,
      anesthetist_id,
      supporting_staff_ids,
      surgery_id,
      exclude_schedule_id,
      is_emergency,
    } = req.body;

    let computedEnd = scheduled_end_time;
    if (!computedEnd && scheduled_start_time && expected_duration_minutes) {
      const start = new Date(scheduled_start_time);
      if (!Number.isNaN(start.getTime())) {
        computedEnd = new Date(start.getTime() + parseInt(expected_duration_minutes, 10) * 60000).toISOString();
      }
    }

    const report = await checkOtSchedulingConflicts(pool, {
      hospitalId,
      roomId: room_id,
      startTime: scheduled_start_time,
      endTime: computedEnd,
      primarySurgeonId: primary_surgeon_id,
      anesthetistId: anesthetist_id,
      supportingStaffIds: supporting_staff_ids,
      surgeryId: surgery_id,
      excludeScheduleId: exclude_schedule_id,
      isEmergency: Boolean(is_emergency),
    });

    res.status(200).json({ success: true, data: report });
  } catch (error) {
    console.error("Error in checkOtAvailability:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// POST /api/ot-bookings - Create Surgery Booking with Full Conflict Checks & History
export const createOtBooking = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  if (!hospitalId) {
    return res.status(400).json({ success: false, message: "hospital_id is required" });
  }

  const userId = resolveUserId(req);
  const {
    existing_order_id,
    patient_id,
    admission_id,
    visit_id,
    casesheet_id,
    encounter_type,
    surgery_id,
    primary_surgeon_id,
    anesthetist_id,
    supporting_staff_ids = [],
    room_id,
    scheduled_start_time,
    scheduled_end_time,
    expected_duration_minutes,
    is_emergency = false,
    priority,
    booking_notes,
    pre_op_instructions,
    post_op_instructions,
  } = req.body;

  if (!patient_id || !surgery_id || !primary_surgeon_id || !room_id || !scheduled_start_time) {
    return res.status(400).json({
      success: false,
      message: "patient_id, surgery_id, primary_surgeon_id, room_id, and scheduled_start_time are required",
    });
  }

  if (!admission_id && !visit_id && !casesheet_id && !existing_order_id) {
    return res.status(400).json({
      success: false,
      message: "An existing OPD Visit, IPD Admission, Casesheet, or Surgery Order is required",
    });
  }

  const durationMins = parseInt(expected_duration_minutes, 10) || 60;
  if (durationMins <= 0) {
    return res.status(400).json({ success: false, message: "expected_duration_minutes must be positive" });
  }

  const startDt = new Date(scheduled_start_time);
  const endDt = scheduled_end_time
    ? new Date(scheduled_end_time)
    : new Date(startDt.getTime() + durationMins * 60000);

  if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime()) || endDt <= startDt) {
    return res.status(400).json({ success: false, message: "Invalid surgery start/end schedule window" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    // Serialize bookings on target OT room
    const lockRoom = await client.query(`SELECT room_id FROM rooms WHERE room_id = $1 FOR UPDATE`, [room_id]);
    if (lockRoom.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Selected OT Room not found" });
    }

    // Validate existing patient, surgery, and staff ownership
    const [patChk, surgChk, surgEmpChk] = await Promise.all([
      client.query(`SELECT patient_id FROM patients WHERE patient_id = $1 AND hospital_id = $2`, [patient_id, hospitalId]),
      client.query(`SELECT surgery_id, surgery_name, risk_level FROM surgery_master WHERE surgery_id = $1 AND hospital_id = $2 AND is_active = TRUE`, [surgery_id, hospitalId]),
      client.query(`SELECT employee_id FROM employees WHERE employee_id = $1 AND hospital_id = $2`, [primary_surgeon_id, hospitalId]),
    ]);
    if (patChk.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Selected patient not found in this hospital" });
    }
    if (surgChk.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Selected Surgery Master record not found or inactive" });
    }
    if (surgEmpChk.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Selected surgeon not found in this hospital" });
    }

    // Run comprehensive conflict check inside transaction
    const conflictReport = await checkOtSchedulingConflicts(client, {
      hospitalId,
      roomId: room_id,
      startTime: startDt.toISOString(),
      endTime: endDt.toISOString(),
      primarySurgeonId: primary_surgeon_id,
      anesthetistId: anesthetist_id || null,
      supportingStaffIds: supporting_staff_ids,
      surgeryId: surgery_id,
      isEmergency: Boolean(is_emergency),
    });

    if (conflictReport.has_blocking_conflicts) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: conflictReport.conflicts[0]?.message || "Scheduling conflict detected",
        conflicts: conflictReport.conflicts,
        warnings: conflictReport.warnings,
      });
    }

    // Resolve or create surgery_orders record (reuses surgery_orders cleanly without touching admissions/appointments)
    let orderId = existing_order_id ? parseInt(existing_order_id, 10) : null;
    const resolvedEncounterType =
      encounter_type || (admission_id ? "IPD" : visit_id ? "OPD" : casesheet_id ? "Casesheet" : "IPD");
    const resolvedPriority = is_emergency ? "Emergency" : priority || "Routine";

    if (orderId) {
      const ordUpd = await client.query(
        `UPDATE surgery_orders
         SET status = 'OT-Scheduled',
             admission_id = COALESCE($1, admission_id),
             visit_id = COALESCE($2, visit_id),
             encounter_type = COALESCE($3, encounter_type),
             updated_by = $4,
             updated_at = CURRENT_TIMESTAMP
         WHERE order_id = $5 AND hospital_id = $6
         RETURNING order_id`,
        [admission_id || null, visit_id || null, resolvedEncounterType, userId, orderId, hospitalId]
      );
      if (ordUpd.rows.length === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ success: false, message: "Referenced surgery order not found" });
      }
    } else {
      const ordIns = await client.query(
        `INSERT INTO surgery_orders (
           hospital_id, patient_id, casesheet_id, admission_id, visit_id, encounter_type,
           surgery_id, priority, status, notes, complexity_level, is_admission_required, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'OT-Scheduled',$9,$10,$11,$12)
         RETURNING order_id`,
        [
          hospitalId,
          patient_id,
          casesheet_id || null,
          admission_id || null,
          visit_id || null,
          resolvedEncounterType,
          surgery_id,
          resolvedPriority,
          booking_notes || null,
          surgChk.rows[0].risk_level || "Medium",
          resolvedEncounterType === "IPD",
          userId,
        ]
      );
      orderId = ordIns.rows[0].order_id;
    }

    // Upsert surgery_plan
    const planChk = await client.query(`SELECT plan_id FROM surgery_plan WHERE order_id = $1`, [orderId]);
    let planId;
    if (planChk.rows.length > 0) {
      planId = planChk.rows[0].plan_id;
      await client.query(
        `UPDATE surgery_plan
         SET planned_surgery_date = $1, estimated_duration_minutes = $2,
             pre_op_instructions = COALESCE($3, pre_op_instructions),
             post_op_instructions = COALESCE($4, post_op_instructions),
             updated_by = $5, updated_at = CURRENT_TIMESTAMP
         WHERE plan_id = $6`,
        [startDt.toISOString(), durationMins, pre_op_instructions || null, post_op_instructions || null, userId, planId]
      );
    } else {
      const planIns = await client.query(
        `INSERT INTO surgery_plan (
           hospital_id, order_id, patient_id, surgery_id, planned_surgery_date,
           estimated_duration_minutes, pre_op_instructions, post_op_instructions,
           complexity_level, created_by
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
         RETURNING plan_id`,
        [
          hospitalId,
          orderId,
          patient_id,
          surgery_id,
          startDt.toISOString(),
          durationMins,
          pre_op_instructions || null,
          post_op_instructions || null,
          surgChk.rows[0].risk_level || "Medium",
          userId,
        ]
      );
      planId = planIns.rows[0].plan_id;
    }

    const initialScheduleStatus = is_emergency ? "Emergency Booking" : "Scheduled";
    const schedIns = await client.query(
      `INSERT INTO surgery_schedule (
         hospital_id, order_id, patient_id, room_id,
         scheduled_start_time, scheduled_end_time, expected_duration_minutes,
         primary_surgeon_id, anesthetist_id, is_emergency, booking_notes,
         turnaround_minutes, schedule_status, created_by, updated_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$14)
       RETURNING *`,
      [
        hospitalId,
        orderId,
        patient_id,
        room_id,
        startDt.toISOString(),
        endDt.toISOString(),
        durationMins,
        primary_surgeon_id,
        anesthetist_id || null,
        Boolean(is_emergency),
        booking_notes || null,
        conflictReport.room_info?.turnaround_minutes ?? 30,
        initialScheduleStatus,
        userId,
      ]
    );
    const createdSchedule = schedIns.rows[0];

    await syncScheduleTeamMembers(client, {
      scheduleId: createdSchedule.schedule_id,
      orderId,
      patientId: patient_id,
      primarySurgeonId: primary_surgeon_id,
      anesthetistId: anesthetist_id || null,
      supportingStaffIds: supporting_staff_ids,
      createdBy: userId,
    });

    await recordBookingHistory(client, {
      hospitalId,
      scheduleId: createdSchedule.schedule_id,
      orderId,
      actionType: "CREATED",
      previousStatus: null,
      newStatus: initialScheduleStatus,
      newRoomId: room_id,
      newStartTime: startDt.toISOString(),
      newEndTime: endDt.toISOString(),
      reason: is_emergency ? "Emergency Surgery Booking" : "Initial OT Schedule Created",
      remarks: booking_notes || null,
      performedBy: userId,
    });

    await client.query("COMMIT");

    res.status(201).json({
      success: true,
      message: "Surgery booking created successfully",
      data: {
        ...createdSchedule,
        plan_id: planId,
        warnings: conflictReport.warnings,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in createOtBooking:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};

// GET /api/ot-bookings - List bookings for Daily / Weekly / Monthly / OT-wise / Surgeon-wise calendar
export const getOtBookings = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    const { start_date, end_date, room_id, surgeon_id, status, search } = req.query;
    const conds = [`ss.hospital_id = $1`];
    const params = [hospitalId];

    if (start_date) {
      params.push(start_date);
      conds.push(`ss.scheduled_end_time >= $${params.length}::timestamp`);
    }
    if (end_date) {
      params.push(end_date);
      conds.push(`ss.scheduled_start_time <= $${params.length}::timestamp`);
    }
    if (room_id) {
      params.push(parseInt(room_id, 10));
      conds.push(`ss.room_id = $${params.length}`);
    }
    if (surgeon_id) {
      params.push(parseInt(surgeon_id, 10));
      conds.push(`(ss.primary_surgeon_id = $${params.length} OR EXISTS (SELECT 1 FROM surgery_team stf WHERE stf.schedule_id = ss.schedule_id AND stf.employee_id = $${params.length}))`);
    }
    if (status) {
      params.push(status);
      conds.push(`ss.schedule_status = $${params.length}`);
    }
    if (search && String(search).trim()) {
      params.push(`%${String(search).trim()}%`);
      const idx = params.length;
      conds.push(`(
        CONCAT(p.first_name, ' ', p.last_name) ILIKE $${idx}
        OR COALESCE(p.umr_no, '') ILIKE $${idx}
        OR COALESCE(sm.surgery_name, '') ILIKE $${idx}
        OR COALESCE(sm.surgery_code, '') ILIKE $${idx}
        OR COALESCE(r.room_name, '') ILIKE $${idx}
        OR CONCAT(surg.first_name, ' ', surg.last_name) ILIKE $${idx}
      )`);
    }

    const query = `
      SELECT
        ss.*,
        so.surgery_id,
        so.admission_id,
        so.visit_id,
        so.casesheet_id,
        so.encounter_type,
        so.priority,
        so.status AS order_status,
        sm.surgery_name,
        sm.surgery_code,
        sm.specialty,
        sm.default_duration_minutes,
        p.umr_no,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        p.age AS patient_age,
        p.gender AS patient_gender,
        adm.admission_number,
        r.room_name,
        r.room_code,
        COALESCE(otc.ot_type, 'General') AS ot_type,
        CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
        CONCAT(anes.first_name, ' ', anes.last_name) AS anesthetist_name,
        COALESCE(team_agg.team_members, '[]'::json) AS team_members
      FROM surgery_schedule ss
      LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
      LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
      LEFT JOIN patients p ON p.patient_id = ss.patient_id
      LEFT JOIN admissions adm ON adm.admission_id = so.admission_id
      LEFT JOIN rooms r ON r.room_id = ss.room_id
      LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
      LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
      LEFT JOIN employees anes ON anes.employee_id = ss.anesthetist_id
      LEFT JOIN LATERAL (
        SELECT json_agg(
          json_build_object(
            'team_id', st.team_id,
            'employee_id', st.employee_id,
            'team_role', st.team_role,
            'is_primary', st.is_primary,
            'employee_name', CONCAT(e.first_name, ' ', e.last_name),
            'role', e.role,
            'specialization', e.specialization
          )
          ORDER BY st.is_primary DESC, st.team_id ASC
        ) AS team_members
        FROM surgery_team st
        JOIN employees e ON e.employee_id = st.employee_id
        WHERE st.schedule_id = ss.schedule_id
      ) team_agg ON TRUE
      WHERE ${conds.join(" AND ")}
      ORDER BY ss.scheduled_start_time ASC, ss.schedule_id ASC
    `;

    const result = await pool.query(query, params);
    res.status(200).json({
      success: true,
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error in getOtBookings:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET /api/ot-bookings/:scheduleId - Booking detail + audit history + live equipment check
export const getOtBookingById = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const scheduleId = parseInt(req.params.scheduleId, 10);
    if (!hospitalId || Number.isNaN(scheduleId)) {
      return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId are required" });
    }

    const bookingRes = await pool.query(
      `SELECT
         ss.*,
         so.surgery_id, so.admission_id, so.visit_id, so.casesheet_id, so.encounter_type, so.priority,
         sm.surgery_name, sm.surgery_code, sm.specialty,
         p.umr_no, CONCAT(p.first_name, ' ', p.last_name) AS patient_name, p.age AS patient_age, p.gender AS patient_gender,
         adm.admission_number,
         r.room_name, r.room_code, COALESCE(otc.ot_type, 'General') AS ot_type,
         CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
         CONCAT(anes.first_name, ' ', anes.last_name) AS anesthetist_name
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN patients p ON p.patient_id = ss.patient_id
       LEFT JOIN admissions adm ON adm.admission_id = so.admission_id
       LEFT JOIN rooms r ON r.room_id = ss.room_id
       LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
       LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
       LEFT JOIN employees anes ON anes.employee_id = ss.anesthetist_id
       WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
      [scheduleId, hospitalId]
    );

    if (bookingRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const booking = bookingRes.rows[0];

    const [teamRes, historyRes, equipmentCheck] = await Promise.all([
      pool.query(
        `SELECT st.*, CONCAT(e.first_name, ' ', e.last_name) AS employee_name, e.role, e.designation
         FROM surgery_team st
         JOIN employees e ON e.employee_id = st.employee_id
         WHERE st.schedule_id = $1
         ORDER BY st.is_primary DESC, st.team_id ASC`,
        [scheduleId]
      ),
      pool.query(
        `SELECT h.*,
                CONCAT(e.first_name, ' ', e.last_name) AS performed_by_name,
                pr.room_name AS previous_room_name,
                nr.room_name AS new_room_name
         FROM surgery_booking_history h
         LEFT JOIN employees e ON e.employee_id = h.performed_by
         LEFT JOIN rooms pr ON pr.room_id = h.previous_room_id
         LEFT JOIN rooms nr ON nr.room_id = h.new_room_id
         WHERE h.schedule_id = $1 AND h.hospital_id = $2
         ORDER BY h.performed_at DESC, h.history_id DESC`,
        [scheduleId, hospitalId]
      ),
      checkEquipmentAvailabilityForSchedule(pool, {
        hospitalId,
        surgeryId: booking.surgery_id,
        otRoomId: booking.room_id,
        startTime: booking.scheduled_start_time,
        endTime: booking.scheduled_end_time,
      }),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...booking,
        allowed_transitions: BOOKING_TRANSITIONS[booking.schedule_status] || [],
        team_members: teamRes.rows,
        history: historyRes.rows,
        equipment_check: equipmentCheck,
      },
    });
  } catch (error) {
    console.error("Error in getOtBookingById:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// PUT /api/ot-bookings/:scheduleId/reschedule
export const rescheduleOtBooking = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId are required" });
  }

  const {
    room_id,
    scheduled_start_time,
    scheduled_end_time,
    expected_duration_minutes,
    primary_surgeon_id,
    anesthetist_id,
    supporting_staff_ids,
    reason,
    is_emergency,
  } = req.body;

  if (!room_id || !scheduled_start_time) {
    return res.status(400).json({ success: false, message: "room_id and scheduled_start_time are required" });
  }
  if (!reason || !String(reason).trim()) {
    return res.status(400).json({ success: false, message: "Rescheduling reason is required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const curRes = await client.query(
      `SELECT ss.*, so.surgery_id
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       WHERE ss.schedule_id = $1 AND ss.hospital_id = $2
       FOR UPDATE OF ss`,
      [scheduleId, hospitalId]
    );
    if (curRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const existing = curRes.rows[0];

    if (!["Scheduled", "Confirmed", "Rescheduled", "Postponed", "Emergency Booking"].includes(existing.schedule_status)) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: `Cannot reschedule booking in "${existing.schedule_status}" status`,
      });
    }

    const durationMins = parseInt(expected_duration_minutes, 10) || existing.expected_duration_minutes || 60;
    const startDt = new Date(scheduled_start_time);
    const endDt = scheduled_end_time
      ? new Date(scheduled_end_time)
      : new Date(startDt.getTime() + durationMins * 60000);

    if (Number.isNaN(startDt.getTime()) || Number.isNaN(endDt.getTime()) || endDt <= startDt) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Invalid reschedule start/end timestamps" });
    }

    await client.query(`SELECT room_id FROM rooms WHERE room_id = $1 FOR UPDATE`, [room_id]);

    const nextSurgeonId = primary_surgeon_id !== undefined ? primary_surgeon_id : existing.primary_surgeon_id;
    const nextAnesId = anesthetist_id !== undefined ? anesthetist_id : existing.anesthetist_id;
    const nextEmergency = is_emergency !== undefined ? Boolean(is_emergency) : existing.is_emergency;

    const conflictReport = await checkOtSchedulingConflicts(client, {
      hospitalId,
      roomId: room_id,
      startTime: startDt.toISOString(),
      endTime: endDt.toISOString(),
      primarySurgeonId: nextSurgeonId,
      anesthetistId: nextAnesId,
      supportingStaffIds: supporting_staff_ids,
      surgeryId: existing.surgery_id,
      excludeScheduleId: scheduleId,
      isEmergency: nextEmergency,
    });

    if (conflictReport.has_blocking_conflicts) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: conflictReport.conflicts[0]?.message || "Reschedule conflict detected",
        conflicts: conflictReport.conflicts,
        warnings: conflictReport.warnings,
      });
    }

    const updRes = await client.query(
      `UPDATE surgery_schedule
       SET room_id = $1,
           scheduled_start_time = $2,
           scheduled_end_time = $3,
           expected_duration_minutes = $4,
           primary_surgeon_id = $5,
           anesthetist_id = $6,
           is_emergency = $7,
           schedule_status = 'Rescheduled',
           status_reason = $8,
           updated_by = $9,
           updated_at = CURRENT_TIMESTAMP
       WHERE schedule_id = $10 AND hospital_id = $11
       RETURNING *`,
      [
        room_id,
        startDt.toISOString(),
        endDt.toISOString(),
        durationMins,
        nextSurgeonId || null,
        nextAnesId || null,
        nextEmergency,
        String(reason).trim(),
        userId,
        scheduleId,
        hospitalId,
      ]
    );

    if (supporting_staff_ids !== undefined || primary_surgeon_id !== undefined || anesthetist_id !== undefined) {
      await syncScheduleTeamMembers(client, {
        scheduleId,
        orderId: existing.order_id,
        patientId: existing.patient_id,
        primarySurgeonId: nextSurgeonId,
        anesthetistId: nextAnesId,
        supportingStaffIds: supporting_staff_ids || [],
        createdBy: userId,
      });
    }

    await client.query(
      `UPDATE surgery_plan
       SET planned_surgery_date = $1, estimated_duration_minutes = $2, updated_by = $3, updated_at = CURRENT_TIMESTAMP
       WHERE order_id = $4`,
      [startDt.toISOString(), durationMins, userId, existing.order_id]
    );

    await client.query(
      `UPDATE surgery_orders SET status = 'OT-Scheduled', updated_by = $1, updated_at = CURRENT_TIMESTAMP WHERE order_id = $2`,
      [userId, existing.order_id]
    );

    await recordBookingHistory(client, {
      hospitalId,
      scheduleId,
      orderId: existing.order_id,
      actionType: "RESCHEDULED",
      previousStatus: existing.schedule_status,
      newStatus: "Rescheduled",
      previousRoomId: existing.room_id,
      newRoomId: room_id,
      previousStartTime: existing.scheduled_start_time,
      previousEndTime: existing.scheduled_end_time,
      newStartTime: startDt.toISOString(),
      newEndTime: endDt.toISOString(),
      reason: String(reason).trim(),
      performedBy: userId,
    });

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: "Surgery booking rescheduled successfully",
      data: updRes.rows[0],
      warnings: conflictReport.warnings,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in rescheduleOtBooking:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};

// PATCH /api/ot-bookings/:scheduleId/status - Controlled status transitions with history audit
export const transitionOtBookingStatus = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);
  const { schedule_status: nextStatus, reason } = req.body;

  if (!hospitalId || Number.isNaN(scheduleId) || !nextStatus) {
    return res.status(400).json({ success: false, message: "hospital_id, scheduleId, and schedule_status are required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const curRes = await client.query(
      `SELECT * FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2 FOR UPDATE`,
      [scheduleId, hospitalId]
    );
    if (curRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Booking not found" });
    }
    const existing = curRes.rows[0];
    const allowedNext = BOOKING_TRANSITIONS[existing.schedule_status] || [];

    if (!allowedNext.includes(nextStatus)) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: `Invalid status transition from "${existing.schedule_status}" to "${nextStatus}". Allowed: ${allowedNext.join(", ") || "None (terminal state)"}`,
      });
    }

    if (["Cancelled", "Postponed"].includes(nextStatus) && (!reason || !String(reason).trim())) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: `A reason is required when marking a booking as ${nextStatus}`,
      });
    }

    // Stage 6 Mandatory Pre-Op Safety Checklist Gate before entering OT ('In Progress')
    if (nextStatus === "In Progress") {
      try {
        await enforcePreopGateBeforeSurgery(client, hospitalId, scheduleId);
      } catch (gateErr) {
        await client.query("ROLLBACK");
        return res.status(gateErr.statusCode || 409).json({
          success: false,
          message: gateErr.message,
          incomplete_items: gateErr.incomplete_items || [],
        });
      }
    }

    // Re-verify room availability if re-activating a Postponed booking into Scheduled/Confirmed
    if (existing.schedule_status === "Postponed" && ["Scheduled", "Confirmed", "Emergency Booking"].includes(nextStatus)) {
      const recheck = await checkOtSchedulingConflicts(client, {
        hospitalId,
        roomId: existing.room_id,
        startTime: existing.scheduled_start_time,
        endTime: existing.scheduled_end_time,
        primarySurgeonId: existing.primary_surgeon_id,
        anesthetistId: existing.anesthetist_id,
        excludeScheduleId: scheduleId,
        isEmergency: nextStatus === "Emergency Booking" || existing.is_emergency,
      });
      if (recheck.has_blocking_conflicts) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: recheck.conflicts[0]?.message || "Room or team is no longer free for this slot. Please reschedule instead.",
          conflicts: recheck.conflicts,
        });
      }
    }

    const updRes = await client.query(
      `UPDATE surgery_schedule
       SET schedule_status = $1,
           status_reason = COALESCE($2, status_reason),
           is_emergency = CASE WHEN $1 = 'Emergency Booking' THEN TRUE ELSE is_emergency END,
           updated_by = $3,
           updated_at = CURRENT_TIMESTAMP
       WHERE schedule_id = $4 AND hospital_id = $5
       RETURNING *`,
      [nextStatus, reason ? String(reason).trim() : null, userId, scheduleId, hospitalId]
    );

    // Sync surgery_orders.status cleanly
    const orderStatusMap = {
      Cancelled: "Cancelled",
      Postponed: "Rescheduled",
      "In Progress": "In-Progress",
      Completed: "Completed",
      Confirmed: "OT-Scheduled",
      Scheduled: "OT-Scheduled",
      "Emergency Booking": "OT-Scheduled",
    };
    const nextOrderStatus = orderStatusMap[nextStatus];
    if (nextOrderStatus && existing.order_id) {
      await client.query(
        `UPDATE surgery_orders SET status = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP WHERE order_id = $3`,
        [nextOrderStatus, userId, existing.order_id]
      );
    }

    const actionType =
      nextStatus === "Cancelled"
        ? "CANCELLED"
        : nextStatus === "Confirmed"
        ? "CONFIRMED"
        : nextStatus === "Postponed"
        ? "POSTPONED"
        : "STATUS_CHANGED";

    await recordBookingHistory(client, {
      hospitalId,
      scheduleId,
      orderId: existing.order_id,
      actionType,
      previousStatus: existing.schedule_status,
      newStatus: nextStatus,
      previousRoomId: existing.room_id,
      newRoomId: existing.room_id,
      previousStartTime: existing.scheduled_start_time,
      previousEndTime: existing.scheduled_end_time,
      newStartTime: existing.scheduled_start_time,
      newEndTime: existing.scheduled_end_time,
      reason: reason ? String(reason).trim() : `Status changed to ${nextStatus}`,
      performedBy: userId,
    });

    await client.query("COMMIT");

    res.status(200).json({
      success: true,
      message: `Booking status transitioned to ${nextStatus}`,
      data: updRes.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in transitionOtBookingStatus:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};
