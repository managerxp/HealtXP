/**
 * Stage 8: Post-Operative Recovery & Patient Transfer Service
 * Integrates completed OT surgeries with PACU recovery admission, structured monitoring
 * (mirroring vitals to `ipd_vitals` and meds to `ipd_mar_administrations`),
 * controlled recovery statuses, existing Ward/Room/Bed masters,
 * atomic IPD bed transfers (`ipd_bed_transfers` + `bed_allocations` + `beds` + `admissions`),
 * unauthorized transfer prevention, and complete longitudinal Patient Journey timeline.
 */

export const RECOVERY_STATUSES = [
  "Awaiting Recovery",
  "In Recovery",
  "Under Observation",
  "Ready for Transfer",
  "Transferred",
];

export const ALLOWED_RECOVERY_TRANSITIONS = {
  "Awaiting Recovery": ["In Recovery"],
  "In Recovery": ["Under Observation", "Ready for Transfer"],
  "Under Observation": ["In Recovery", "Ready for Transfer"],
  "Ready for Transfer": ["Under Observation", "Transferred"],
  Transferred: [],
};

/**
 * Role/Assignment Authorization Guard:
 * Prevents unauthorized users from finalizing Ready for Transfer or executing Patient Transfers.
 */
export function isClinicallyAuthorizedForPostop(user, booking = null, recovery = null) {
  if (user?.is_admin) return true;
  const role = String(user?.role || "").toLowerCase();
  if (
    ["admin", "doctor", "surgeon", "anesthetist", "anaesthetist", "nurse", "pacu", "icu"].some((kw) =>
      role.includes(kw)
    )
  ) {
    return true;
  }
  const uid = parseInt(user?.employee_id ?? user?.id, 10);
  if (!Number.isInteger(uid) || uid <= 0) return false;
  return [
    booking?.primary_surgeon_id,
    booking?.anesthetist_id,
    recovery?.responsible_staff_id,
  ]
    .filter(Boolean)
    .map(Number)
    .includes(uid);
}

/**
 * Record audit trail entry for Stage 8 recovery & transfer actions.
 */
