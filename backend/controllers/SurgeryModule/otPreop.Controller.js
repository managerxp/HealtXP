import pool from "../../config/database.js";
import path from "path";
import fs from "fs/promises";
import { fileURLToPath } from "url";
import {
  READINESS_STATUSES,
  ensureHospitalChecklistConfig,
  evaluatePreopReadiness,
  fetchPreopWorkspaceData,
  recordPreopAudit,
} from "../../services/SurgeryModule/otPreop.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const EMR_UPLOAD_DIR = path.join(__dirname, "../..", "uploads", "emr-documents");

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

const isClinicallyAuthorizedForEmergency = (req) => {
  if (req.user?.is_admin) return true;
  const role = String(req.user?.role || "").toLowerCase();
  return ["admin", "doctor", "surgeon", "anesthetist", "anaesthetist"].some((kw) => role.includes(kw));
};

// GET /api/ot-preop/bookings - List active surgery bookings with live Pre-Op readiness summary
export const getPreopQueue = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }

    await ensureHospitalChecklistConfig(pool, hospitalId);

    const { readiness_status, room_id, search } = req.query;

    const query = `
      WITH mandatory_cfg AS (
        SELECT COUNT(*)::int AS total_mandatory
        FROM ot_preop_checklist_config
        WHERE hospital_id = $1 AND is_active = TRUE AND is_mandatory = TRUE
      )
      SELECT
        ss.schedule_id,
        ss.order_id,
        ss.patient_id,
        ss.room_id,
        ss.scheduled_start_time,
        ss.scheduled_end_time,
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
        COALESCE(pa.readiness_status, 'Pending') AS readiness_status,
        COALESCE(pa.emergency_override, FALSE) AS emergency_override,
        pa.asa_grade,
        CONCAT(rev.first_name, ' ', rev.last_name) AS reviewed_by_name,
        mc.total_mandatory,
        COUNT(DISTINCT resp.config_id) FILTER (
          WHERE cfg.is_mandatory = TRUE AND cfg.is_active = TRUE
            AND resp.status IN ('Completed', 'Not Applicable')
        )::int AS completed_mandatory,
        COUNT(DISTINCT con.consent_id) FILTER (
          WHERE con.consent_status IN ('Obtained', 'Verified')
        )::int AS verified_consents_count
      FROM surgery_schedule ss
      CROSS JOIN mandatory_cfg mc
      LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
      LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
      JOIN patients p ON p.patient_id = ss.patient_id
      LEFT JOIN rooms r ON r.room_id = ss.room_id
      LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
      LEFT JOIN ot_preop_assessments pa ON pa.schedule_id = ss.schedule_id
      LEFT JOIN employees rev ON rev.employee_id = pa.reviewed_by
      LEFT JOIN ot_preop_checklist_responses resp ON resp.schedule_id = ss.schedule_id
      LEFT JOIN ot_preop_checklist_config cfg ON cfg.config_id = resp.config_id
      LEFT JOIN ot_preop_consents con ON con.schedule_id = ss.schedule_id
      WHERE ss.hospital_id = $1
        AND ss.schedule_status IN ('Scheduled', 'Confirmed', 'Rescheduled', 'Emergency Booking', 'In Progress')
      GROUP BY
        ss.schedule_id, so.order_id, sm.surgery_id, p.patient_id, r.room_id,
        surg.employee_id, pa.assessment_id, rev.employee_id, mc.total_mandatory
      ORDER BY ss.scheduled_start_time ASC
    `;

    const result = await pool.query(query, [hospitalId]);
    const filtered = result.rows.filter((row) => {
      if (readiness_status && row.readiness_status !== readiness_status) return false;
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
    console.error("Error in getPreopQueue:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// GET /api/ot-preop/workspace/:scheduleId
export const getPreopWorkspace = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    const scheduleId = parseInt(req.params.scheduleId, 10);
    if (!hospitalId || Number.isNaN(scheduleId)) {
      return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId are required" });
    }

    const data = await fetchPreopWorkspaceData(pool, hospitalId, scheduleId);
    if (!data) {
      return res.status(404).json({ success: false, message: "Surgery booking not found for this hospital" });
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("Error in getPreopWorkspace:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

// PUT /api/ot-preop/workspace/:scheduleId/assessment
export const upsertPreopAssessment = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const {
    fitness_clearance_id,
    medical_history,
    clinical_conditions,
    allergies,
    relevant_medications,
    vitals_snapshot,
    previous_anaesthesia_history,
    asa_grade,
    risk_assessment,
    risk_notes,
    fasting_status,
    npo_since,
    surgical_site,
    site_marked,
    readiness_status = "In Progress",
  } = req.body;

  if (!READINESS_STATUSES.includes(readiness_status)) {
    return res.status(400).json({
      success: false,
      message: `Invalid readiness_status. Allowed: ${READINESS_STATUSES.join(", ")}`,
    });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const schedRes = await client.query(
      `SELECT schedule_id, order_id, patient_id FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`,
      [scheduleId, hospitalId]
    );
    if (schedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    const sched = schedRes.rows[0];

    const prevRes = await client.query(
      `SELECT * FROM ot_preop_assessments WHERE schedule_id = $1 FOR UPDATE`,
      [scheduleId]
    );
    const prev = prevRes.rows[0] || null;

    // Enforce mandatory checklist completion before marking Ready (unless emergency override exists)
    if (readiness_status === "Ready") {
      const { summary } = await evaluatePreopReadiness(client, hospitalId, scheduleId);
      if (!summary.can_proceed_to_ot) {
        await client.query("ROLLBACK");
        return res.status(409).json({
          success: false,
          message: `Cannot mark Ready: ${summary.incomplete_mandatory_items.length} mandatory safety checklist item(s) remain incomplete.`,
          incomplete_items: summary.incomplete_mandatory_items,
        });
      }
    }

    const upsertRes = await client.query(
      `INSERT INTO ot_preop_assessments (
         hospital_id, schedule_id, order_id, patient_id, fitness_clearance_id,
         medical_history, clinical_conditions, allergies, relevant_medications,
         vitals_snapshot, previous_anaesthesia_history, asa_grade, risk_assessment,
         risk_notes, fasting_status, npo_since, surgical_site, site_marked,
         readiness_status, reviewed_by, reviewed_at, created_by, updated_by, updated_at
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,CURRENT_TIMESTAMP,$20,$20,CURRENT_TIMESTAMP
       )
       ON CONFLICT (schedule_id) DO UPDATE SET
         fitness_clearance_id = COALESCE(EXCLUDED.fitness_clearance_id, ot_preop_assessments.fitness_clearance_id),
         medical_history = EXCLUDED.medical_history,
         clinical_conditions = EXCLUDED.clinical_conditions,
         allergies = EXCLUDED.allergies,
         relevant_medications = EXCLUDED.relevant_medications,
         vitals_snapshot = EXCLUDED.vitals_snapshot,
         previous_anaesthesia_history = EXCLUDED.previous_anaesthesia_history,
         asa_grade = EXCLUDED.asa_grade,
         risk_assessment = EXCLUDED.risk_assessment,
         risk_notes = EXCLUDED.risk_notes,
         fasting_status = EXCLUDED.fasting_status,
         npo_since = EXCLUDED.npo_since,
         surgical_site = EXCLUDED.surgical_site,
         site_marked = EXCLUDED.site_marked,
         readiness_status = EXCLUDED.readiness_status,
         reviewed_by = EXCLUDED.reviewed_by,
         reviewed_at = CURRENT_TIMESTAMP,
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        hospitalId,
        scheduleId,
        sched.order_id,
        sched.patient_id,
        fitness_clearance_id || null,
        medical_history || null,
        JSON.stringify(clinical_conditions || {}),
        allergies || null,
        JSON.stringify(relevant_medications || []),
        JSON.stringify(vitals_snapshot || {}),
        previous_anaesthesia_history || null,
        asa_grade || null,
        risk_assessment || null,
        risk_notes || null,
        fasting_status || null,
        npo_since || null,
        surgical_site || null,
        Boolean(site_marked),
        readiness_status,
        userId,
      ]
    );

    await recordPreopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "ASSESSMENT",
      entityId: upsertRes.rows[0].assessment_id,
      action: prev ? "ASSESSMENT_UPDATED" : "ASSESSMENT_CREATED",
      previousValues: prev ? { readiness_status: prev.readiness_status, asa_grade: prev.asa_grade } : null,
      newValues: { readiness_status, asa_grade, risk_assessment, fasting_status },
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Pre-operative assessment saved",
      data: upsertRes.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in upsertPreopAssessment:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};

// POST /api/ot-preop/workspace/:scheduleId/consents - Record Consent & optionally upload to emr_documents
export const upsertPreopConsent = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }

  const {
    consent_type,
    consent_status = "Obtained",
    consented_at,
    responsible_clinician_id,
    emr_document_id,
    remarks,
  } = req.body;

  if (!["Surgical", "Anaesthesia", "Procedure-Specific"].includes(consent_type)) {
    return res.status(400).json({ success: false, message: "Invalid consent_type" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const schedRes = await client.query(
      `SELECT schedule_id, order_id, patient_id FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`,
      [scheduleId, hospitalId]
    );
    if (schedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    const sched = schedRes.rows[0];

    let resolvedDocId = emr_document_id ? parseInt(emr_document_id, 10) : null;
    let resolvedDocUrl = null;

    // Reuse existing emr_documents upload architecture if a signed consent file is uploaded
    if (req.file) {
      const allowedTypes = ["image/jpeg", "image/png", "image/gif", "application/pdf"];
      if (!allowedTypes.includes(req.file.mimetype)) {
        await client.query("ROLLBACK");
        return res.status(400).json({ success: false, message: "Only JPEG, PNG, GIF, or PDF consent files are allowed" });
      }
      await fs.mkdir(EMR_UPLOAD_DIR, { recursive: true });
      const safeName = `${sched.patient_id}_OT_CONSENT_${consent_type.replace(/\s+/g, "_")}_${Date.now()}_${req.file.originalname}`;
      await fs.writeFile(path.join(EMR_UPLOAD_DIR, safeName), req.file.buffer);
      resolvedDocUrl = `/uploads/emr-documents/${safeName}`;

      const docContent = [
        {
          filename: safeName,
          originalname: req.file.originalname,
          path: resolvedDocUrl,
          size: req.file.size,
          mimetype: req.file.mimetype,
        },
      ];

      const docRes = await client.query(
        `INSERT INTO emr_documents (hospital_id, patient_id, doc_type, doc_url, docs_content, uploaded_by)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING doc_id, doc_url`,
        [
          hospitalId,
          sched.patient_id,
          `OT ${consent_type} Consent`,
          resolvedDocUrl,
          JSON.stringify(docContent),
          userId,
        ]
      );
      resolvedDocId = docRes.rows[0].doc_id;
    } else if (resolvedDocId) {
      const docChk = await client.query(`SELECT doc_url FROM emr_documents WHERE doc_id = $1 AND patient_id = $2`, [
        resolvedDocId,
        sched.patient_id,
      ]);
      if (docChk.rows.length > 0) resolvedDocUrl = docChk.rows[0].doc_url;
    }

    const prevRes = await client.query(
      `SELECT * FROM ot_preop_consents WHERE schedule_id = $1 AND consent_type = $2`,
      [scheduleId, consent_type]
    );
    const prev = prevRes.rows[0] || null;

    const upsertRes = await client.query(
      `INSERT INTO ot_preop_consents (
         hospital_id, schedule_id, order_id, patient_id, consent_type,
         consent_status, consented_at, responsible_clinician_id,
         emr_document_id, document_url, remarks, created_by, updated_by, updated_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$12,CURRENT_TIMESTAMP)
       ON CONFLICT (schedule_id, consent_type) DO UPDATE SET
         consent_status = EXCLUDED.consent_status,
         consented_at = COALESCE(EXCLUDED.consented_at, ot_preop_consents.consented_at),
         responsible_clinician_id = COALESCE(EXCLUDED.responsible_clinician_id, ot_preop_consents.responsible_clinician_id),
         emr_document_id = COALESCE(EXCLUDED.emr_document_id, ot_preop_consents.emr_document_id),
         document_url = COALESCE(EXCLUDED.document_url, ot_preop_consents.document_url),
         remarks = EXCLUDED.remarks,
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [
        hospitalId,
        scheduleId,
        sched.order_id,
        sched.patient_id,
        consent_type,
        consent_status,
        consented_at || (["Obtained", "Verified"].includes(consent_status) ? new Date().toISOString() : null),
        responsible_clinician_id ? parseInt(responsible_clinician_id, 10) : userId,
        resolvedDocId,
        resolvedDocUrl,
        remarks || null,
        userId,
      ]
    );

    await recordPreopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "CONSENT",
      entityId: upsertRes.rows[0].consent_id,
      action: prev ? "CONSENT_UPDATED" : "CONSENT_RECORDED",
      previousValues: prev ? { consent_type: prev.consent_type, consent_status: prev.consent_status } : null,
      newValues: { consent_type, consent_status, emr_document_id: resolvedDocId },
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: `${consent_type} consent saved`,
      data: upsertRes.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in upsertPreopConsent:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};

// PUT /api/ot-preop/workspace/:scheduleId/investigations/review
export const reviewPreopInvestigation = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);

  const { order_source, source_order_id, review_status = "Reviewed - Clear", remarks } = req.body;
  if (!hospitalId || Number.isNaN(scheduleId) || !["LAB", "RADIOLOGY"].includes(order_source) || !source_order_id) {
    return res.status(400).json({ success: false, message: "Valid order_source (LAB/RADIOLOGY) and source_order_id required" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const schedRes = await client.query(
      `SELECT patient_id FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`,
      [scheduleId, hospitalId]
    );
    if (schedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Booking not found" });
    }

    const upsertRes = await client.query(
      `INSERT INTO ot_preop_investigation_reviews (
         hospital_id, schedule_id, patient_id, order_source, source_order_id, review_status, remarks, reviewed_by, reviewed_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,CURRENT_TIMESTAMP)
       ON CONFLICT (schedule_id, order_source, source_order_id) DO UPDATE SET
         review_status = EXCLUDED.review_status,
         remarks = EXCLUDED.remarks,
         reviewed_by = EXCLUDED.reviewed_by,
         reviewed_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [hospitalId, scheduleId, schedRes.rows[0].patient_id, order_source, parseInt(source_order_id, 10), review_status, remarks || null, userId]
    );

    await recordPreopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "INVESTIGATION_REVIEW",
      entityId: upsertRes.rows[0].review_id,
      action: "INVESTIGATION_REVIEWED",
      newValues: { order_source, source_order_id, review_status },
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({ success: true, message: "Investigation review recorded", data: upsertRes.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in reviewPreopInvestigation:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};

// PUT /api/ot-preop/workspace/:scheduleId/checklist/:configId
export const updatePreopChecklistItem = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const configId = parseInt(req.params.configId, 10);
  const userId = resolveUserId(req);
  const { status = "Completed", notes } = req.body;

  if (!hospitalId || Number.isNaN(scheduleId) || Number.isNaN(configId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id, scheduleId, and configId required" });
  }
  if (!["Pending", "Completed", "Not Applicable", "Flagged"].includes(status)) {
    return res.status(400).json({ success: false, message: "Invalid checklist status" });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const cfgRes = await client.query(
      `SELECT item_label FROM ot_preop_checklist_config WHERE config_id = $1 AND hospital_id = $2`,
      [configId, hospitalId]
    );
    if (cfgRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Checklist item not found" });
    }

    const prevRes = await client.query(
      `SELECT * FROM ot_preop_checklist_responses WHERE schedule_id = $1 AND config_id = $2`,
      [scheduleId, configId]
    );
    const prev = prevRes.rows[0] || null;

    const upsertRes = await client.query(
      `INSERT INTO ot_preop_checklist_responses (
         hospital_id, schedule_id, config_id, status, verified_by, verified_at, notes, updated_at
       ) VALUES ($1,$2,$3,$4,$5,CURRENT_TIMESTAMP,$6,CURRENT_TIMESTAMP)
       ON CONFLICT (schedule_id, config_id) DO UPDATE SET
         status = EXCLUDED.status,
         verified_by = EXCLUDED.verified_by,
         verified_at = CURRENT_TIMESTAMP,
         notes = EXCLUDED.notes,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [hospitalId, scheduleId, configId, status, userId, notes || null]
    );

    // Ensure assessment row exists in 'In Progress' if currently absent or 'Pending'
    const schedInfo = await client.query(`SELECT order_id, patient_id FROM surgery_schedule WHERE schedule_id = $1`, [scheduleId]);
    if (schedInfo.rows.length > 0) {
      await client.query(
        `INSERT INTO ot_preop_assessments (hospital_id, schedule_id, order_id, patient_id, readiness_status, created_by, updated_by)
         VALUES ($1,$2,$3,$4,'In Progress',$5,$5)
         ON CONFLICT (schedule_id) DO UPDATE SET
           readiness_status = CASE WHEN ot_preop_assessments.readiness_status = 'Pending' THEN 'In Progress' ELSE ot_preop_assessments.readiness_status END,
           updated_by = EXCLUDED.updated_by,
           updated_at = CURRENT_TIMESTAMP`,
        [hospitalId, scheduleId, schedInfo.rows[0].order_id, schedInfo.rows[0].patient_id, userId]
      );
    }

    await recordPreopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "CHECKLIST_ITEM",
      entityId: configId,
      action: "CHECKLIST_UPDATED",
      previousValues: prev ? { status: prev.status, label: cfgRes.rows[0].item_label } : { status: "Pending", label: cfgRes.rows[0].item_label },
      newValues: { status, label: cfgRes.rows[0].item_label, notes: notes || null },
      performedBy: userId,
    });

    await client.query("COMMIT");
    const readiness = await evaluatePreopReadiness(pool, hospitalId, scheduleId);
    res.status(200).json({
      success: true,
      message: "Checklist item updated",
      data: upsertRes.rows[0],
      readiness_summary: readiness.summary,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in updatePreopChecklistItem:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};

// POST /api/ot-preop/workspace/:scheduleId/emergency-override
export const authorizeEmergencyException = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const scheduleId = parseInt(req.params.scheduleId, 10);
  const userId = resolveUserId(req);
  const { reason } = req.body;

  if (!hospitalId || Number.isNaN(scheduleId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and scheduleId required" });
  }
  if (!isClinicallyAuthorizedForEmergency(req)) {
    return res.status(403).json({
      success: false,
      message: "Only clinically authorized Doctors / Surgeons / Anaesthetists / Admins may authorize an emergency checklist bypass.",
    });
  }
  if (!reason || String(reason).trim().length < 5) {
    return res.status(400).json({
      success: false,
      message: "A documented clinical justification is required for an Emergency Exception",
    });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const schedRes = await client.query(
      `SELECT schedule_id, order_id, patient_id FROM surgery_schedule WHERE schedule_id = $1 AND hospital_id = $2`,
      [scheduleId, hospitalId]
    );
    if (schedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Surgery booking not found" });
    }
    const sched = schedRes.rows[0];

    const upsertRes = await client.query(
      `INSERT INTO ot_preop_assessments (
         hospital_id, schedule_id, order_id, patient_id, readiness_status,
         emergency_override, emergency_override_reason, emergency_authorized_by, emergency_authorized_at,
         created_by, updated_by
       ) VALUES ($1,$2,$3,$4,'Requires Review',TRUE,$5,$6,CURRENT_TIMESTAMP,$6,$6)
       ON CONFLICT (schedule_id) DO UPDATE SET
         emergency_override = TRUE,
         emergency_override_reason = EXCLUDED.emergency_override_reason,
         emergency_authorized_by = EXCLUDED.emergency_authorized_by,
         emergency_authorized_at = CURRENT_TIMESTAMP,
         updated_by = EXCLUDED.updated_by,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`,
      [hospitalId, scheduleId, sched.order_id, sched.patient_id, String(reason).trim(), userId]
    );

    await recordPreopAudit(client, {
      hospitalId,
      scheduleId,
      entityType: "EMERGENCY_EXCEPTION",
      entityId: upsertRes.rows[0].assessment_id,
      action: "EMERGENCY_EXCEPTION_AUTHORIZED",
      newValues: { emergency_override: true, authorized_by: userId },
      reason: String(reason).trim(),
      performedBy: userId,
    });

    await client.query("COMMIT");
    res.status(200).json({
      success: true,
      message: "Emergency safety checklist exception documented and authorized",
      data: upsertRes.rows[0],
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error in authorizeEmergencyException:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  } finally {
    client.release();
  }
};

// Configurable Checklist Template APIs
export const getChecklistConfig = async (req, res) => {
  try {
    const hospitalId = resolveHospitalId(req);
    if (!hospitalId) {
      return res.status(400).json({ success: false, message: "hospital_id is required" });
    }
    await ensureHospitalChecklistConfig(pool, hospitalId);
    const result = await pool.query(
      `SELECT * FROM ot_preop_checklist_config WHERE hospital_id = $1 ORDER BY sort_order ASC, config_id ASC`,
      [hospitalId]
    );
    res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error in getChecklistConfig:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

export const createChecklistConfigItem = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const { item_label, category = "General", is_mandatory = true, sort_order = 100 } = req.body;
  if (!hospitalId || !item_label || !String(item_label).trim()) {
    return res.status(400).json({ success: false, message: "hospital_id and item_label are required" });
  }
  const itemKey = String(item_label).trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 50) + "_" + Date.now().toString().slice(-4);
  try {
    const ins = await pool.query(
      `INSERT INTO ot_preop_checklist_config (hospital_id, item_key, item_label, category, is_mandatory, sort_order, is_active, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,TRUE,$7) RETURNING *`,
      [hospitalId, itemKey, String(item_label).trim(), category, Boolean(is_mandatory), parseInt(sort_order, 10) || 100, resolveUserId(req)]
    );
    res.status(201).json({ success: true, data: ins.rows[0] });
  } catch (error) {
    console.error("Error in createChecklistConfigItem:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};

export const updateChecklistConfigItem = async (req, res) => {
  const hospitalId = resolveHospitalId(req);
  const configId = parseInt(req.params.configId, 10);
  const { item_label, category, is_mandatory, is_active, sort_order } = req.body;
  if (!hospitalId || Number.isNaN(configId)) {
    return res.status(400).json({ success: false, message: "Valid hospital_id and configId required" });
  }
  try {
    const upd = await pool.query(
      `UPDATE ot_preop_checklist_config
       SET item_label = COALESCE($1, item_label),
           category = COALESCE($2, category),
           is_mandatory = COALESCE($3, is_mandatory),
           is_active = COALESCE($4, is_active),
           sort_order = COALESCE($5, sort_order)
       WHERE config_id = $6 AND hospital_id = $7
       RETURNING *`,
      [item_label || null, category || null, is_mandatory, is_active, sort_order, configId, hospitalId]
    );
    if (upd.rows.length === 0) return res.status(404).json({ success: false, message: "Config item not found" });
    res.status(200).json({ success: true, data: upd.rows[0] });
  } catch (error) {
    console.error("Error in updateChecklistConfigItem:", error);
    res.status(500).json({ success: false, message: "Internal server error", error: error.message });
  }
};
