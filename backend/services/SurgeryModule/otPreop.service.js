/**
 * Pre-Operative Management Service
 * Links OT surgery bookings with existing patient clinical history, vitals,
 * medications, lab/radiology investigations, EMR consent documents,
 * configurable pre-op safety checklists, and emergency exception authorization.
 */

export const DEFAULT_PREOP_CHECKLIST_ITEMS = [
  { item_key: "patient_identity", item_label: "Patient identity verification (Name, UMR No, Band)", category: "Verification", is_mandatory: true, sort_order: 1 },
  { item_key: "procedure_confirmation", item_label: "Procedure confirmation against Surgery Order & Schedule", category: "Verification", is_mandatory: true, sort_order: 2 },
  { item_key: "surgical_site", item_label: "Surgical site confirmation & marking verified", category: "Verification", is_mandatory: true, sort_order: 3 },
  { item_key: "consent_verification", item_label: "Signed Surgical & Anaesthesia consents verified", category: "Consent", is_mandatory: true, sort_order: 4 },
  { item_key: "investigation_review", item_label: "Pre-op Laboratory & Radiology investigations reviewed", category: "Diagnostics", is_mandatory: true, sort_order: 5 },
  { item_key: "allergies", item_label: "Known drug/latex/food allergies verified", category: "Clinical", is_mandatory: true, sort_order: 6 },
  { item_key: "fasting_status", item_label: "Fasting status (NPO) confirmed", category: "Preparation", is_mandatory: true, sort_order: 7 },
  { item_key: "medication_review", item_label: "Current medications & pre-op drug hold/administration reviewed", category: "Clinical", is_mandatory: true, sort_order: 8 },
  { item_key: "anaesthesia_assessment", item_label: "Anaesthesia assessment & ASA risk classification completed", category: "Anaesthesia", is_mandatory: true, sort_order: 9 },
];

export const READINESS_STATUSES = [
  "Pending",
  "In Progress",
  "Ready",
  "Not Ready",
  "Requires Review",
];

/**
 * Ensure configurable hospital checklist items exist (system config metadata only; no dummy patient data).
 */
export async function ensureHospitalChecklistConfig(db, hospitalId) {
  const existing = await db.query(
    `SELECT COUNT(*)::int AS cnt FROM ot_preop_checklist_config WHERE hospital_id = $1`,
    [hospitalId]
  );
  if (existing.rows[0].cnt === 0) {
    for (const item of DEFAULT_PREOP_CHECKLIST_ITEMS) {
      await db.query(
        `INSERT INTO ot_preop_checklist_config (
           hospital_id, item_key, item_label, category, is_mandatory, sort_order, is_active
         ) VALUES ($1,$2,$3,$4,$5,$6,TRUE)
         ON CONFLICT (hospital_id, item_key) DO NOTHING`,
        [hospitalId, item.item_key, item.item_label, item.category, item.is_mandatory, item.sort_order]
      );
    }
  }
}

/**
 * Append immutable audit log entry for any Pre-Op change.
 */