export async function recordPostopAudit(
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
    `INSERT INTO ot_postop_audit_logs (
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
 * Fetch existing Hospital Location Masters (Wards, Rooms, Beds) without duplicating location tables.
 */
export async function getExistingLocationMasters(db, hospitalId) {
  const [wardsRes, roomsRes, bedsRes] = await Promise.all([
    db.query(
      `SELECT w.ward_id, w.ward_name, w.ward_code, w.floor_id, w.capacity, w.status,
              f.floor_name, f.floor_code, b.building_name
       FROM wards w
       JOIN floors f ON f.floor_id = w.floor_id
       JOIN buildings b ON b.building_id = f.building_id
       WHERE b.hospital_id = $1 AND LOWER(COALESCE(w.status, 'Active')) = 'active'
       ORDER BY w.ward_name ASC`,
      [hospitalId]
    ),
    db.query(
      `SELECT r.room_id, r.room_name, r.room_code, r.room_type, r.ward_code, r.floor_code, r.status,
              f.floor_name, b.building_name
       FROM rooms r
       JOIN floors f ON f.floor_code = r.floor_code
       JOIN buildings b ON b.building_id = f.building_id
       WHERE b.hospital_id = $1 AND LOWER(COALESCE(r.status, 'Active')) = 'active'
       ORDER BY r.room_name ASC`,
      [hospitalId]
    ),
    db.query(
      `SELECT bd.bed_id, bd.bed_number, bd.ward_code, bd.room_code, bd.bed_type, bd.status,
              bd.is_occupied, bd.is_active, w.ward_id, w.ward_name, r.room_id, r.room_name
       FROM beds bd
       LEFT JOIN wards w ON w.ward_code = bd.ward_code
       LEFT JOIN rooms r ON r.room_code = bd.room_code
       WHERE bd.hospital_id = $1 AND COALESCE(bd.is_active, TRUE) = TRUE
       ORDER BY bd.bed_number ASC`,
      [hospitalId]
    ),
  ]);

  return {
    wards: wardsRes.rows,
    rooms: roomsRes.rows,
    beds: bedsRes.rows,
  };
}

/**
 * Resolve linked admission_id from surgery order or active IPD admission for patient.
 */
async function resolveAdmissionId(db, hospitalId, orderId, patientId) {
  if (orderId) {
    const oRes = await db.query(`SELECT admission_id FROM surgery_orders WHERE order_id = $1`, [orderId]);
    if (oRes.rows[0]?.admission_id) return oRes.rows[0].admission_id;
  }
  const admRes = await db.query(
    `SELECT admission_id
     FROM admissions
     WHERE hospital_id = $1 AND patient_id = $2 AND status = 'admitted' AND discharge_time IS NULL
     ORDER BY admission_time DESC NULLS LAST, admission_id DESC
     LIMIT 1`,
    [hospitalId, patientId]
  );
  return admRes.rows[0]?.admission_id || null;
}

/**
 * Ensure completed surgery has an initialized post-op recovery record shell if already completed.
 */
export async function ensureRecoveryShell(db, hospitalId, scheduleId, userId = null) {
  const existing = await db.query(
    `SELECT * FROM ot_postop_recovery WHERE hospital_id = $1 AND schedule_id = $2`,
    [hospitalId, scheduleId]
  );
  if (existing.rows.length > 0) return existing.rows[0];

  const schedRes = await db.query(
    `SELECT ss.*, ir.is_finalized, ir.post_op_destination
     FROM surgery_schedule ss
     LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
    [scheduleId, hospitalId]
  );
  if (schedRes.rows.length === 0) return null;
  const ss = schedRes.rows[0];
  if (ss.schedule_status !== "Completed" && !ss.is_finalized) {
    const err = new Error("Post-operative recovery is only available after surgery completion/finalization");
    err.statusCode = 409;
    throw err;
  }

  const admissionId = await resolveAdmissionId(db, hospitalId, ss.order_id, ss.patient_id);

  const insRes = await db.query(
    `INSERT INTO ot_postop_recovery (
       hospital_id, schedule_id, order_id, patient_id, admission_id, ot_room_id,
       recovery_location_text, recovery_status, created_by, updated_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,'Awaiting Recovery',$8,$8)
     ON CONFLICT (schedule_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      hospitalId,
      scheduleId,
      ss.order_id || null,
      ss.patient_id,
      admissionId,
      ss.room_id || null,
      ss.post_op_destination || "PACU / Recovery Room",
      userId,
    ]
  );
  return insRes.rows[0];
}

/**
 * Admit patient into Recovery / PACU after completed surgery.
 */
export async function admitPatientToRecovery(
  client,
  {
    hospitalId,
    scheduleId,
    userId,
    recovery_room_id = null,
    recovery_ward_id = null,
    recovery_bed_id = null,
    recovery_location_text = null,
    arrival_time = null,
    responsible_staff_id = null,
    handover_summary = null,
  }
) {
  const schedRes = await client.query(
    `SELECT ss.*, r.room_name AS ot_room_name, r.room_code AS ot_room_code, ir.is_finalized
     FROM surgery_schedule ss
     LEFT JOIN rooms r ON r.room_id = ss.room_id
     LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
    [scheduleId, hospitalId]
  );
  if (schedRes.rows.length === 0) {
    const err = new Error("Surgery booking not found");
    err.statusCode = 404;
    throw err;
  }
  const ss = schedRes.rows[0];
  if (ss.schedule_status !== "Completed" && !ss.is_finalized) {
    const err = new Error("Surgery must be completed before admitting patient to Recovery/PACU");
    err.statusCode = 409;
    throw err;
  }

  const shell = await ensureRecoveryShell(client, hospitalId, scheduleId, userId);
  if (shell.recovery_status === "Transferred") {
    const err = new Error("Patient has already been transferred out of Recovery");
    err.statusCode = 409;
    throw err;
  }

  // Derive location label from existing room / ward / bed masters if provided
  let derivedLoc = recovery_location_text ? String(recovery_location_text).trim() : "";
  if (!derivedLoc) {
    const parts = [];
    if (recovery_ward_id) {
      const wRes = await client.query(`SELECT ward_name FROM wards WHERE ward_id = $1`, [recovery_ward_id]);
      if (wRes.rows[0]) parts.push(`Ward: ${wRes.rows[0].ward_name}`);
    }
    if (recovery_room_id) {
      const rRes = await client.query(`SELECT room_name, room_code FROM rooms WHERE room_id = $1`, [recovery_room_id]);
      if (rRes.rows[0]) parts.push(`${rRes.rows[0].room_name} (${rRes.rows[0].room_code || recovery_room_id})`);
    }
    if (recovery_bed_id) {
      const bRes = await client.query(`SELECT bed_number FROM beds WHERE bed_id = $1`, [recovery_bed_id]);
      if (bRes.rows[0]) parts.push(`Bed ${bRes.rows[0].bed_number}`);
    }
    derivedLoc = parts.join(" / ") || shell.recovery_location_text || "PACU / Recovery Room";
  }

  const effectiveArrival = arrival_time || shell.arrival_time || new Date().toISOString();
  const nextStatus = shell.recovery_status === "Awaiting Recovery" ? "In Recovery" : shell.recovery_status;

  const updRes = await client.query(
    `UPDATE ot_postop_recovery
     SET recovery_room_id = COALESCE($1, recovery_room_id),
         recovery_ward_id = COALESCE($2, recovery_ward_id),
         recovery_bed_id = COALESCE($3, recovery_bed_id),
         recovery_location_text = $4,
         arrival_time = $5,
         responsible_staff_id = COALESCE($6, responsible_staff_id, $7),
         recovery_status = $8,
         handover_summary = COALESCE($9, handover_summary),
         updated_by = $7,
         updated_at = CURRENT_TIMESTAMP
     WHERE hospital_id = $10 AND schedule_id = $11
     RETURNING *`,
    [
      recovery_room_id ? parseInt(recovery_room_id, 10) : null,
      recovery_ward_id ? parseInt(recovery_ward_id, 10) : null,
      recovery_bed_id ? parseInt(recovery_bed_id, 10) : null,
      derivedLoc,
      effectiveArrival,
      responsible_staff_id ? parseInt(responsible_staff_id, 10) : null,
      userId,
      nextStatus,
      handover_summary || null,
      hospitalId,
      scheduleId,
    ]
  );

  await recordPostopAudit(client, {
    hospitalId,
    scheduleId,
    entityType: "RECOVERY_ADMISSION",
    entityId: updRes.rows[0].recovery_id,
    action: "RECOVERY_ADMITTED",
    previousValues: { recovery_status: shell.recovery_status },
    newValues: {
      recovery_status: nextStatus,
      recovery_location_text: derivedLoc,
      arrival_time: effectiveArrival,
    },
    performedBy: userId,
  });

  return updRes.rows[0];
}

/**
 * Record structured Post-Op Recovery observation & mirror vitals/meds into `ipd_vitals` & `ipd_mar_administrations`.
 */
