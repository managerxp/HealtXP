import pool from "../../config/database.js";
import { enforcePreopGateBeforeSurgery } from "../../services/SurgeryModule/otPreop.service.js";
import { recordBookingHistory } from "../../services/SurgeryModule/otScheduling.service.js";
import {
  assertIntraopMutable,
  consumeInventoryStockItem,
  ensureHospitalIntraopChecklistConfig,
  ensureIntraopRecord,
  evaluateSafetyChecklist,
  fetchIntraopWorkspaceData,
  finalizeIntraopOperation,
  isClinicallyAuthorizedUser,
  recordIntraopAudit,
  returnInventoryStockItem,
} from "../../services/SurgeryModule/otIntraop.service.js";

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

const resolvePerformerName = (req) =>
  req.user?.name || req.user?.full_name || req.user?.username || req.user?.email || null;

export const isClinicallyAuthorizedToFinalize = (req, booking = null, intraopRecord = null) =>
  isClinicallyAuthorizedUser(
    { ...(req.user || {}), employee_id: resolveUserId(req) },
    booking,
    intraopRecord
  );

// GET /api/ot-intraop/bookings - List active intra-op queue & historical finalized surgeries
export const getIntraopQueue = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    await ensureHospitalIntraopChecklistConfig(pool, hospitalId);

    const { status_tab = "all", room_id, search } = req.query;

    let statusFilterSql = `ss.schedule_status IN ('Confirmed', 'Scheduled', 'Rescheduled', 'Emergency Booking', 'In Progress', 'Completed')`;
    if (status_tab === "active") {
      statusFilterSql = `ss.schedule_status IN ('Confirmed', 'Scheduled', 'Rescheduled', 'Emergency Booking', 'In Progress')`;
    } else if (status_tab === "completed") {
      statusFilterSql = `ss.schedule_status = 'Completed'`;
    }

    const query = `
      WITH mandatory_cfg AS (
        SELECT COUNT(*)::int AS total_mandatory
        FROM ot_intraop_safety_checklist_config
        WHERE hospital_id = $1 AND is_active = TRUE AND is_mandatory = TRUE
      )
      SELECT
        ss.schedule_id,
        ss.order_id,
        ss.patient_id,
        ss.room_id,
        ss.scheduled_start_time,
        ss.scheduled_end_time,
        ss.actual_start_time,
        ss.actual_end_time,
        ss.schedule_status,
        ss.is_emergency,
        so.surgery_id,
        so.admission_id,
        so.visit_id,
        so.encounter_type,
        sm.surgery_name,
        sm.surgery_code,
        p.umr_no,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        r.room_name,
        r.room_code,
        CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
        CONCAT(anes.first_name, ' ', anes.last_name) AS anesthetist_name,
        COALESCE(pa.readiness_status, 'Pending') AS preop_readiness_status,
        COALESCE(pa.emergency_override, FALSE) AS preop_emergency_override,
        ir.intraop_id,
        ir.ot_entry_time,
        ir.actual_surgery_start_time,
        ir.actual_surgery_end_time,
        ir.outcome,
        ir.patient_status,
        ir.post_op_destination,
        COALESCE(ir.is_finalized, FALSE) AS is_finalized,
        ir.finalized_at,
        an.anaesthesia_type,
        mc.total_mandatory,
        COUNT(DISTINCT sc.config_id) FILTER (
          WHERE sc.status IN ('Completed', 'Not Applicable') AND cfg.is_mandatory = TRUE AND cfg.is_active = TRUE
        )::int AS completed_mandatory_who
      FROM surgery_schedule ss
      CROSS JOIN mandatory_cfg mc
      LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
      LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
      JOIN patients p ON p.patient_id = ss.patient_id
      LEFT JOIN rooms r ON r.room_id = ss.room_id
      LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
      LEFT JOIN employees anes ON anes.employee_id = ss.anesthetist_id
      LEFT JOIN ot_preop_assessments pa ON pa.schedule_id = ss.schedule_id
      LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
      LEFT JOIN ot_intraop_anaesthesia an ON an.schedule_id = ss.schedule_id
      LEFT JOIN ot_intraop_safety_checklist sc ON sc.schedule_id = ss.schedule_id
      LEFT JOIN ot_intraop_safety_checklist_config cfg ON cfg.config_id = sc.config_id
      WHERE ss.hospital_id = $1
        AND ${statusFilterSql}
      GROUP BY
        ss.schedule_id, so.order_id, sm.surgery_id, p.patient_id, r.room_id,
        surg.employee_id, anes.employee_id, pa.assessment_id, ir.intraop_id,
        an.anaesthesia_id, mc.total_mandatory
      ORDER BY
        CASE WHEN ss.schedule_status = 'In Progress' THEN 0 WHEN ss.schedule_status = 'Completed' THEN 2 ELSE 1 END,
        ss.scheduled_start_time DESC
    `;

    const result = await pool.query(query, [hospitalId]);
    const filtered = result.rows.filter((row) => {
      if (room_id && Number(row.room_id) !== Number(room_id)) return false;
      if (search && String(search).trim()) {
        const t = String(search).trim().toLowerCase();
        const hay = `${row.patient_name} ${row.umr_no} ${row.surgery_name} ${row.room_name} ${row.primary_surgeon_name}`.toLowerCase();
        if (!hay.includes(t)) return false;
      }
      return true;
    });

    res.status(200).json({
      success: true,
      count: filtered.length,
      data: filtered,
    });
  } catch (error) {
    console.error("Error in getIntraopQueue:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET /api/ot-intraop/workspace/:scheduleId
export const getIntraopWorkspace = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const scheduleId = parseInt(req.params.scheduleId, 10);
    if (!hospitalId || Number.isNaN(scheduleId)) {
      return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId are required" });
    }

    const data = await fetchIntraopWorkspaceData(pool, hospitalId, scheduleId);
    if (!data) {
      return res.status(404).json({ success: false, message: "Surgery booking not found for this hospital" });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getIntraopWorkspace:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// PUT /api/ot-intraop/workspace/:scheduleId/entry - Record Patient Arrival, OT Entry, Identity & Procedure Verification
export const recordOtPatientEntry = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const {
    patient_arrived = true,
    patient_arrival_time,
    ot_entry_time,
    identity_verified = false,
    procedure_verified = false,
    room_id,
    entry_responsible_staff_id,
    entry_notes,
  } = req.body;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);

    const schedRes = await client.query(
      `SELECT * FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2 FOR UPDATE`,
      [scheduleId, hospitalId]
    );
    if (schedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    const ss = schedRes.rows[0];
    if (["Cancelled", "Postponed", "Completed"].includes(ss.schedule_status)) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: `Cannot record OT entry for a booking in status "${ss.schedule_status}"`,
      });
    }

    // Enforce Pre-Op Gate before entering OT ('In Progress')
    if (ss.schedule_status !== "In Progress") {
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

      const effectiveRoomId = room_id || ss.room_id;
      await client.query(
        `UPDATE surgery_schedule
         SET schedule_status = 'In Progress',
             room_id = COALESCE($1, room_id),
             actual_start_time = COALESCE(actual_start_time, $2, CURRENT_TIMESTAMP),
             updated_by = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE schedule_id = $4 AND hospital_id = $5`,
        [effectiveRoomId, ot_entry_time || null, userId, scheduleId, hospitalId]
      );

      if (ss.order_id) {
        await client.query(
          `UPDATE surgery_orders SET status = 'In-Progress', updated_by = $1, updated_at = CURRENT_TIMESTAMP WHERE order_id = $2`,
          [userId, ss.order_id]
        );
      }

      if (effectiveRoomId) {
        await client.query(
          `UPDATE ot_room_configurations
           SET operational_status = 'In-Use', updated_by = $1, updated_at = CURRENT_TIMESTAMP
           WHERE room_id = $2 AND hospital_id = $3`,
          [userId, effectiveRoomId, hospitalId]
        );
      }

      await recordBookingHistory(client, {
        hospitalId,
        scheduleId,
        orderId: ss.order_id,
        actionType: "STATUS_CHANGED",
        previousStatus: ss.schedule_status,
        newStatus: "In Progress",
        previousRoomId: ss.room_id,
        newRoomId: effectiveRoomId,
        previousStartTime: ss.scheduled_start_time,
        previousEndTime: ss.scheduled_end_time,
        newStartTime: ot_entry_time || new Date().toISOString(),
        newEndTime: ss.scheduled_end_time,
        reason: "Patient entered Operating Theatre (Stage 7 OT Entry)",
        performedBy: userId,
      });
    } else if (room_id && Number(room_id) !== Number(ss.room_id)) {
      await client.query(
        `UPDATE surgery_schedule SET room_id = $1, updated_by = $2, updated_at = CURRENT_TIMESTAMP WHERE schedule_id = $3`,
        [room_id, userId, scheduleId]
      );
    }

    const prevRecord = await ensureIntraopRecord(client, hospitalId, scheduleId, userId);

    const effectiveArrivalTime = patient_arrival_time || prevRecord.patient_arrival_time || new Date().toISOString();
    const effectiveEntryTime = ot_entry_time || prevRecord.ot_entry_time || new Date().toISOString();

    const updRes = await client.query(
      `UPDATE ot_intraop_records
       SET room_id = COALESCE($1, room_id),
           patient_arrived = $2,
           patient_arrival_time = $3,
           ot_entry_time = $4,
           identity_verified = $5,
           identity_verified_by = CASE WHEN $5 THEN COALESCE(identity_verified_by, $6) ELSE NULL END,
           identity_verified_at = CASE WHEN $5 THEN COALESCE(identity_verified_at, CURRENT_TIMESTAMP) ELSE NULL END,
           procedure_verified = $7,
           procedure_verified_by = CASE WHEN $7 THEN COALESCE(procedure_verified_by, $6) ELSE NULL END,
           procedure_verified_at = CASE WHEN $7 THEN COALESCE(procedure_verified_at, CURRENT_TIMESTAMP) ELSE NULL END,
           entry_responsible_staff_id = COALESCE($8, entry_responsible_staff_id, $6),
           entry_notes = COALESCE($9, entry_notes),
           updated_by = $6,
           updated_at = CURRENT_TIMESTAMP
       WHERE hospital_id = $10 AND schedule_id = $11
       RETURNING *`,
      [
        room_id || ss.room_id || null,
        Boolean(patient_arrived),
        effectiveArrivalTime,
        effectiveEntryTime,
        Boolean(identity_verified),
        userId,
        Boolean(procedure_verified),
        entry_responsible_staff_id || userId,
        entry_notes || null,
        hospitalId,
        scheduleId,
      ]
    );

    await recordIntraopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "OT_PATIENT_ENTRY",
      entityId: updRes.rows[0].intraop_id,
      action: "OT_ENTRY_SAVED",
      newValues: {
        patient_arrived: Boolean(patient_arrived),
        ot_entry_time: effectiveEntryTime,
        identity_verified: Boolean(identity_verified),
        procedure_verified: Boolean(procedure_verified),
        room_id: room_id || ss.room_id,
      },
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "OT Patient Entry saved and case marked In Progress",
      data: updRes.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in recordOtPatientEntry:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// PUT /api/ot-intraop/workspace/:scheduleId/checklist/:configId - Sign In / Time Out / Sign Out item update