export async function recordPreopAudit(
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
    `INSERT INTO ot_preop_audit_logs (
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
 * Evaluate mandatory safety checklist completion, consent verification,
 * and emergency override authorization for a surgery booking.
 */
export async function evaluatePreopReadiness(db, hospitalId, scheduleId) {
  await ensureHospitalChecklistConfig(db, hospitalId);

  const [configRes, respRes, assessRes, consentRes] = await Promise.all([
    db.query(
      `SELECT * FROM ot_preop_checklist_config
       WHERE hospital_id = $1 AND is_active = TRUE
       ORDER BY sort_order ASC, config_id ASC`,
      [hospitalId]
    ),
    db.query(
      `SELECT r.*, CONCAT(e.first_name, ' ', e.last_name) AS verified_by_name
       FROM ot_preop_checklist_responses r
       LEFT JOIN employees e ON e.employee_id = r.verified_by
       WHERE r.hospital_id = $1 AND r.schedule_id = $2`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT a.*,
              CONCAT(ea.first_name, ' ', ea.last_name) AS emergency_authorized_by_name,
              CONCAT(er.first_name, ' ', er.last_name) AS reviewed_by_name
       FROM ot_preop_assessments a
       LEFT JOIN employees ea ON ea.employee_id = a.emergency_authorized_by
       LEFT JOIN employees er ON er.employee_id = a.reviewed_by
       WHERE a.hospital_id = $1 AND a.schedule_id = $2`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT c.*, CONCAT(ec.first_name, ' ', ec.last_name) AS clinician_name
       FROM ot_preop_consents c
       LEFT JOIN employees ec ON ec.employee_id = c.responsible_clinician_id
       WHERE c.hospital_id = $1 AND c.schedule_id = $2`,
      [hospitalId, scheduleId]
    ),
  ]);

  const respMap = new Map(respRes.rows.map((r) => [r.config_id, r]));
  const checklist = configRes.rows.map((cfg) => {
    const resp = respMap.get(cfg.config_id);
    return {
      config_id: cfg.config_id,
      item_key: cfg.item_key,
      item_label: cfg.item_label,
      category: cfg.category,
      is_mandatory: cfg.is_mandatory,
      sort_order: cfg.sort_order,
      response_id: resp?.response_id || null,
      status: resp?.status || "Pending",
      verified_by: resp?.verified_by || null,
      verified_by_name: resp?.verified_by_name?.trim() || null,
      verified_at: resp?.verified_at || null,
      notes: resp?.notes || null,
    };
  });

  const mandatoryItems = checklist.filter((i) => i.is_mandatory);
  const completedMandatory = mandatoryItems.filter((i) => ["Completed", "Not Applicable"].includes(i.status));
  const incompleteMandatory = mandatoryItems.filter((i) => !["Completed", "Not Applicable"].includes(i.status));

  const consentsByType = new Map(consentRes.rows.map((c) => [c.consent_type, c]));
  const requiredConsentTypes = ["Surgical", "Anaesthesia"];
  const pendingConsents = requiredConsentTypes.filter((t) => {
    const c = consentsByType.get(t);
    return !c || !["Obtained", "Verified"].includes(c.consent_status);
  });

  const assessment = assessRes.rows[0] || null;
  const hasEmergencyOverride = Boolean(
    assessment?.emergency_override && assessment?.emergency_authorized_by && assessment?.emergency_override_reason
  );
  const checklistComplete = incompleteMandatory.length === 0;
  const consentsComplete = pendingConsents.length === 0;
  const canProceedRoutine = checklistComplete;
  const canProceedToOt = canProceedRoutine || hasEmergencyOverride;

  return {
    checklist,
    assessment,
    consents: consentRes.rows,
    summary: {
      total_checklist: checklist.length,
      mandatory_total: mandatoryItems.length,
      mandatory_completed: completedMandatory.length,
      checklist_complete: checklistComplete,
      incomplete_mandatory_items: incompleteMandatory.map((i) => ({
        config_id: i.config_id,
        item_key: i.item_key,
        item_label: i.item_label,
        status: i.status,
      })),
      consents_complete: consentsComplete,
      pending_consents: pendingConsents,
      readiness_status: assessment?.readiness_status || "Pending",
      has_emergency_override: hasEmergencyOverride,
      can_proceed_routine: canProceedRoutine,
      can_proceed_to_ot: canProceedToOt,
    },
  };
}

/**
 * Safety gate: Prevents routine surgeries from starting (In Progress) with incomplete mandatory checklist.
 * Allows controlled emergency exception if clinically authorized with documented justification.
 */
export async function enforcePreopGateBeforeSurgery(db, hospitalId, scheduleId) {
  const { summary } = await evaluatePreopReadiness(db, hospitalId, scheduleId);
  if (!summary.can_proceed_to_ot) {
    const missingNames = summary.incomplete_mandatory_items.map((i) => i.item_label).join("; ");
    const err = new Error(
      `Routine surgery blocked: Incomplete mandatory Pre-Op safety checklist item(s): ${missingNames}. Complete checklist or authorize a documented Emergency Exception.`
    );
    err.statusCode = 409;
    err.incomplete_items = summary.incomplete_mandatory_items;
    throw err;
  }
  return summary;
}

/**
 * Assemble complete Pre-Operative workspace reusing existing patient clinical data,
 * vitals, medications, clearances, EMR documents, lab/radiology orders & results.
 */
export async function fetchPreopWorkspaceData(db, hospitalId, scheduleId) {
  const bookingRes = await db.query(
    `SELECT
       ss.*,
       so.surgery_id, so.admission_id, so.visit_id, so.casesheet_id, so.encounter_type, so.priority,
       sm.surgery_name, sm.surgery_code, sm.specialty, sm.risk_level, sm.surgery_type,
       p.umr_no, p.first_name, p.last_name,
       CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
       p.age AS patient_age, p.gender AS patient_gender, p.blood_group, p.allergies AS patient_allergies,
       p.date_of_birth,
       adm.admission_number, adm.admission_type, adm.diagnosis AS admission_diagnosis, b.bed_number,
       ov.visit_date, ov.visit_type, ov.cheif_complaint AS opd_chief_complaint, ov.diagnosis AS opd_diagnosis,
       cs.chief_complaint AS cs_chief_complaint, cs.daiagnosis AS cs_diagnosis,
       r.room_name, r.room_code, COALESCE(otc.ot_type, 'General') AS ot_type,
       CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
       CONCAT(anes.first_name, ' ', anes.last_name) AS anesthetist_name
     FROM surgery_schedule ss
     LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
     JOIN patients p ON p.patient_id = ss.patient_id
     LEFT JOIN admissions adm ON adm.admission_id = so.admission_id
     LEFT JOIN beds b ON b.bed_id = adm.bed_id
     LEFT JOIN opd_visits ov ON ov.visit_id = so.visit_id
     LEFT JOIN casesheets cs ON cs.casesheet_id = so.casesheet_id
     LEFT JOIN rooms r ON r.room_id = ss.room_id
     LEFT JOIN ot_room_configurations otc ON otc.room_id = r.room_id
     LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
     LEFT JOIN employees anes ON anes.employee_id = ss.anesthetist_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
    [scheduleId, hospitalId]
  );

  if (bookingRes.rows.length === 0) return null;
  const booking = bookingRes.rows[0];
  const patientId = booking.patient_id;

  const [
    readinessData,
    fitnessRes,
    clearanceRes,
    preSurgVitalsRes,
    ipdVitalsRes,
    opdVitalsRes,
    prescriptionsRes,
    medsRes,
    emrDocsRes,
    labOrdersRes,
    radOrdersRes,
    auditRes,
  ] = await Promise.all([
    evaluatePreopReadiness(db, hospitalId, scheduleId),
    db.query(
      `SELECT * FROM fitness_clearance_master
       WHERE patient_id = $1
       ORDER BY CASE WHEN surgery_order_id = $2 THEN 0 ELSE 1 END, created_at DESC
       LIMIT 3`,
      [patientId, booking.order_id || -1]
    ),
    db.query(
      `SELECT * FROM surgery_clearance
       WHERE patient_id = $1 AND ($2::int IS NULL OR order_id = $2)
       ORDER BY created_at DESC`,
      [patientId, booking.order_id || null]
    ),
    db.query(
      `SELECT * FROM pre_surgery_vitals
       WHERE patient_id = $1 AND ($2::int IS NULL OR order_id = $2)
       ORDER BY recorded_at DESC LIMIT 3`,
      [patientId, booking.order_id || null]
    ),
    db.query(
      `SELECT * FROM ipd_vitals WHERE patient_id = $1 AND hospital_id = $2 ORDER BY recorded_at DESC LIMIT 5`,
      [patientId, hospitalId]
    ),
    db.query(
      `SELECT * FROM opd_vitals WHERE patient_id = $1 AND hospital_id = $2 ORDER BY created_at DESC LIMIT 5`,
      [patientId, hospitalId]
    ),
    db.query(
      `SELECT prescription_id, visit_id, prescribed_by, prescription_date, examinations, medicine, instructions
       FROM prescriptions
       WHERE hospital_id = $1 AND (umr_no = $2 OR ($3::varchar IS NOT NULL AND visit_id = $3))
       ORDER BY prescription_date DESC LIMIT 10`,
      [hospitalId, booking.umr_no || "", booking.visit_id || null]
    ),
    db.query(
      `SELECT m.* FROM medications m
       JOIN casesheets c ON c.casesheet_id = m.casesheet_id
       WHERE c.patient_id = $1
       ORDER BY m.created_at DESC LIMIT 20`,
      [patientId]
    ),
    db.query(
      `SELECT doc_id, patient_id, doc_type, doc_url, docs_content, uploaded_at, uploaded_by
       FROM emr_documents
       WHERE patient_id = $1
       ORDER BY uploaded_at DESC LIMIT 25`,
      [patientId]
    ),
    // Existing Lab Orders + Results + Interpretation + Pre-Op Review status (NO duplicate orders created)
    db.query(
      `SELECT
         io.order_id, io.test_id, io.test_type, io.test_name, io.priority, io.status,
         io.result_text, io.result_file_url, io.completed_at, io.created_at,
         ltre.result_id, ltre.result_data, ltre.ranges_data, ltre.result_url, ltre.is_interpretation_done,
         lri.status AS interpretation_status, lri.is_verified, lri.interpretation_data,
         rev.review_status, rev.remarks AS review_remarks, rev.reviewed_at,
         CONCAT(er.first_name, ' ', er.last_name) AS reviewed_by_name
       FROM investigation_orders io
       LEFT JOIN lab_test_result_entry ltre ON ltre.test_order_id = io.order_id
       LEFT JOIN lab_result_interpretation lri ON lri.result_id = ltre.result_id
       LEFT JOIN ot_preop_investigation_reviews rev
         ON rev.schedule_id = $2 AND rev.order_source = 'LAB' AND rev.source_order_id = io.order_id
       LEFT JOIN employees er ON er.employee_id = rev.reviewed_by
       WHERE io.hospital_id = $1 AND io.patient_id = $3
       ORDER BY io.created_at DESC LIMIT 25`,
      [hospitalId, scheduleId, patientId]
    ),
    // Existing Radiology Orders + Interpretation + Pre-Op Review status
    db.query(
      `SELECT
         ro.order_id, ro.radiology_id, ro.order_status, ro.notes, ro.ordered_date,
         rm.radiology_name, rm.modality,
         ri.interpretation_id, ri.status AS interpretation_status, ri.interpretation, ri.verified_at,
         rev.review_status, rev.remarks AS review_remarks, rev.reviewed_at,
         CONCAT(er.first_name, ' ', er.last_name) AS reviewed_by_name
       FROM radiology_orders ro
       LEFT JOIN radiology_master rm ON rm.radiology_id = ro.radiology_id
       LEFT JOIN radiology_interpretation ri ON ri.order_id = ro.order_id
       LEFT JOIN ot_preop_investigation_reviews rev
         ON rev.schedule_id = $2 AND rev.order_source = 'RADIOLOGY' AND rev.source_order_id = ro.order_id
       LEFT JOIN employees er ON er.employee_id = rev.reviewed_by
       WHERE ro.hospital_id = $1 AND ro.patient_id = $3
       ORDER BY ro.ordered_date DESC LIMIT 25`,
      [hospitalId, scheduleId, patientId]
    ),
    db.query(
      `SELECT l.*, CONCAT(e.first_name, ' ', e.last_name) AS performed_by_name
       FROM ot_preop_audit_logs l
       LEFT JOIN employees e ON e.employee_id = l.performed_by
       WHERE l.hospital_id = $1 AND l.schedule_id = $2
       ORDER BY l.performed_at DESC, l.audit_id DESC
       LIMIT 50`,
      [hospitalId, scheduleId]
    ),
  ]);

  return {
    patient_verification: {
      schedule_id: booking.schedule_id,
      order_id: booking.order_id,
      patient_id: booking.patient_id,
      patient_name: booking.patient_name,
      umr_no: booking.umr_no,
      age: booking.patient_age,
      gender: booking.patient_gender,
      blood_group: booking.blood_group,
      encounter_type: booking.encounter_type,
      admission_id: booking.admission_id,
      admission_number: booking.admission_number,
      bed_number: booking.bed_number,
      visit_id: booking.visit_id,
      casesheet_id: booking.casesheet_id,
      surgery_id: booking.surgery_id,
      surgery_name: booking.surgery_name,
      surgery_code: booking.surgery_code,
      specialty: booking.specialty,
      room_id: booking.room_id,
      room_name: booking.room_name,
      room_code: booking.room_code,
      ot_type: booking.ot_type,
      primary_surgeon_id: booking.primary_surgeon_id,
      primary_surgeon_name: booking.primary_surgeon_name,
      anesthetist_id: booking.anesthetist_id,
      anesthetist_name: booking.anesthetist_name,
      scheduled_start_time: booking.scheduled_start_time,
      scheduled_end_time: booking.scheduled_end_time,
      schedule_status: booking.schedule_status,
      is_emergency: booking.is_emergency,
    },
    existing_clinical: {
      patient_allergies: booking.patient_allergies || null,
      diagnosis_notes: booking.admission_diagnosis || booking.opd_diagnosis || booking.cs_diagnosis || null,
      fitness_clearances: fitnessRes.rows,
      surgery_clearances: clearanceRes.rows,
      pre_surgery_vitals: preSurgVitalsRes.rows,
      ipd_vitals: ipdVitalsRes.rows,
      opd_vitals: opdVitalsRes.rows,
      prescriptions: prescriptionsRes.rows,
      medications: medsRes.rows,
      emr_documents: emrDocsRes.rows,
    },
    assessment: readinessData.assessment,
    consents: readinessData.consents,
    investigations: {
      lab_orders: labOrdersRes.rows,
      radiology_orders: radOrdersRes.rows,
    },
    checklist: readinessData.checklist,
    readiness_summary: readinessData.summary,
    audit_logs: auditRes.rows,
  };
}