export async function recordRecoveryObservation(client, { hospitalId, scheduleId, userId, payload }) {
  const rec = await ensureRecoveryShell(client, hospitalId, scheduleId, userId);
  if (!rec) {
    const err = new Error("Recovery record not found");
    err.statusCode = 404;
    throw err;
  }
  if (rec.recovery_status === "Awaiting Recovery") {
    const err = new Error("Record Recovery Arrival / Admission before logging PACU monitoring observations");
    err.statusCode = 409;
    throw err;
  }
  if (rec.recovery_status === "Transferred") {
    const err = new Error("Patient has already been transferred out of Recovery");
    err.statusCode = 409;
    throw err;
  }

  const {
    observed_at,
    consciousness_level,
    pain_score,
    temperature,
    bp_systolic,
    bp_diastolic,
    pulse_rate,
    respiratory_rate,
    spo2,
    anaesthesia_recovery_status,
    aldrete_score,
    clinical_observations,
    medications_administered = [],
    recovery_notes,
  } = payload;

  const obsTime = observed_at || new Date().toISOString();
  let ipdVitalId = null;

  const hasVitals = [temperature, bp_systolic, bp_diastolic, pulse_rate, respiratory_rate, spo2, pain_score].some(
    (v) => v !== undefined && v !== null && v !== ""
  );

  // Reuse existing IPD vitals & MAR clinical records if patient has an admission
  if (rec.admission_id && hasVitals) {
    const vRes = await client.query(
      `INSERT INTO ipd_vitals (
         hospital_id, admission_id, patient_id, recorded_at,
         temperature, blood_pressure_systolic, blood_pressure_diastolic,
         pulse_rate, respiratory_rate, spo2, pain_score, recorded_by, notes, created_at
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,CURRENT_TIMESTAMP)
       RETURNING vital_id`,
      [
        hospitalId,
        rec.admission_id,
        rec.patient_id,
        obsTime,
        temperature !== undefined && temperature !== "" && temperature !== null ? parseFloat(temperature) : null,
        bp_systolic !== undefined && bp_systolic !== "" && bp_systolic !== null ? parseInt(bp_systolic, 10) : null,
        bp_diastolic !== undefined && bp_diastolic !== "" && bp_diastolic !== null ? parseInt(bp_diastolic, 10) : null,
        pulse_rate !== undefined && pulse_rate !== "" && pulse_rate !== null ? parseInt(pulse_rate, 10) : null,
        respiratory_rate !== undefined && respiratory_rate !== "" && respiratory_rate !== null ? parseInt(respiratory_rate, 10) : null,
        spo2 !== undefined && spo2 !== "" && spo2 !== null ? parseFloat(spo2) : null,
        pain_score !== undefined && pain_score !== "" && pain_score !== null ? parseInt(pain_score, 10) : null,
        userId,
        `Post-Op PACU: ${clinical_observations || recovery_notes || ""}`.trim(),
      ]
    );
    ipdVitalId = vRes.rows[0].vital_id;
  }

  if (rec.admission_id && Array.isArray(medications_administered) && medications_administered.length > 0) {
    for (const med of medications_administered) {
      if (!med?.medicine_name) continue;
      await client.query(
        `INSERT INTO ipd_mar_administrations (
           hospital_id, admission_id, patient_id, medicine_name, dosage, route,
           scheduled_time, administered_time, nurse_id, status, notes, created_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$7,$8,'GIVEN',$9,CURRENT_TIMESTAMP)`,
        [
          hospitalId,
          rec.admission_id,
          rec.patient_id,
          String(med.medicine_name).trim(),
          med.dosage || "",
          med.route || "IV",
          obsTime,
          userId,
          med.notes ? `PACU: ${med.notes}` : "Administered in Post-Op Recovery",
        ]
      );
    }
  }

  const insObs = await client.query(
    `INSERT INTO ot_postop_observations (
       hospital_id, recovery_id, schedule_id, patient_id, observed_at, recorded_by,
       consciousness_level, pain_score, temperature, bp_systolic, bp_diastolic,
       pulse_rate, respiratory_rate, spo2, anaesthesia_recovery_status, aldrete_score,
       clinical_observations, medications_administered, recovery_notes, ipd_vital_id
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20)
     RETURNING *`,
    [
      hospitalId,
      rec.recovery_id,
      scheduleId,
      rec.patient_id,
      obsTime,
      userId,
      consciousness_level || null,
      pain_score !== undefined && pain_score !== "" && pain_score !== null ? parseInt(pain_score, 10) : null,
      temperature !== undefined && temperature !== "" && temperature !== null ? parseFloat(temperature) : null,
      bp_systolic !== undefined && bp_systolic !== "" && bp_systolic !== null ? parseInt(bp_systolic, 10) : null,
      bp_diastolic !== undefined && bp_diastolic !== "" && bp_diastolic !== null ? parseInt(bp_diastolic, 10) : null,
      pulse_rate !== undefined && pulse_rate !== "" && pulse_rate !== null ? parseInt(pulse_rate, 10) : null,
      respiratory_rate !== undefined && respiratory_rate !== "" && respiratory_rate !== null ? parseInt(respiratory_rate, 10) : null,
      spo2 !== undefined && spo2 !== "" && spo2 !== null ? parseFloat(spo2) : null,
      anaesthesia_recovery_status || null,
      aldrete_score !== undefined && aldrete_score !== "" && aldrete_score !== null ? parseInt(aldrete_score, 10) : null,
      clinical_observations || null,
      JSON.stringify(Array.isArray(medications_administered) ? medications_administered : []),
      recovery_notes || null,
      ipdVitalId,
    ]
  );

  // Move from 'In Recovery' -> 'Under Observation' automatically on monitoring entry if desired
  if (rec.recovery_status === "In Recovery") {
    await client.query(
      `UPDATE ot_postop_recovery SET recovery_status = 'Under Observation', updated_by = $1, updated_at = CURRENT_TIMESTAMP WHERE recovery_id = $2`,
      [userId, rec.recovery_id]
    );
  }

  await recordPostopAudit(client, {
    hospitalId,
    scheduleId,
    entityType: "RECOVERY_OBSERVATION",
    entityId: insObs.rows[0].observation_id,
    action: "MONITORING_LOGGED",
    newValues: {
      consciousness_level,
      pain_score,
      spo2,
      anaesthesia_recovery_status,
      aldrete_score,
      mirrored_ipd_vital_id: ipdVitalId,
      meds_count: Array.isArray(medications_administered) ? medications_administered.length : 0,
    },
    performedBy: userId,
  });

  return insObs.rows[0];
}