export const updateSafetyChecklistItem = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const configId = parseInt(req.params.configId, 10);
  const userId = resolveUserId(req);
  const { status, notes } = req.body;

  if (!hospitalId || Number.isNaN(scheduleId) || Number.isNaN(configId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id, scheduleId and configId required" });
  }
  if (!["Pending", "Completed", "Not Applicable", "Flagged"].includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid checklist status" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);
    await ensureIntraopRecord(client, hospitalId, scheduleId, userId);

    const cfgRes = await client.query(
      `SELECT * FROM ot_intraop_safety_checklist_config WHERE config_id = $1 AND hospital_id = $2`,
      [configId, hospitalId]
    );
    if (cfgRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Checklist configuration item not found" });
    }

    const prevRes = await client.query(
      `SELECT * FROM ot_intraop_safety_checklist WHERE schedule_id = $1 AND config_id = $2`,
      [scheduleId, configId]
    );

    const upsertRes = await client.query(
      `INSERT INTO ot_intraop_safety_checklist (
         hospital_id, schedule_id, config_id, status, completed_by, completed_at, notes, updated_at
       ) VALUES ($1,$2,$3,$4,$5,CURRENT_TIMESTAMP,$6,CURRENT_TIMESTAMP)
       ON CONFLICT (schedule_id, config_id) DO UPDATE SET
         status = EXCLUDED.status,
         completed_by = EXCLUDED.completed_by,
         completed_at = CURRENT_TIMESTAMP,
         notes = EXCLUDED.notes,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [hospitalId, scheduleId, configId, status, userId, notes || null]
    );

    await recordIntraopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "WHO_SAFETY_CHECKLIST",
      entityId: configId,
      action: "CHECKLIST_ITEM_UPDATED",
      previousValues: prevRes.rows[0] ? { status: prevRes.rows[0].status, phase: cfgRes.rows[0].phase } : { status: "Pending", phase: cfgRes.rows[0].phase },
      newValues: { status, phase: cfgRes.rows[0].phase, label: cfgRes.rows[0].item_label, notes: notes || null },
      performedBy: userId,
    });

    await client.query("COMMIT");
    const checklist = await evaluateSafetyChecklist(pool, hospitalId, scheduleId);
    res.status(200).json({
      success: true,
      message: `${cfgRes.rows[0].phase.replace("_", " ")} item updated`,
      data: upsertRes.rows[0],
      safety_checklist: checklist,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in updateSafetyChecklistItem:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// PUT /api/ot-intraop/workspace/:scheduleId/anaesthesia
export const upsertAnaesthesiaRecord = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const {
    anaesthesia_type,
    anaesthetist_id,
    anaesthesia_start_time,
    anaesthesia_end_time,
    asa_grade,
    airway_management,
    induction_agents,
    monitoring_details,
    intraop_vitals_log,
    clinical_observations,
    anaesthesia_notes,
    anaesthesia_signed_off,
  } = req.body;

  if (anaesthesia_start_time && anaesthesia_end_time && new Date(anaesthesia_end_time) < new Date(anaesthesia_start_time)) {
    return res.status(400).json({ success: false, message: "Anaesthesia end time cannot precede start time" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);

    const record = await ensureIntraopRecord(client, hospitalId, scheduleId, userId);
    if (!record) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }

    const resUpsert = await client.query(
      `INSERT INTO ot_intraop_anaesthesia (
         hospital_id, schedule_id, patient_id, anaesthesia_type, anaesthetist_id,
         anaesthesia_start_time, anaesthesia_end_time, asa_grade, airway_management,
         induction_agents, monitoring_details, intraop_vitals_log,
         clinical_observations, anaesthesia_notes, created_by, updated_by
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$15)
       ON CONFLICT (schedule_id) DO UPDATE SET
         anaesthesia_type = COALESCE(EXCLUDED.anaesthesia_type, ot_intraop_anaesthesia.anaesthesia_type),
         anaesthetist_id = COALESCE(EXCLUDED.anaesthetist_id, ot_intraop_anaesthesia.anaesthetist_id),
         anaesthesia_start_time = COALESCE(EXCLUDED.anaesthesia_start_time, ot_intraop_anaesthesia.anaesthesia_start_time),
         anaesthesia_end_time = COALESCE(EXCLUDED.anaesthesia_end_time, ot_intraop_anaesthesia.anaesthesia_end_time),
         asa_grade = COALESCE(EXCLUDED.asa_grade, ot_intraop_anaesthesia.asa_grade),
         airway_management = COALESCE(EXCLUDED.airway_management, ot_intraop_anaesthesia.airway_management),
         induction_agents = COALESCE(EXCLUDED.induction_agents, ot_intraop_anaesthesia.induction_agents),
         monitoring_details = COALESCE(EXCLUDED.monitoring_details, ot_intraop_anaesthesia.monitoring_details),
         intraop_vitals_log = COALESCE(EXCLUDED.intraop_vitals_log, ot_intraop_anaesthesia.intraop_vitals_log),
         clinical_observations = COALESCE(EXCLUDED.clinical_observations, ot_intraop_anaesthesia.clinical_observations),
         anaesthesia_notes = COALESCE(EXCLUDED.anaesthesia_notes, ot_intraop_anaesthesia.anaesthesia_notes),
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        hospitalId,
        scheduleId,
        record.patient_id,
        anaesthesia_type || null,
        anaesthetist_id ? parseInt(anaesthetist_id, 10) : null,
        anaesthesia_start_time || null,
        anaesthesia_end_time || null,
        asa_grade || null,
        airway_management || null,
        induction_agents || null,
        monitoring_details ? JSON.stringify(monitoring_details) : null,
        intraop_vitals_log ? JSON.stringify(intraop_vitals_log) : null,
        clinical_observations || null,
        anaesthesia_notes || null,
        userId,
      ]
    );

    if (typeof anaesthesia_signed_off === "boolean") {
      if (anaesthesia_signed_off && !isClinicallyAuthorizedToFinalize(req, null, record)) {
        await client.query("ROLLBACK");
        return res.status(403).json({
          success: false,
          message: "Unauthorized: Only authorized Anaesthetists, Doctors, or Clinical Admins can sign off anaesthesia.",
        });
      }
      await client.query(
        `UPDATE ot_intraop_records
         SET anaesthesia_signed_off = $1,
             anaesthesia_signoff_by = CASE WHEN $1 THEN $2 ELSE NULL END,
             anaesthesia_signoff_at = CASE WHEN $1 THEN CURRENT_TIMESTAMP ELSE NULL END,
             updated_by = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE hospital_id = $3 AND schedule_id = $4`,
        [anaesthesia_signed_off, userId, hospitalId, scheduleId]
      );
    }

    await recordIntraopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "ANAESTHESIA",
      entityId: resUpsert.rows[0].anaesthesia_id,
      action: "ANAESTHESIA_DOCUMENTED",
      newValues: {
        anaesthesia_type,
        anaesthetist_id,
        anaesthesia_start_time,
        anaesthesia_end_time,
        asa_grade,
        vitals_count: Array.isArray(intraop_vitals_log) ? intraop_vitals_log.length : undefined,
      },
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Anaesthesia documentation saved",
      data: resUpsert.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in upsertAnaesthesiaRecord:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// PUT /api/ot-intraop/workspace/:scheduleId/execution - Operative findings, staff, procedure notes, timestamps
export const upsertSurgeryExecutionDetails = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const {
    actual_surgery_start_time,
    actual_surgery_end_time,
    surgeon_id,
    assistant_surgeon_id,
    supporting_staff,
    procedure_performed,
    operative_findings,
    surgical_notes,
    complications,
    had_complications,
    blood_loss_ml,
    specimen_sent,
    specimen_details,
    outcome,
    patient_status,
    post_op_instructions,
    post_op_destination,
  } = req.body;

  if (actual_surgery_start_time && actual_surgery_end_time && new Date(actual_surgery_end_time) < new Date(actual_surgery_start_time)) {
    return res.status(400).json({ success: false, message: "Surgery completion time cannot precede start time" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);

    const record = await ensureIntraopRecord(client, hospitalId, scheduleId, userId);
    if (!record) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }

    const upd = await client.query(
      `UPDATE ot_intraop_records
       SET actual_surgery_start_time = COALESCE($1, actual_surgery_start_time),
           actual_surgery_end_time = COALESCE($2, actual_surgery_end_time),
           surgeon_id = COALESCE($3, surgeon_id),
           assistant_surgeon_id = $4,
           supporting_staff = COALESCE($5, supporting_staff),
           procedure_performed = COALESCE($6, procedure_performed),
           operative_findings = COALESCE($7, operative_findings),
           surgical_notes = COALESCE($8, surgical_notes),
           complications = COALESCE($9, complications),
           had_complications = COALESCE($10, had_complications),
           blood_loss_ml = COALESCE($11, blood_loss_ml),
           specimen_sent = COALESCE($12, specimen_sent),
           specimen_details = COALESCE($13, specimen_details),
           outcome = COALESCE($14, outcome),
           patient_status = COALESCE($15, patient_status),
           post_op_instructions = COALESCE($16, post_op_instructions),
           post_op_destination = COALESCE($17, post_op_destination),
           updated_by = $18,
           updated_at = CURRENT_TIMESTAMP
       WHERE hospital_id = $19 AND schedule_id = $20
       RETURNING *`,
      [
        actual_surgery_start_time || null,
        actual_surgery_end_time || null,
        surgeon_id ? parseInt(surgeon_id, 10) : null,
        assistant_surgeon_id ? parseInt(assistant_surgeon_id, 10) : null,
        supporting_staff ? JSON.stringify(supporting_staff) : null,
        procedure_performed || null,
        operative_findings || null,
        surgical_notes || null,
        complications || null,
        typeof had_complications === "boolean" ? had_complications : null,
        blood_loss_ml !== undefined && blood_loss_ml !== "" && blood_loss_ml !== null ? Number(blood_loss_ml) : null,
        typeof specimen_sent === "boolean" ? specimen_sent : null,
        specimen_details || null,
        outcome || null,
        patient_status || null,
        post_op_instructions || null,
        post_op_destination || null,
        userId,
        hospitalId,
        scheduleId,
      ]
    );

    if (actual_surgery_start_time || actual_surgery_end_time) {
      await client.query(
        `UPDATE surgery_schedule
         SET actual_start_time = COALESCE($1, actual_start_time),
             actual_end_time = COALESCE($2, actual_end_time),
             updated_by = $3,
             updated_at = CURRENT_TIMESTAMP
         WHERE schedule_id = $4 AND hospital_id = $5`,
        [actual_surgery_start_time || null, actual_surgery_end_time || null, userId, scheduleId, hospitalId]
      );
    }

    await recordIntraopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "SURGERY_EXECUTION",
      entityId: upd.rows[0].intraop_id,
      action: "EXECUTION_NOTES_SAVED",
      newValues: {
        procedure_performed: upd.rows[0].procedure_performed,
        outcome: upd.rows[0].outcome,
        patient_status: upd.rows[0].patient_status,
        actual_surgery_start_time: upd.rows[0].actual_surgery_start_time,
        actual_surgery_end_time: upd.rows[0].actual_surgery_end_time,
      },
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Surgery execution details saved",
      data: upd.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in upsertSurgeryExecutionDetails:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// POST /api/ot-intraop/workspace/:scheduleId/resources - Select Equipment / Consumable / Implant (NO stock deduction here!)
export const addEquipmentOrConsumableSelection = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const {
    record_type,
    source_type,
    store_asset_id,
    biomedical_asset_id,
    item_id,
    item_varient_id,
    stock_id,
    store_id,
    item_name,
    item_code,
    quantity = 1,
    batch_no,
    expiry_date,
    is_implant = false,
    implant_details,
    serial_number,
    remarks,
  } = req.body;

  if (!record_type || !source_type || !item_name) {
    return res.status(400).json({ success: false, message: "record_type, source_type, and item_name are required" });
  }

  const qtyNum = Number(quantity);
  if (!Number.isFinite(qtyNum) || qtyNum <= 0) {
    return res.status(400).json({ success: false, message: "Quantity must be greater than zero" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);

    const record = await ensureIntraopRecord(client, hospitalId, scheduleId, userId);
    if (!record) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }

    const initialStatus = record_type === "EQUIPMENT" ? "Used (Asset)" : "Selected";

    const insRes = await client.query(
      `INSERT INTO ot_intraop_equipment_consumables (
         hospital_id, schedule_id, patient_id, room_id, record_type, source_type,
         store_asset_id, biomedical_asset_id, item_id, item_varient_id, stock_id, store_id,
         item_name, item_code, quantity, batch_no, expiry_date,
         is_implant, implant_details, serial_number, consumption_status,
         selected_by, remarks
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23)
       RETURNING *`,
      [
        hospitalId,
        scheduleId,
        record.patient_id,
        record.room_id,
        record_type,
        source_type,
        store_asset_id || null,
        biomedical_asset_id || null,
        item_id || null,
        item_varient_id || null,
        stock_id || null,
        store_id || null,
        String(item_name).trim(),
        item_code || null,
        qtyNum,
        batch_no || null,
        expiry_date || null,
        Boolean(is_implant || record_type === "IMPLANT"),
        implant_details || null,
        serial_number || null,
        initialStatus,
        userId,
        remarks || null,
      ]
    );

    await recordIntraopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "EQUIPMENT_CONSUMABLE",
      entityId: insRes.rows[0].usage_id,
      action: initialStatus === "Selected" ? "ITEM_SELECTED_NO_STOCK_CHANGE" : "ASSET_EQUIPMENT_LOGGED",
      newValues: {
        record_type,
        source_type,
        item_name,
        quantity: qtyNum,
        batch_no,
        serial_number,
        consumption_status: initialStatus,
      },
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(201).json({
      success: true,
      message:
        initialStatus === "Selected"
          ? "Item added to OT usage sheet (stock unchanged until consumption is recorded)"
          : "OT Asset/Equipment usage recorded",
      data: insRes.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in addEquipmentOrConsumableSelection:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// POST /api/ot-intraop/workspace/:scheduleId/resources/:usageId/consume - Atomic stock deduction workflow
export const recordConsumableStockIssue = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const usageId = parseInt(req.params.usageId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId) || Number.isNaN(usageId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id, scheduleId and usageId required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);

    const ctxRes = await client.query(
      `SELECT p.umr_no, r.room_name
       FROM surgery_schedule ss
       JOIN patients p ON p.patient_id = ss.patient_id
       LEFT JOIN rooms r ON r.room_id = ss.room_id
       WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
      [scheduleId, hospitalId]
    );

    const result = await consumeInventoryStockItem(client, {
      hospitalId,
      scheduleId,
      usageId,
      userId,
      performerName: resolvePerformerName(req),
      patientUmr: ctxRes.rows[0]?.umr_no || null,
      roomName: ctxRes.rows[0]?.room_name || null,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Stock consumption recorded and ledger movement logged",
      data: result,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in recordConsumableStockIssue:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// POST /api/ot-intraop/workspace/:scheduleId/resources/:usageId/return
export const returnConsumedStockItem = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const usageId = parseInt(req.params.usageId, 10);
  const userId = resolveUserId(req);
  const { reason } = req.body;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);

    const result = await returnInventoryStockItem(client, {
      hospitalId,
      scheduleId,
      usageId,
      userId,
      performerName: resolvePerformerName(req),
      reason: reason || "Unused item returned from OT",
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Stock returned to batch and movement logged",
      data: result,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in returnConsumedStockItem:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// DELETE /api/ot-intraop/workspace/:scheduleId/resources/:usageId
export const removeUnconsumedSelection = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const usageId = parseInt(req.params.usageId, 10);
  const userId = resolveUserId(req);

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await assertIntraopMutable(client, hospitalId, scheduleId);

    const existing = await client.query(
      `SELECT * FROM ot_intraop_equipment_consumables
       WHERE usage_id = $1 AND hospital_id = $2 AND schedule_id = $3 FOR UPDATE`,
      [usageId, hospitalId, scheduleId]
    );
    if (existing.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Usage row not found" });
    }
    if (existing.rows[0].consumption_status === "Consumed") {
      await client.query("ROLLBACK");
      return res.status(409).json({
        success: false,
        message: "Consumed stock items cannot be deleted; use Return Stock to preserve ledger integrity",
      });
    }

    await client.query(`DELETE FROM ot_intraop_equipment_consumables WHERE usage_id = $1`, [usageId]);

    await recordIntraopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "EQUIPMENT_CONSUMABLE",
      entityId: usageId,
      action: "SELECTION_REMOVED",
      previousValues: existing.rows[0],
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({ success: true, message: "Draft item removed (stock unaffected)" });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in removeUnconsumedSelection:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// POST /api/ot-intraop/workspace/:scheduleId/finalize - Authorized Surgeon/Clinician Final Sign-Off & Lock
export const finalizeSurgeryRecord = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const schedRes = await client.query(
      `SELECT * FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`,
      [scheduleId, hospitalId]
    );
    if (schedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    const recRes = await client.query(
      `SELECT * FROM ot_intraop_records WHERE hospital_id = $1 AND schedule_id = $2`,
      [hospitalId, scheduleId]
    );

    if (!isClinicallyAuthorizedToFinalize(req, schedRes.rows[0], recRes.rows[0])) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Unauthorized: Only authorized Surgeons, Anaesthetists, or Clinical Administrators may finalize surgery records.",
      });
    }

    const finalized = await finalizeIntraopOperation(client, {
      hospitalId,
      scheduleId,
      userId,
      payload: req.body,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Surgery finalized, signed off, and preserved as historical operation record",
      data: finalized,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in finalizeSurgeryRecord:", error);
    res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || "Internal server error",
      missing_checklist_items: error.missing_checklist_items || [],
    });
  } finally {
    client.release();
  }
};

// GET /api/ot-intraop/checklist-config
export const getIntraopChecklistConfig = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }
    await ensureHospitalIntraopChecklistConfig(pool, hospitalId);
    const result = await pool.query(
      `SELECT * FROM ot_intraop_safety_checklist_config
       WHERE hospital_id = $1
       ORDER BY CASE phase WHEN 'SIGN_IN' THEN 1 WHEN 'TIME_OUT' THEN 2 ELSE 3 END, sort_order ASC, config_id ASC`,
      [hospitalId]
    );
    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error in getIntraopChecklistConfig:", error);
    res.status(500).json({ success: false, message: "Internal server error" });
  }
};
