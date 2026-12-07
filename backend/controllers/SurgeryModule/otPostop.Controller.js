import pool from "../../config/database.js";
import {
  RECOVERY_STATUSES,
  admitPatientToRecovery,
  executePostopPatientTransfer,
  fetchPostopWorkspaceData,
  getExistingLocationMasters,
  isClinicallyAuthorizedForPostop,
  recordRecoveryObservation,
  transitionRecoveryStatus,
} from "../../services/SurgeryModule/otPostop.service.js";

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

// GET /api/ot-postop/bookings - List completed surgeries eligible for Recovery / Post-Op Transfer
export const getPostopQueue = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    const { recovery_status, search } = req.query;

    const query = `
      SELECT
        ss.schedule_id,
        ss.order_id,
        ss.patient_id,
        ss.room_id AS ot_room_id,
        ss.actual_end_time,
        ss.scheduled_end_time,
        ss.schedule_status,
        so.surgery_id,
        so.admission_id,
        sm.surgery_name,
        sm.surgery_code,
        p.umr_no,
        CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
        r.room_name AS ot_room_name,
        r.room_code AS ot_room_code,
        CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
        ir.outcome AS surgery_outcome,
        ir.patient_status AS intraop_patient_status,
        ir.post_op_destination,
        ir.is_finalized,
        pr.recovery_id,
        COALESCE(pr.recovery_status, 'Awaiting Recovery') AS recovery_status,
        pr.recovery_location_text,
        pr.arrival_time,
        CONCAT(rsp.first_name, ' ', rsp.last_name) AS responsible_staff_name,
        COUNT(DISTINCT po.observation_id)::int AS observations_count,
        MAX(pt.to_location_text) AS transferred_to_location,
        MAX(pt.transfer_time) AS transferred_at
      FROM surgery_schedule ss
      LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
      LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
      JOIN patients p ON p.patient_id = ss.patient_id
      LEFT JOIN rooms r ON r.room_id = ss.room_id
      LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
      LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
      LEFT JOIN ot_postop_recovery pr ON pr.schedule_id = ss.schedule_id
      LEFT JOIN employees rsp ON rsp.employee_id = pr.responsible_staff_id
      LEFT JOIN ot_postop_observations po ON po.schedule_id = ss.schedule_id
      LEFT JOIN ot_postop_transfers pt ON pt.schedule_id = ss.schedule_id
      WHERE ss.hospital_id = $1
        AND (ss.schedule_status = 'Completed' OR COALESCE(ir.is_finalized, FALSE) = TRUE)
      GROUP BY
        ss.schedule_id, so.order_id, sm.surgery_id, p.patient_id, r.room_id,
        surg.employee_id, ir.intraop_id, pr.recovery_id, rsp.employee_id
      ORDER BY COALESCE(ir.finalized_at, ss.actual_end_time, ss.scheduled_end_time) DESC
    `;

    const result = await pool.query(query, [hospitalId]);
    const filtered = result.rows.filter((row) => {
      if (recovery_status && row.recovery_status !== recovery_status) return false;
      if (search && String(search).trim()) {
        const t = String(search).trim().toLowerCase();
        const hay = `${row.patient_name} ${row.umr_no} ${row.surgery_name} ${row.recovery_location_text || ""} ${row.primary_surgeon_name || ""}`.toLowerCase();
        if (!hay.includes(t)) return false;
      }
      return true;
    });

    res.status(200).json({
      success: true,
      count: filtered.length,
      statuses: RECOVERY_STATUSES,
      data: filtered,
    });
  } catch (error) {
    console.error("Error in getPostopQueue:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET /api/ot-postop/locations - Existing hospital wards, rooms, and beds
export const getPostopLocations = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }
    const locations = await getExistingLocationMasters(pool, hospitalId);
    res.status(200).json({ success: true, data: locations });
  } catch (error) {
    console.error("Error in getPostopLocations:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET /api/ot-postop/workspace/:scheduleId
export const getPostopWorkspace = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const scheduleId = parseInt(req.params.scheduleId, 10);
    if (!hospitalId || Number.isNaN(scheduleId)) {
      return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
    }
    const data = await fetchPostopWorkspaceData(pool, hospitalId, scheduleId);
    if (!data) {
      return res.status(404).json({ success: false, message: "Surgery booking not found for this hospital" });
    }
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getPostopWorkspace:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// POST /api/ot-postop/workspace/:scheduleId/admit - Admit completed OT patient to PACU / Recovery
export const admitToRecoveryHandler = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const ssRes = await client.query(
      `SELECT * FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`,
      [scheduleId, hospitalId]
    );
    if (ssRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    if (!isClinicallyAuthorizedForPostop(req.user, ssRes.rows[0], null)) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Unauthorized: Only Doctors, Surgeons, Anaesthetists, Nursing/PACU Staff, or Clinical Admins may admit to recovery.",
      });
    }

    const rec = await admitPatientToRecovery(client, {
      hospitalId,
      scheduleId,
      userId,
      ...req.body,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Patient admitted to Post-Operative Recovery",
      data: rec,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in admitToRecoveryHandler:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// POST /api/ot-postop/workspace/:scheduleId/observations - Log PACU monitoring + mirror ipd_vitals / ipd_mar_administrations
export const addRecoveryObservationHandler = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const obs = await recordRecoveryObservation(client, {
      hospitalId,
      scheduleId,
      userId,
      payload: req.body,
    });
    await client.query("COMMIT");
    res.status(201).json({
      success: true,
      message: "Recovery monitoring observation logged",
      data: obs,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in addRecoveryObservationHandler:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// PATCH /api/ot-postop/workspace/:scheduleId/status - Controlled Recovery status transitions
export const updateRecoveryStatusHandler = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);
  const { recovery_status, reason, aldrete_discharge_score } = req.body;

  if (!hospitalId || Number.isNaN(scheduleId) || !recovery_status) {
    return res.status(400).json({ success: false, message: "hospital_id, scheduleId and recovery_status required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const [ssRes, recRes] = await Promise.all([
      client.query(`SELECT * FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`, [scheduleId, hospitalId]),
      client.query(`SELECT * FROM ot_postop_recovery WHERE schedule_id = $1 AND hospital_id = $2`, [scheduleId, hospitalId]),
    ]);
    if (ssRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    if (
      recovery_status === "Ready for Transfer" &&
      !isClinicallyAuthorizedForPostop(req.user, ssRes.rows[0], recRes.rows[0])
    ) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Unauthorized: Only authorized clinicians may mark patient Ready for Transfer.",
      });
    }

    const updated = await transitionRecoveryStatus(client, {
      hospitalId,
      scheduleId,
      nextStatus: recovery_status,
      userId,
      reason,
      aldreteScore: aldrete_discharge_score,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: `Recovery status transitioned to ${recovery_status}`,
      data: updated,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in updateRecoveryStatusHandler:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};

// POST /api/ot-postop/workspace/:scheduleId/transfer - Authorized Patient Transfer using existing IPD Locations & Bed Transfer
export const transferPostopPatientHandler = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const [ssRes, recRes] = await Promise.all([
      client.query(`SELECT * FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`, [scheduleId, hospitalId]),
      client.query(`SELECT * FROM ot_postop_recovery WHERE schedule_id = $1 AND hospital_id = $2`, [scheduleId, hospitalId]),
    ]);
    if (ssRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    if (!isClinicallyAuthorizedForPostop(req.user, ssRes.rows[0], recRes.rows[0])) {
      await client.query("ROLLBACK");
      return res.status(403).json({
        success: false,
        message: "Unauthorized: Non-clinical or unassigned users cannot execute post-operative patient transfers.",
      });
    }

    const transfer = await executePostopPatientTransfer(client, {
      hospitalId,
      scheduleId,
      userId,
      payload: req.body,
    });

    await client.query("COMMIT");
    res.status(201).json({
      success: true,
      message: `Patient transferred to ${transfer.to_location_text}`,
      data: transfer,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in transferPostopPatientHandler:", error);
    res.status(error.statusCode || 500).json({ success: false, message: error.message || "Internal server error" });
  } finally {
    client.release();
  }
};