/**
 * Controlled status transition inside Post-Op Recovery.
 */
export async function transitionRecoveryStatus(client, { hospitalId, scheduleId, nextStatus, userId, reason = null, aldreteScore = null }) {
  if (!RECOVERY_STATUSES.includes(nextStatus)) {
    const err = new Error(`Invalid recovery status "${nextStatus}"`);
    err.statusCode = 400;
    throw err;
  }

  const rec = await ensureRecoveryShell(client, hospitalId, scheduleId, userId);
  if (!rec) {
    const err = new Error("Recovery record not found");
    err.statusCode = 404;
    throw err;
  }

  if (nextStatus === "Transferred") {
    const err = new Error("Use the Transfer Patient workflow to mark status as Transferred");
    err.statusCode = 400;
    throw err;
  }

  const allowed = ALLOWED_RECOVERY_TRANSITIONS[rec.recovery_status] || [];
  if (!allowed.includes(nextStatus)) {
    const err = new Error(
      `Invalid recovery transition from "${rec.recovery_status}" to "${nextStatus}". Allowed: ${allowed.join(", ") || "None"}`
    );
    err.statusCode = 409;
    throw err;
  }

  if (nextStatus === "Ready for Transfer") {
    const obsCount = await client.query(
      `SELECT COUNT(*)::int AS cnt FROM ot_postop_observations WHERE recovery_id = $1`,
      [rec.recovery_id]
    );
    if (obsCount.rows[0].cnt === 0) {
      const err = new Error("At least one recovery monitoring observation must be documented before clearing Ready for Transfer");
      err.statusCode = 409;
      throw err;
    }
  }

  const upd = await client.query(
    `UPDATE ot_postop_recovery
     SET recovery_status = $1::varchar,
         ready_for_transfer_at = CASE WHEN $1::varchar = 'Ready for Transfer' THEN CURRENT_TIMESTAMP ELSE ready_for_transfer_at END,
         ready_authorized_by = CASE WHEN $1::varchar = 'Ready for Transfer' THEN $2 ELSE ready_authorized_by END,
         aldrete_discharge_score = COALESCE($3, aldrete_discharge_score),
         updated_by = $2,
         updated_at = CURRENT_TIMESTAMP
     WHERE recovery_id = $4
     RETURNING *`,
    [nextStatus, userId, aldreteScore !== null && aldreteScore !== "" ? parseInt(aldreteScore, 10) : null, rec.recovery_id]
  );

  await recordPostopAudit(client, {
    hospitalId,
    scheduleId,
    entityType: "RECOVERY_STATUS",
    entityId: rec.recovery_id,
    action: "STATUS_TRANSITION",
    previousValues: { recovery_status: rec.recovery_status },
    newValues: { recovery_status: nextStatus },
    reason: reason || `Status updated to ${nextStatus}`,
    performedBy: userId,
  });

  return upd.rows[0];
}

/**
 * Authorized Post-Op Patient Transfer to Ward / ICU / Care Location.
 * Connects directly to existing `beds`, `bed_allocations`, `admissions`, and `ipd_bed_transfers` when transferring an IPD bed!
 */
export async function executePostopPatientTransfer(client, { hospitalId, scheduleId, userId, payload }) {
  const rec = await ensureRecoveryShell(client, hospitalId, scheduleId, userId);
  if (!rec) {
    const err = new Error("Recovery record not found");
    err.statusCode = 404;
    throw err;
  }

  if (rec.recovery_status === "Awaiting Recovery") {
    const err = new Error("Patient must be admitted to Recovery before transferring to a post-op care location");
    err.statusCode = 409;
    throw err;
  }
  if (rec.recovery_status === "Transferred") {
    const err = new Error("Patient has already completed post-operative transfer");
    err.statusCode = 409;
    throw err;
  }

  const {
    to_ward_id = null,
    to_room_id = null,
    to_bed_id = null,
    to_location_text = null,
    transfer_time = null,
    transfer_reason,
    responsible_staff_id = null,
    handover_notes = null,
  } = payload;

  if (!transfer_reason || !String(transfer_reason).trim()) {
    const err = new Error("Transfer reason is required");
    err.statusCode = 400;
    throw err;
  }

  let destParts = [];
  if (to_ward_id) {
    const wRes = await client.query(`SELECT ward_name, ward_code FROM wards WHERE ward_id = $1`, [to_ward_id]);
    if (wRes.rows.length === 0) {
      const err = new Error("Selected target ward not found");
      err.statusCode = 404;
      throw err;
    }
    destParts.push(wRes.rows[0].ward_name);
  }
  if (to_room_id) {
    const rRes = await client.query(`SELECT room_name, room_code FROM rooms WHERE room_id = $1`, [to_room_id]);
    if (rRes.rows.length === 0) {
      const err = new Error("Selected target room not found");
      err.statusCode = 404;
      throw err;
    }
    destParts.push(`${rRes.rows[0].room_name} (${rRes.rows[0].room_code || to_room_id})`);
  }

  let newBed = null;
  if (to_bed_id) {
    const bRes = await client.query(
      `SELECT b.*, w.ward_name, r.room_name
       FROM beds b
       LEFT JOIN wards w ON b.ward_code = w.ward_code
       LEFT JOIN rooms r ON b.room_code = r.room_code
       WHERE b.bed_id = $1 AND b.hospital_id = $2
       FOR UPDATE OF b`,
      [to_bed_id, hospitalId]
    );
    if (bRes.rows.length === 0) {
      const err = new Error("Selected target bed not found");
      err.statusCode = 404;
      throw err;
    }
    newBed = bRes.rows[0];
    if (newBed.status !== "Available") {
      const err = new Error(`Target bed ${newBed.bed_number} is not Available (Current status: ${newBed.status})`);
      err.statusCode = 409;
      throw err;
    }
    destParts = [
      newBed.ward_name ? `Ward: ${newBed.ward_name}` : null,
      newBed.room_name ? `Room: ${newBed.room_name}` : null,
      `Bed ${newBed.bed_number} (${newBed.bed_type || "Standard"})`,
    ].filter(Boolean);
  }

  const finalToLocation = (to_location_text && String(to_location_text).trim()) || destParts.join(" / ");
  if (!finalToLocation) {
    const err = new Error("Destination location (Ward, Room, Bed, or Care Unit) is required");
    err.statusCode = 400;
    throw err;
  }

  let fromBedId = rec.recovery_bed_id || null;
  let ipdBedTransferId = null;

  // Execute existing IPD Bed Transfer workflow when transferring an admitted patient to a new bed
  if (rec.admission_id && newBed) {
    const admRes = await client.query(
      `SELECT * FROM admissions WHERE admission_id = $1 AND hospital_id = $2 FOR UPDATE OF admissions`,
      [rec.admission_id, hospitalId]
    );
    if (admRes.rows.length > 0 && admRes.rows[0].status === "admitted" && !admRes.rows[0].discharge_time) {
      const adm = admRes.rows[0];
      const oldBedId = adm.bed_id;
      fromBedId = oldBedId || fromBedId;

      if (oldBedId && Number(oldBedId) === Number(to_bed_id)) {
        const err = new Error("Target bed is identical to patient's currently allocated IPD bed");
        err.statusCode = 400;
        throw err;
      }

      if (oldBedId) {
        await client.query(
          `UPDATE bed_allocations
           SET allocation_end = CURRENT_TIMESTAMP,
               notes = COALESCE(notes, '') || ' | Post-Op Transferred to Bed ' || $1,
               updated_at = CURRENT_TIMESTAMP
           WHERE patient_id = $2 AND bed_id = $3 AND allocation_end IS NULL`,
          [newBed.bed_number, rec.patient_id, oldBedId]
        );
        await client.query(
          `UPDATE beds SET status = 'Cleaning', is_occupied = false, updated_on = CURRENT_TIMESTAMP WHERE bed_id = $1`,
          [oldBedId]
        );
      }

      await client.query(
        `INSERT INTO bed_allocations (
           bed_id, patient_id, casesheet_id, allocation_start, notes, created_at, updated_at
         ) VALUES ($1,$2,$3,CURRENT_TIMESTAMP,$4,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)`,
        [
          to_bed_id,
          rec.patient_id,
          adm.case_sheet_id || null,
          handover_notes || `Post-Op Transfer from ${rec.recovery_location_text || "PACU"}`,
        ]
      );

      await client.query(
        `UPDATE beds SET status = 'Occupied', is_occupied = true, updated_on = CURRENT_TIMESTAMP WHERE bed_id = $1`,
        [to_bed_id]
      );

      await client.query(
        `UPDATE admissions SET bed_id = $1, updated_at = CURRENT_TIMESTAMP WHERE admission_id = $2`,
        [to_bed_id, rec.admission_id]
      );

      if (oldBedId) {
        const ipdTxRes = await client.query(
          `INSERT INTO ipd_bed_transfers (
             hospital_id, admission_id, patient_id, from_bed_id, to_bed_id,
             transfer_reason, requested_by, transferred_at, notes
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
           RETURNING transfer_id`,
          [
            hospitalId,
            rec.admission_id,
            rec.patient_id,
            oldBedId,
            to_bed_id,
            String(transfer_reason).trim(),
            responsible_staff_id || userId,
            transfer_time || new Date().toISOString(),
            handover_notes || `Post-Op Transfer (Schedule #${scheduleId})`,
          ]
        );
        ipdBedTransferId = ipdTxRes.rows[0].transfer_id;
      }
    }
  }

  const effectiveTxTime = transfer_time || new Date().toISOString();
  const fromLoc = rec.recovery_location_text || "PACU / Recovery Room";

  const txIns = await client.query(
    `INSERT INTO ot_postop_transfers (
       hospital_id, recovery_id, schedule_id, patient_id, admission_id,
       from_location_text, from_bed_id, to_ward_id, to_room_id, to_bed_id, to_location_text,
       transfer_time, transfer_reason, responsible_staff_id, handover_notes,
       transfer_status, ipd_bed_transfer_id, authorized_by
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'Completed',$16,$17)
     RETURNING *`,
    [
      hospitalId,
      rec.recovery_id,
      scheduleId,
      rec.patient_id,
      rec.admission_id || null,
      fromLoc,
      fromBedId,
      to_ward_id ? parseInt(to_ward_id, 10) : newBed?.ward_id || null,
      to_room_id ? parseInt(to_room_id, 10) : newBed?.room_id || null,
      to_bed_id ? parseInt(to_bed_id, 10) : null,
      finalToLocation,
      effectiveTxTime,
      String(transfer_reason).trim(),
      responsible_staff_id ? parseInt(responsible_staff_id, 10) : userId,
      handover_notes || null,
      ipdBedTransferId,
      userId,
    ]
  );

  await client.query(
    `UPDATE ot_postop_recovery
     SET recovery_status = 'Transferred',
         updated_by = $1,
         updated_at = CURRENT_TIMESTAMP
     WHERE recovery_id = $2`,
    [userId, rec.recovery_id]
  );

  await recordPostopAudit(client, {
    hospitalId,
    scheduleId,
    entityType: "PATIENT_TRANSFER",
    entityId: txIns.rows[0].transfer_record_id,
    action: "POSTOP_TRANSFER_COMPLETED",
    previousValues: { recovery_status: rec.recovery_status, from_location: fromLoc },
    newValues: {
      recovery_status: "Transferred",
      to_location: finalToLocation,
      to_bed_id: to_bed_id ? parseInt(to_bed_id, 10) : null,
      ipd_bed_transfer_id: ipdBedTransferId,
    },
    reason: String(transfer_reason).trim(),
    performedBy: userId,
  });

  return txIns.rows[0];
}

/**
 * Chronological Longitudinal Patient Journey Timeline:
 * Patient preparation -> OT entry -> Surgery -> Recovery -> Transfer.
 */
export async function buildCompletePatientJourney(db, hospitalId, scheduleId) {
  const [
    schedRes,
    preopRes,
    intraopRes,
    anesRes,
    recRes,
    obsRes,
    txRes,
  ] = await Promise.all([
    db.query(
      `SELECT ss.*, so.created_at AS order_created_at, sm.surgery_name, r.room_name, r.room_code,
              CONCAT(e.first_name, ' ', e.last_name) AS surgeon_name
       FROM surgery_schedule ss
       LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
       LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
       LEFT JOIN rooms r ON r.room_id = ss.room_id
       LEFT JOIN employees e ON e.employee_id = ss.primary_surgeon_id
       WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
      [scheduleId, hospitalId]
    ),
    db.query(
      `SELECT pa.*, CONCAT(er.first_name, ' ', er.last_name) AS reviewed_by_name,
              CONCAT(ea.first_name, ' ', ea.last_name) AS override_by_name
       FROM ot_preop_assessments pa
       LEFT JOIN employees er ON er.employee_id = pa.reviewed_by
       LEFT JOIN employees ea ON ea.employee_id = pa.emergency_authorized_by
       WHERE pa.schedule_id = $1 AND pa.hospital_id = $2`,
      [scheduleId, hospitalId]
    ),
    db.query(
      `SELECT ir.*, CONCAT(ef.first_name, ' ', ef.last_name) AS finalized_by_name,
              CONCAT(es.first_name, ' ', es.last_name) AS surgeon_name
       FROM ot_intraop_records ir
       LEFT JOIN employees ef ON ef.employee_id = ir.finalized_by
       LEFT JOIN employees es ON es.employee_id = ir.surgeon_id
       WHERE ir.schedule_id = $1 AND ir.hospital_id = $2`,
      [scheduleId, hospitalId]
    ),
    db.query(
      `SELECT an.*, CONCAT(ea.first_name, ' ', ea.last_name) AS anaesthetist_name
       FROM ot_intraop_anaesthesia an
       LEFT JOIN employees ea ON ea.employee_id = an.anaesthetist_id
       WHERE an.schedule_id = $1 AND an.hospital_id = $2`,
      [scheduleId, hospitalId]
    ),
    db.query(
      `SELECT pr.*, CONCAT(es.first_name, ' ', es.last_name) AS staff_name
       FROM ot_postop_recovery pr
       LEFT JOIN employees es ON es.employee_id = pr.responsible_staff_id
       WHERE pr.schedule_id = $1 AND pr.hospital_id = $2`,
      [scheduleId, hospitalId]
    ),
    db.query(
      `SELECT po.*, CONCAT(es.first_name, ' ', es.last_name) AS recorded_by_name
       FROM ot_postop_observations po
       LEFT JOIN employees es ON es.employee_id = po.recorded_by
       WHERE po.schedule_id = $1 AND po.hospital_id = $2
       ORDER BY po.observed_at ASC`,
      [scheduleId, hospitalId]
    ),
    db.query(
      `SELECT pt.*, CONCAT(es.first_name, ' ', es.last_name) AS staff_name
       FROM ot_postop_transfers pt
       LEFT JOIN employees es ON es.employee_id = pt.responsible_staff_id
       WHERE pt.schedule_id = $1 AND pt.hospital_id = $2
       ORDER BY pt.transfer_time ASC`,
      [scheduleId, hospitalId]
    ),
  ]);

  const events = [];
  const ss = schedRes.rows[0];
  const pa = preopRes.rows[0];
  const ir = intraopRes.rows[0];
  const an = anesRes.rows[0];
  const rec = recRes.rows[0];

  if (ss?.order_created_at || ss?.created_at) {
    events.push({
      stage: "PREPARATION",
      title: "Surgery Booked & Scheduled",
      timestamp: ss.created_at || ss.order_created_at,
      detail: `${ss.surgery_name || "Procedure"} scheduled in ${ss.room_name || "OT"} (Surgeon: ${ss.surgeon_name || "N/A"})`,
      status: ss.schedule_status,
    });
  }

  if (pa?.created_at) {
    events.push({
      stage: "PREPARATION",
      title: `Pre-Operative Assessment (${pa.readiness_status})`,
      timestamp: pa.reviewed_at || pa.updated_at || pa.created_at,
      detail: pa.emergency_override
        ? `Emergency Exception Authorized by ${pa.override_by_name || "Clinician"}: ${pa.emergency_override_reason}`
        : `Surgical Site: ${pa.surgical_site || "Verified"}, Fasting: ${pa.fasting_status || "Recorded"}`,
      actor: pa.reviewed_by_name,
      status: pa.readiness_status,
    });
  }

  if (ir?.patient_arrival_time || ir?.ot_entry_time) {
    events.push({
      stage: "OT_ENTRY",
      title: "Patient Entered Operating Theatre",
      timestamp: ir.ot_entry_time || ir.patient_arrival_time,
      detail: `OT Room: ${ss?.room_name || "Assigned OT"} • Identity Verified: ${ir.identity_verified ? "Yes" : "No"} • Procedure Verified: ${ir.procedure_verified ? "Yes" : "No"}`,
      status: "In Progress",
    });
  }

  if (an?.anaesthesia_start_time) {
    events.push({
      stage: "SURGERY",
      title: `Anaesthesia Induced (${an.anaesthesia_type || "Anaesthesia"})`,
      timestamp: an.anaesthesia_start_time,
      detail: `Anaesthetist: ${an.anaesthetist_name || "N/A"} • ASA: ${an.asa_grade || "N/A"}`,
      actor: an.anaesthetist_name,
      status: "Active",
    });
  }

  if (ir?.actual_surgery_start_time) {
    events.push({
      stage: "SURGERY",
      title: "Surgery Started",
      timestamp: ir.actual_surgery_start_time,
      detail: `${ir.procedure_performed || ss?.surgery_name} (Surgeon: ${ir.surgeon_name || ss?.surgeon_name || "N/A"})`,
      actor: ir.surgeon_name,
      status: "In Progress",
    });
  }

  if (ir?.actual_surgery_end_time || ir?.finalized_at) {
    events.push({
      stage: "SURGERY",
      title: "Surgery Completed & Signed Off",
      timestamp: ir.finalized_at || ir.actual_surgery_end_time,
      detail: `Outcome: ${ir.outcome} • Patient Condition: ${ir.patient_status} • Destination Plan: ${ir.post_op_destination || "PACU"}`,
      actor: ir.finalized_by_name,
      status: "Completed",
    });
  }

  if (rec?.arrival_time) {
    events.push({
      stage: "RECOVERY",
      title: "Admitted to Post-Op Recovery / PACU",
      timestamp: rec.arrival_time,
      detail: `Location: ${rec.recovery_location_text || "PACU"} • Staff: ${rec.staff_name || "Recovery Team"}`,
      actor: rec.staff_name,
      status: rec.recovery_status,
    });
  }

  for (const obs of obsRes.rows) {
    events.push({
      stage: "RECOVERY",
      title: `Recovery Monitoring (${obs.consciousness_level || "Vitals"} • SpO2 ${obs.spo2 ?? "-"}%)`,
      timestamp: obs.observed_at,
      detail: `BP: ${obs.bp_systolic || "-"}/${obs.bp_diastolic || "-"} mmHg, HR: ${obs.pulse_rate || "-"} bpm, Pain: ${obs.pain_score ?? "-"}/10 • ${obs.clinical_observations || obs.recovery_notes || ""}`,
      actor: obs.recorded_by_name,
      status: obs.anaesthesia_recovery_status || "Observed",
    });
  }

  for (const tx of txRes.rows) {
    events.push({
      stage: "TRANSFER",
      title: `Patient Transferred: ${tx.from_location_text} → ${tx.to_location_text}`,
      timestamp: tx.transfer_time,
      detail: `Reason: ${tx.transfer_reason}${tx.ipd_bed_transfer_id ? ` (IPD Bed Transfer #${tx.ipd_bed_transfer_id})` : ""}${tx.handover_notes ? ` | Handover: ${tx.handover_notes}` : ""}`,
      actor: tx.staff_name,
      status: tx.transfer_status,
    });
  }

  events.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));
  return events;
}

/**
 * Assemble complete Post-Op Recovery & Transfer workspace for a completed surgery booking.
 */
export async function fetchPostopWorkspaceData(db, hospitalId, scheduleId) {
  const bookingRes = await db.query(
    `SELECT
       ss.*,
       so.surgery_id, so.admission_id AS order_admission_id, so.visit_id, so.encounter_type,
       sm.surgery_name, sm.surgery_code, sm.specialty,
       p.umr_no, p.first_name, p.last_name,
       CONCAT(p.first_name, ' ', p.last_name) AS patient_name,
       p.age AS patient_age, p.gender AS patient_gender, p.blood_group, p.allergies AS patient_allergies,
       r.room_name AS ot_room_name, r.room_code AS ot_room_code,
       CONCAT(surg.first_name, ' ', surg.last_name) AS primary_surgeon_name,
       CONCAT(anes.first_name, ' ', anes.last_name) AS anesthetist_name,
       ir.intraop_id, ir.outcome AS surgery_outcome, ir.patient_status AS intraop_patient_status,
       ir.post_op_instructions, ir.post_op_destination, ir.is_finalized, ir.actual_surgery_end_time
     FROM surgery_schedule ss
     LEFT JOIN surgery_orders so ON so.order_id = ss.order_id
     LEFT JOIN surgery_master sm ON sm.surgery_id = so.surgery_id
     JOIN patients p ON p.patient_id = ss.patient_id
     LEFT JOIN rooms r ON r.room_id = ss.room_id
     LEFT JOIN employees surg ON surg.employee_id = ss.primary_surgeon_id
     LEFT JOIN employees anes ON anes.employee_id = ss.anesthetist_id
     LEFT JOIN ot_intraop_records ir ON ir.schedule_id = ss.schedule_id
     WHERE ss.schedule_id = $1 AND ss.hospital_id = $2`,
    [scheduleId, hospitalId]
  );
  if (bookingRes.rows.length === 0) return null;
  const booking = bookingRes.rows[0];

  const admissionId = await resolveAdmissionId(db, hospitalId, booking.order_id, booking.patient_id);

  const [
    recRes,
    obsRes,
    txRes,
    auditRes,
    locations,
    ipdVitalsRes,
    ipdMarRes,
    admissionInfoRes,
    journey,
  ] = await Promise.all([
    db.query(
      `SELECT pr.*,
              CONCAT(es.first_name, ' ', es.last_name) AS responsible_staff_name,
              CONCAT(er.first_name, ' ', er.last_name) AS ready_authorized_by_name
       FROM ot_postop_recovery pr
       LEFT JOIN employees es ON es.employee_id = pr.responsible_staff_id
       LEFT JOIN employees er ON er.employee_id = pr.ready_authorized_by
       WHERE pr.hospital_id = $1 AND pr.schedule_id = $2`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT po.*, CONCAT(e.first_name, ' ', e.last_name) AS recorded_by_name
       FROM ot_postop_observations po
       LEFT JOIN employees e ON e.employee_id = po.recorded_by
       WHERE po.hospital_id = $1 AND po.schedule_id = $2
       ORDER BY po.observed_at DESC, po.observation_id DESC`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT pt.*,
              CONCAT(es.first_name, ' ', es.last_name) AS responsible_staff_name,
              CONCAT(ea.first_name, ' ', ea.last_name) AS authorized_by_name
       FROM ot_postop_transfers pt
       LEFT JOIN employees es ON es.employee_id = pt.responsible_staff_id
       LEFT JOIN employees ea ON ea.employee_id = pt.authorized_by
       WHERE pt.hospital_id = $1 AND pt.schedule_id = $2
       ORDER BY pt.transfer_time DESC`,
      [hospitalId, scheduleId]
    ),
    db.query(
      `SELECT l.*, CONCAT(e.first_name, ' ', e.last_name) AS performed_by_name
       FROM ot_postop_audit_logs l
       LEFT JOIN employees e ON e.employee_id = l.performed_by
       WHERE l.hospital_id = $1 AND l.schedule_id = $2
       ORDER BY l.performed_at DESC, l.audit_id DESC
       LIMIT 50`,
      [hospitalId, scheduleId]
    ),
    getExistingLocationMasters(db, hospitalId),
    admissionId
      ? db.query(
          `SELECT iv.*, CONCAT(e.first_name, ' ', e.last_name) AS recorded_by_name
           FROM ipd_vitals iv
           LEFT JOIN employees e ON e.employee_id = iv.recorded_by
           WHERE iv.admission_id = $1
           ORDER BY iv.recorded_at DESC
           LIMIT 10`,
          [admissionId]
        )
      : Promise.resolve({ rows: [] }),
    admissionId
      ? db.query(
          `SELECT mar.*, CONCAT(e.first_name, ' ', e.last_name) AS nurse_name
           FROM ipd_mar_administrations mar
           LEFT JOIN employees e ON e.employee_id = mar.nurse_id
           WHERE mar.admission_id = $1
           ORDER BY mar.administered_time DESC NULLS LAST, mar.created_at DESC
           LIMIT 15`,
          [admissionId]
        )
      : Promise.resolve({ rows: [] }),
    admissionId
      ? db.query(
          `SELECT a.admission_id, a.admission_number, a.status, a.bed_id,
                  b.bed_number, w.ward_name, r.room_name
           FROM admissions a
           LEFT JOIN beds b ON b.bed_id = a.bed_id
           LEFT JOIN wards w ON w.ward_code = b.ward_code
           LEFT JOIN rooms r ON r.room_code = b.room_code
           WHERE a.admission_id = $1`,
          [admissionId]
        )
      : Promise.resolve({ rows: [] }),
    buildCompletePatientJourney(db, hospitalId, scheduleId),
  ]);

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
      admission_id: admissionId,
      current_admission: admissionInfoRes.rows[0] || null,
      surgery_name: booking.surgery_name,
      surgery_code: booking.surgery_code,
      specialty: booking.specialty,
      ot_room_id: booking.room_id,
      ot_room_name: booking.ot_room_name,
      ot_room_code: booking.ot_room_code,
      primary_surgeon_id: booking.primary_surgeon_id,
      primary_surgeon_name: booking.primary_surgeon_name,
      anesthetist_id: booking.anesthetist_id,
      anesthetist_name: booking.anesthetist_name,
      schedule_status: booking.schedule_status,
      surgery_outcome: booking.surgery_outcome,
      intraop_patient_status: booking.intraop_patient_status,
      post_op_instructions: booking.post_op_instructions,
      post_op_destination: booking.post_op_destination,
      is_intraop_finalized: Boolean(booking.is_finalized),
      actual_surgery_end_time: booking.actual_surgery_end_time || booking.actual_end_time,
    },
    recovery: recRes.rows[0] || null,
    observations: obsRes.rows,
    transfers: txRes.rows,
    existing_ipd_vitals: ipdVitalsRes.rows,
    existing_ipd_mar: ipdMarRes.rows,
    locations,
    patient_journey: journey,
    audit_logs: auditRes.rows,
  };
}
