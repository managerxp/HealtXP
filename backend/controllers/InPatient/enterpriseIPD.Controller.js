import pool from "../../config/database.js";
import { normalizeTenders } from "../../utils/tenders.js";

/* =========================================================================
   1. IPD DASHBOARD & ANALYTICS
   ========================================================================= */

export const getIPDDashboardStats = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);

    // 1. Total Active Admissions
    const activeAdmissionsRes = await pool.query(
      `SELECT COUNT(*) as count FROM admissions WHERE hospital_id = $1 AND status = 'admitted' AND discharge_time IS NULL`,
      [hospital_id]
    );

    // 2. Today's Admissions
    const todayAdmissionsRes = await pool.query(
      `SELECT COUNT(*) as count FROM admissions 
       WHERE hospital_id = $1 AND DATE(admission_time) = CURRENT_DATE`,
      [hospital_id]
    );

    // 3. Today's Discharges
    const todayDischargesRes = await pool.query(
      `SELECT COUNT(*) as count FROM admissions 
       WHERE hospital_id = $1 AND status = 'discharged' AND DATE(discharge_time) = CURRENT_DATE`,
      [hospital_id]
    );

    // 4. Bed Status Breakdown
    const bedStatsRes = await pool.query(
      `SELECT 
         COUNT(*) as total_beds,
         COUNT(CASE WHEN status = 'Available' THEN 1 END) as available_beds,
         COUNT(CASE WHEN status = 'Occupied' THEN 1 END) as occupied_beds,
         COUNT(CASE WHEN status = 'Reserved' THEN 1 END) as reserved_beds,
         COUNT(CASE WHEN status = 'Cleaning' THEN 1 END) as cleaning_beds,
         COUNT(CASE WHEN status = 'Maintenance' THEN 1 END) as maintenance_beds
       FROM beds WHERE hospital_id = $1 AND is_active = true`,
      [hospital_id]
    );

    // 5. ICU Admissions
    const icuAdmissionsRes = await pool.query(
      `SELECT COUNT(a.admission_id) as count 
       FROM admissions a
       JOIN beds b ON b.bed_id = a.bed_id
       LEFT JOIN rooms r ON r.room_code = b.room_code
       LEFT JOIN wards w ON w.ward_code = b.ward_code OR w.ward_code = r.ward_code
       WHERE a.hospital_id = $1 AND a.status = 'admitted' AND a.discharge_time IS NULL
         AND (b.bed_type ILIKE '%ICU%' OR w.ward_name ILIKE '%ICU%' OR r.room_type ILIKE '%ICU%')`,
      [hospital_id]
    );

    // 6. Pending Discharge Clearances
    const pendingClearancesRes = await pool.query(
      `SELECT COUNT(DISTINCT a.admission_id) as count
       FROM admissions a
       LEFT JOIN ipd_department_clearances idc ON idc.admission_id = a.admission_id AND idc.is_cleared = false
       WHERE a.hospital_id = $1 AND a.status = 'admitted' AND a.discharge_time IS NULL
         AND idc.clearance_id IS NOT NULL`,
      [hospital_id]
    );

    // 7. Recent Admissions Feed
    const recentAdmissionsRes = await pool.query(
      `SELECT 
         a.admission_id, a.admission_number, a.admission_time, a.admission_type, a.status,
         p.patient_id, p.umr_no, CONCAT(p.first_name, ' ', p.last_name) as patient_name,
         b.bed_number, w.ward_name,
         CONCAT(e.first_name, ' ', e.last_name) as doctor_name
       FROM admissions a
       JOIN patients p ON p.patient_id = a.patient_id
       LEFT JOIN beds b ON b.bed_id = a.bed_id
       LEFT JOIN wards w ON w.ward_code = b.ward_code
       LEFT JOIN employees e ON e.employee_id = a.doctor_id
       WHERE a.hospital_id = $1 AND a.status = 'admitted'
       ORDER BY a.admission_time DESC LIMIT 5`,
      [hospital_id]
    );

    return res.status(200).json({
      success: true,
      data: {
        active_admissions: parseInt(activeAdmissionsRes.rows[0]?.count || 0, 10),
        today_admissions: parseInt(todayAdmissionsRes.rows[0]?.count || 0, 10),
        today_discharges: parseInt(todayDischargesRes.rows[0]?.count || 0, 10),
        bed_stats: {
          total: parseInt(bedStatsRes.rows[0]?.total_beds || 0, 10),
          available: parseInt(bedStatsRes.rows[0]?.available_beds || 0, 10),
          occupied: parseInt(bedStatsRes.rows[0]?.occupied_beds || 0, 10),
          reserved: parseInt(bedStatsRes.rows[0]?.reserved_beds || 0, 10),
          cleaning: parseInt(bedStatsRes.rows[0]?.cleaning_beds || 0, 10),
          maintenance: parseInt(bedStatsRes.rows[0]?.maintenance_beds || 0, 10),
        },
        icu_admissions: parseInt(icuAdmissionsRes.rows[0]?.count || 0, 10),
        pending_clearances: parseInt(pendingClearancesRes.rows[0]?.count || 0, 10),
        recent_admissions: recentAdmissionsRes.rows,
      },
    });
  } catch (error) {
    console.error("Error fetching IPD dashboard stats:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch IPD stats", error: error.message });
  }
};

/* =========================================================================
   2. PATIENT ADMISSION & CHECK-IN WORKFLOW
   ========================================================================= */

// Create Patient Admission & Bed Allocation in one atomic transaction
// an in-patient stay needs a case sheet: the discharge summary and clearances are filed under it
const caseSheetFor = async (db, admissionId, hospitalId) => {
  const a = (await db.query("SELECT patient_id, case_sheet_id FROM admissions WHERE admission_id = $1 AND hospital_id = $2", [admissionId, hospitalId])).rows[0];
  if (!a) return null;
  if (a.case_sheet_id) return a.case_sheet_id;
  const id = (await db.query("INSERT INTO casesheets (hospital_id, patient_id, is_ipd) VALUES ($1, $2, TRUE) RETURNING casesheet_id", [hospitalId, a.patient_id])).rows[0].casesheet_id;
  await db.query("UPDATE admissions SET case_sheet_id = $1 WHERE admission_id = $2 AND hospital_id = $3", [id, admissionId, hospitalId]);
  return id;
};

export const createPatientAdmission = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const {
      hospital_id = 1,
      patient_id,
      admission_type = "Planned Admission",
      doctor_id,
      department_id,
      admission_reason,
      diagnosis,
      bed_id,
      admitted_by,
      notes,
      initial_deposit,
      payment_mode = "Cash",
      payment_reference,
    } = req.body;

    const resolvedHospitalId = parseInt(hospital_id || req.user?.hospital_id || 1, 10);
    const resolvedAdmittedBy = parseInt(admitted_by || req.user?.employee_id || req.user?.id || 1, 10);

    // 1. Validation
    if (!patient_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "patient_id is required" });
    }
    if (!bed_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "bed_id is required for IPD admission" });
    }

    // 2. Validate Patient exists
    const patientRes = await client.query(
      `SELECT patient_id, umr_no, first_name, last_name FROM patients WHERE patient_id = $1 AND hospital_id = $2`,
      [patient_id, resolvedHospitalId]
    );
    if (patientRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Patient not found in this hospital" });
    }
    const patient = patientRes.rows[0];

    // 3. Check for existing active admission
    const activeAdmCheck = await client.query(
      `SELECT admission_id, admission_number FROM admissions 
       WHERE patient_id = $1 AND hospital_id = $2 AND status = 'admitted' AND discharge_time IS NULL`,
      [patient_id, resolvedHospitalId]
    );
    if (activeAdmCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: `Patient already has an active admission (#${activeAdmCheck.rows[0].admission_number || activeAdmCheck.rows[0].admission_id}). Discharge the patient before re-admission.`,
      });
    }

    // 4. Lock and validate Bed
    const bedRes = await client.query(
      `SELECT b.*, w.ward_name, r.room_name 
       FROM beds b
       LEFT JOIN wards w ON b.ward_code = w.ward_code
       LEFT JOIN rooms r ON b.room_code = r.room_code
       WHERE b.bed_id = $1 AND b.hospital_id = $2
       FOR UPDATE OF b`,
      [bed_id, resolvedHospitalId]
    );

    if (bedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Selected bed not found" });
    }

    const bed = bedRes.rows[0];
    if (bed.status !== "Available") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: `Selected Bed ${bed.bed_number} is not available (Current status: ${bed.status}). Please choose an Available bed.`,
      });
    }

    // 5. Generate unique Admission Number: ADM-YYYYMMDD-XXXX
    const today = new Date();
    const yyyymmdd = today.toISOString().slice(0, 10).replace(/-/g, "");
    const seqRes = await client.query(
      `SELECT COUNT(*) as count FROM admissions WHERE hospital_id = $1 AND DATE(admission_time) = CURRENT_DATE`,
      [resolvedHospitalId]
    );
    const seq = String(parseInt(seqRes.rows[0]?.count || 0, 10) + 1).padStart(4, "0");
    const admission_number = `ADM-${yyyymmdd}-${seq}`;

    // 6. Create Admission Record
    const insertAdmQuery = `
      INSERT INTO admissions (
        hospital_id,
        patient_id,
        admission_number,
        bed_id,
        doctor_id,
        department_id,
        admission_type,
        admission_reason,
        diagnosis,
        admitted_by,
        admission_time,
        status,
        created_at,
        updated_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP, 'admitted', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      RETURNING *
    `;
    const admRes = await client.query(insertAdmQuery, [
      resolvedHospitalId,
      patient_id,
      admission_number,
      bed_id,
      doctor_id ? parseInt(doctor_id, 10) : null,
      department_id ? parseInt(department_id, 10) : null,
      admission_type,
      admission_reason || "",
      diagnosis || "",
      resolvedAdmittedBy,
    ]);
    const newAdmission = admRes.rows[0];
    newAdmission.case_sheet_id = await caseSheetFor(client, newAdmission.admission_id, resolvedHospitalId);

    // 7. Create Bed Allocation Record
    await client.query(
      `INSERT INTO bed_allocations (
        bed_id,
        patient_id,
        allocation_start,
        notes,
        created_at,
        updated_at
      ) VALUES ($1, $2, CURRENT_TIMESTAMP, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [bed_id, patient_id, notes || `Admitted under ${admission_number}`]
    );

    // 8. Update Bed status to 'Occupied'
    await client.query(
      `UPDATE beds SET status = 'Occupied', is_occupied = true, updated_on = CURRENT_TIMESTAMP WHERE bed_id = $1`,
      [bed_id]
    );

    // 9. Initial Deposit / Advance Payment if provided
    let depositRecord = null;
    const depositRecords = [];
    const deposits = initial_deposit && parseFloat(initial_deposit) > 0 ? normalizeTenders({ ...req.body, payment_mode }, parseFloat(initial_deposit)) : [];
    for (const tender of deposits) {
      const depRes = await client.query(
        `INSERT INTO advance_payments (
          hospital_id,
          patient_id,
          admission_id,
          amount,
          currency,
          payment_mode,
          payment_reference,
          is_clear,
          received_by,
          received_at,
          remarks
        ) VALUES ($1, $2, $3, $4, 'INR', $5, $6, true, $7, CURRENT_TIMESTAMP, $8)
        RETURNING *`,
        [
          resolvedHospitalId,
          patient_id,
          newAdmission.admission_id,
          tender.amount,
          tender.mode,
          tender.reference || payment_reference || null,
          resolvedAdmittedBy,
          `Initial IPD admission deposit for ${admission_number}`,
        ]
      );
      depositRecords.push(depRes.rows[0]);
      depositRecord = depositRecord || depRes.rows[0];
    }

    // 10. Initialize standard departmental clearances
    const standardDepts = ["Doctor", "Nursing", "Pharmacy", "Laboratory", "Billing", "Housekeeping"];
    for (const dept of standardDepts) {
      await client.query(
        `INSERT INTO ipd_department_clearances (
          hospital_id, admission_id, patient_id, department, is_cleared, created_at
        ) VALUES ($1, $2, $3, $4, false, CURRENT_TIMESTAMP)
        ON CONFLICT (admission_id, department) DO NOTHING`,
        [resolvedHospitalId, newAdmission.admission_id, patient_id, dept]
      );
    }

    await client.query("COMMIT");

    return res.status(201).json({
      success: true,
      message: "Patient admitted successfully",
      data: {
        admission: newAdmission,
        bed: {
          bed_id: bed.bed_id,
          bed_number: bed.bed_number,
          ward_name: bed.ward_name,
          room_name: bed.room_name,
          bed_type: bed.bed_type,
        },
        patient: {
          patient_id: patient.patient_id,
          umr_no: patient.umr_no,
          patient_name: `${patient.first_name} ${patient.last_name}`,
        },
        initial_deposit: depositRecord,
        initial_deposits: depositRecords,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating admission:", error);
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : "Failed to admit patient", error: error.message });
  } finally {
    client.release();
  }
};

/* =========================================================================
   3. ADMITTED PATIENTS LIST & DETAILS
   ========================================================================= */

export const getAdmittedPatients = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      status = "admitted", // 'admitted', 'discharged', 'all'
      search = "",
      department_id,
      doctor_id,
      ward_code,
      page = 1,
      limit = 20,
    } = req.query;

    const offset = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const conditions = ["a.hospital_id = $1"];
    const params = [hospital_id];
    let paramIndex = 2;

    if (status && status !== "all") {
      conditions.push(`a.status = $${paramIndex}`);
      params.push(status);
      paramIndex++;
    }

    if (department_id) {
      conditions.push(`a.department_id = $${paramIndex}`);
      params.push(parseInt(department_id, 10));
      paramIndex++;
    }

    if (doctor_id) {
      conditions.push(`a.doctor_id = $${paramIndex}`);
      params.push(parseInt(doctor_id, 10));
      paramIndex++;
    }

    if (ward_code) {
      conditions.push(`b.ward_code = $${paramIndex}`);
      params.push(ward_code);
      paramIndex++;
    }

    if (search && search.trim()) {
      conditions.push(`(
        p.first_name ILIKE $${paramIndex}
        OR p.last_name ILIKE $${paramIndex}
        OR p.umr_no ILIKE $${paramIndex}
        OR a.admission_number ILIKE $${paramIndex}
        OR b.bed_number ILIKE $${paramIndex}
        OR c.phone_number ILIKE $${paramIndex}
      )`);
      params.push(`%${search.trim()}%`);
      paramIndex++;
    }

    const whereClause = conditions.join(" AND ");

    // Count
    const countRes = await pool.query(
      `SELECT COUNT(*) as total 
       FROM admissions a
       JOIN patients p ON p.patient_id = a.patient_id
       LEFT JOIN beds b ON b.bed_id = a.bed_id
       LEFT JOIN communication c ON c.contact_id = p.contact_id
       WHERE ${whereClause}`,
      params
    );
    const totalRecords = parseInt(countRes.rows[0]?.total || 0, 10);

    // Data query
    const dataQuery = `
      SELECT 
        a.admission_id,
        a.admission_number,
        a.hospital_id,
        a.patient_id,
        a.bed_id,
        a.doctor_id,
        a.department_id,
        a.admission_type,
        a.admission_reason,
        a.diagnosis,
        a.admission_time,
        a.discharge_time,
        a.status as admission_status,
        a.discharge_reason,
        a.discharge_condition,
        -- Patient Info
        p.umr_no,
        p.first_name,
        p.last_name,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        p.gender,
        p.date_of_birth,
        p.age,
        p.blood_group,
        COALESCE(c.phone_number, p.attender_ph_no) as phone_number,
        -- Location Info
        b.bed_number,
        b.bed_type,
        b.status as bed_status,
        r.room_name,
        r.room_code,
        r.room_type,
        w.ward_name,
        w.ward_code,
        f.floor_name,
        bu.building_name,
        CONCAT(
          bu.building_name, ' · ',
          f.floor_name, ' · ',
          w.ward_name,
          CASE WHEN r.room_name IS NOT NULL THEN CONCAT(' · Rm ', r.room_name) ELSE '' END,
          ' · Bed ', b.bed_number
        ) as location_hierarchy,
        -- Doctor & Dept Info
        CONCAT(e.first_name, ' ', e.last_name) as doctor_name,
        e.specialization as doctor_specialization,
        d.department as department_name,
        -- Days Admitted
        ROUND(EXTRACT(EPOCH FROM (COALESCE(a.discharge_time, CURRENT_TIMESTAMP) - a.admission_time)) / 86400, 1) as length_of_stay_days
      FROM admissions a
      JOIN patients p ON p.patient_id = a.patient_id
      LEFT JOIN communication c ON c.contact_id = p.contact_id
      LEFT JOIN beds b ON b.bed_id = a.bed_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      LEFT JOIN wards w ON b.ward_code = w.ward_code OR r.ward_code = w.ward_code
      LEFT JOIN floors f ON w.floor_id = f.floor_id
      LEFT JOIN buildings bu ON f.building_id = bu.building_id
      LEFT JOIN employees e ON e.employee_id = a.doctor_id
      LEFT JOIN departments d ON d.dept_id = a.department_id
      WHERE ${whereClause}
      ORDER BY a.admission_time DESC
      LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
    `;
    params.push(parseInt(limit, 10), offset);

    const result = await pool.query(dataQuery, params);

    return res.status(200).json({
      success: true,
      data: result.rows,
      pagination: {
        total: totalRecords,
        page: parseInt(page, 10),
        limit: parseInt(limit, 10),
        total_pages: Math.ceil(totalRecords / parseInt(limit, 10)) || 1,
      },
    });
  } catch (error) {
    console.error("Error fetching admitted patients:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch admitted patients", error: error.message });
  }
};

/* =========================================================================
   4. 360° IPD PATIENT PROFILE & INTEGRATED SUBMODULES
   ========================================================================= */

export const getIPDPatientProfile = async (req, res) => {
  try {
    const { admission_id } = req.params;
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);

    // 1. Admission Details
    const admQuery = `
      SELECT 
        a.*,
        p.first_name, p.last_name, p.umr_no, p.gender, p.date_of_birth, p.age, p.blood_group,
        p.allergies, p.attender_name, p.attender_ph_no,
        c.phone_number, c.email_id,
        addr.address_line1, addr.city, addr.state, addr.postal_code,
        b.bed_number, b.bed_type, b.status as bed_status,
        r.room_name, r.room_type,
        w.ward_name, w.ward_code,
        f.floor_name,
        bu.building_name,
        CONCAT(e.first_name, ' ', e.last_name) as doctor_name,
        e.specialization as doctor_specialization,
        d.department as department_name,
        ROUND(EXTRACT(EPOCH FROM (COALESCE(a.discharge_time, CURRENT_TIMESTAMP) - a.admission_time)) / 86400, 1) as length_of_stay_days
      FROM admissions a
      JOIN patients p ON p.patient_id = a.patient_id
      LEFT JOIN communication c ON c.contact_id = p.contact_id
      LEFT JOIN address addr ON addr.address_id = p.address_id
      LEFT JOIN beds b ON b.bed_id = a.bed_id
      LEFT JOIN rooms r ON b.room_code = r.room_code
      LEFT JOIN wards w ON b.ward_code = w.ward_code OR r.ward_code = w.ward_code
      LEFT JOIN floors f ON w.floor_id = f.floor_id
      LEFT JOIN buildings bu ON f.building_id = bu.building_id
      LEFT JOIN employees e ON e.employee_id = a.doctor_id
      LEFT JOIN departments d ON d.dept_id = a.department_id
      WHERE a.admission_id = $1 AND a.hospital_id = $2
    `;
    const admRes = await pool.query(admQuery, [admission_id, hospital_id]);
    if (admRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Admission record not found" });
    }
    const admission = admRes.rows[0];

    // 2. Vitals Timeline for this Admission
    const vitalsRes = await pool.query(
      `SELECT iv.*, CONCAT(e.first_name, ' ', e.last_name) as recorded_by_name
       FROM ipd_vitals iv
       LEFT JOIN employees e ON e.employee_id = iv.recorded_by
       WHERE iv.admission_id = $1 OR (iv.patient_id = $2 AND iv.recorded_at >= $3)
       ORDER BY iv.recorded_at DESC LIMIT 100`,
      [admission_id, admission.patient_id, admission.admission_time]
    );

    // 3. Nursing Assessment
    const assessmentRes = await pool.query(
      `SELECT ina.*, CONCAT(e.first_name, ' ', e.last_name) as assessed_by_name
       FROM ipd_nursing_assessments ina
       LEFT JOIN employees e ON e.employee_id = ina.assessed_by
       WHERE ina.admission_id = $1`,
      [admission_id]
    );

    // 4. Nursing Notes & Shift Rounds for this Admission
    const nursingNotesRes = await pool.query(
      `SELECT 
         ncn.*,
         COALESCE(ncn.vital_signs->>'shift', 'Morning') AS shift,
         COALESCE(ncn.vital_signs->>'patient_condition', 'Stable') AS patient_condition,
         ncn.vital_signs->'intake_output' AS intake_output,
         COALESCE(ncn.vital_signs->>'interventions', '') AS interventions,
         CONCAT(e.first_name, ' ', e.last_name) as nurse_name
       FROM nursing_care_notes ncn
       LEFT JOIN employees e ON e.employee_id = ncn.created_by
       WHERE ($1::integer IS NOT NULL AND ncn.casesheet_id = $1)
          OR (ncn.vital_signs->>'admission_id' ~ '^[0-9]+$' AND (ncn.vital_signs->>'admission_id')::integer = $4)
          OR (ncn.patient_id = $2 AND ncn.created_at >= $3)
       ORDER BY ncn.note_date DESC LIMIT 100`,
      [admission.case_sheet_id || null, admission.patient_id, admission.admission_time, admission_id]
    );

    // 5. Doctor Rounds & Progress Notes (SOAP) for this Admission
    const doctorRoundsRes = await pool.query(
      `SELECT dpn.*, CONCAT(e.first_name, ' ', e.last_name) as doctor_name
       FROM patient_daily_progress_notes dpn
       LEFT JOIN employees e ON e.employee_id = dpn.created_by
       WHERE dpn.patient_id = $1 AND dpn.created_at >= $2
       ORDER BY dpn.progress_date DESC LIMIT 100`,
      [admission.patient_id, admission.admission_time]
    );

    // 6. Medication Administration Record (MAR)
    const marRes = await pool.query(
      `SELECT mar.*, CONCAT(e.first_name, ' ', e.last_name) as nurse_name
       FROM ipd_mar_administrations mar
       LEFT JOIN employees e ON e.employee_id = mar.nurse_id
       WHERE mar.admission_id = $1
       ORDER BY mar.scheduled_time DESC LIMIT 100`,
      [admission_id]
    );

    // 7. Pharmacy Prescriptions & Dispenses
    const pharmacyRes = await pool.query(
      `SELECT pd.*, sm.store_name, bi.invoice_number
       FROM pharmacy_dispenses pd
       LEFT JOIN store_master sm ON sm.store_id = pd.store_id
       LEFT JOIN billing_invoice bi ON bi.id = pd.invoice_id
       WHERE pd.patient_id = $1 AND (pd.admission_id = $2 OR pd.created_at >= $3)
       ORDER BY pd.created_at DESC`,
      [admission.patient_id, admission_id, admission.admission_time]
    );

    // 8. Laboratory Orders
    const labOrdersRes = await pool.query(
      `SELECT io.*, CONCAT(e.first_name, ' ', e.last_name) as ordered_by_name
       FROM investigation_orders io
       LEFT JOIN employees e ON e.employee_id = io.ordered_by
       WHERE io.patient_id = $1 AND io.created_at >= $2
       ORDER BY io.created_at DESC`,
      [admission.patient_id, admission.admission_time]
    );

    // 9. Bed Transfer History
    const transfersRes = await pool.query(
      `SELECT 
         bt.*,
         b_from.bed_number as from_bed_number,
         b_from.bed_type as from_bed_type,
         w_from.ward_name as from_ward_name,
         b_to.bed_number as to_bed_number,
         b_to.bed_type as to_bed_type,
         w_to.ward_name as to_ward_name,
         CONCAT(e.first_name, ' ', e.last_name) as requested_by_name
       FROM ipd_bed_transfers bt
       LEFT JOIN beds b_from ON b_from.bed_id = bt.from_bed_id
       LEFT JOIN wards w_from ON w_from.ward_code = b_from.ward_code
       LEFT JOIN beds b_to ON b_to.bed_id = bt.to_bed_id
       LEFT JOIN wards w_to ON w_to.ward_code = b_to.ward_code
       LEFT JOIN employees e ON e.employee_id = bt.requested_by
       WHERE bt.admission_id = $1 OR (bt.patient_id = $2 AND bt.transferred_at >= $3)
       ORDER BY bt.transferred_at DESC`,
      [admission_id, admission.patient_id, admission.admission_time]
    );

    // 10. Departmental Clearances
    const clearancesRes = await pool.query(
      `SELECT idc.*, CONCAT(e.first_name, ' ', e.last_name) as cleared_by_name
       FROM ipd_department_clearances idc
       LEFT JOIN employees e ON e.employee_id = idc.cleared_by
       WHERE idc.admission_id = $1
       ORDER BY idc.clearance_id ASC`,
      [admission_id]
    );

    // 11. Discharge Summary (if generated)
    const dischargeRes = await pool.query(
      `SELECT ds.*, CONCAT(e.first_name, ' ', e.last_name) as doctor_name
       FROM discharge_summaries ds
       LEFT JOIN employees e ON e.employee_id = ds.created_by
       WHERE ds.admission_id = $1`,
      [admission_id]
    );

    // 12. Billing & Deposits
    const invoicesRes = await pool.query(
      `SELECT bi.*, 
         COALESCE(json_agg(json_build_object(
           'item_id', bii.id,
           'service_name', bii.service_name,
           'quantity', bii.quantity,
           'unit_price', bii.unit_price,
           'total_price', bii.total_price
         )) FILTER (WHERE bii.id IS NOT NULL), '[]') as items
       FROM billing_invoice bi
       LEFT JOIN billing_invoice_items bii ON bii.invoice_id = bi.id
       WHERE bi.patient_id = $1 AND (bi.admission_id = $2 OR bi.created_at >= $3)
       GROUP BY bi.id
       ORDER BY bi.created_at DESC`,
      [admission.patient_id, admission_id, admission.admission_time]
    );

    const depositsRes = await pool.query(
      `SELECT ap.*, CONCAT(e.first_name, ' ', e.last_name) as received_by_name
       FROM advance_payments ap
       LEFT JOIN employees e ON e.employee_id = ap.received_by
       WHERE ap.patient_id = $1 AND (ap.admission_id = $2 OR ap.received_at >= $3)
       ORDER BY ap.received_at DESC`,
      [admission.patient_id, admission_id, admission.admission_time]
    );

    // Compute Financial Summary
    let totalInvoiced = 0;
    let totalPaid = 0;
    for (const inv of invoicesRes.rows) {
      const net = parseFloat(inv.final_amount || inv.total_amount || 0);
      totalInvoiced += net;
      if (inv.is_paid) {
        totalPaid += net;
      }
    }
    let totalDeposits = 0;
    for (const dep of depositsRes.rows) {
      if (dep.is_clear) {
        totalDeposits += parseFloat(dep.amount || 0);
      }
    }
    const netOutstanding = Math.max(0, totalInvoiced - (totalPaid + totalDeposits));

    return res.status(200).json({
      success: true,
      data: {
        admission,
        vitals: vitalsRes.rows,
        nursing_assessment: assessmentRes.rows[0] || null,
        nursing_notes: nursingNotesRes.rows,
        doctor_rounds: doctorRoundsRes.rows,
        mar: marRes.rows,
        pharmacy_dispenses: pharmacyRes.rows,
        lab_orders: labOrdersRes.rows,
        bed_transfers: transfersRes.rows,
        clearances: clearancesRes.rows,
        discharge_summary: dischargeRes.rows[0] || null,
        billing: {
          invoices: invoicesRes.rows,
          deposits: depositsRes.rows,
          summary: {
            total_invoiced: totalInvoiced,
            total_paid: totalPaid,
            total_deposits: totalDeposits,
            net_outstanding: netOutstanding,
            is_settled: netOutstanding === 0,
          },
        },
      },
    });
  } catch (error) {
    console.error("Error fetching IPD patient profile:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch patient profile", error: error.message });
  }
};

/* =========================================================================
   5. BED MANAGEMENT, SELECTION & TRANSFER
   ========================================================================= */

// Atomically transfer a patient to another bed
export const transferPatientBed = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { admission_id, new_bed_id, transfer_reason, requested_by, notes } = req.body;
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const resolvedUser = parseInt(requested_by || req.user?.employee_id || req.user?.id || 1, 10);

    if (!admission_id || !new_bed_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "admission_id and new_bed_id are required" });
    }

    // 1. Get and lock current admission
    const admRes = await client.query(
      `SELECT a.*, p.patient_id, p.first_name, p.last_name 
       FROM admissions a 
       JOIN patients p ON p.patient_id = a.patient_id 
       WHERE a.admission_id = $1 AND a.hospital_id = $2 FOR UPDATE OF a`,
      [admission_id, hospital_id]
    );

    if (admRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Admission record not found" });
    }

    const admission = admRes.rows[0];
    if (admission.status !== "admitted" || admission.discharge_time) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Cannot transfer a discharged patient" });
    }

    const oldBedId = admission.bed_id;
    if (parseInt(oldBedId, 10) === parseInt(new_bed_id, 10)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Target bed is the same as the current bed" });
    }

    // 2. Lock and validate new bed
    const newBedRes = await client.query(
      `SELECT b.*, w.ward_name, r.room_name 
       FROM beds b
       LEFT JOIN wards w ON b.ward_code = w.ward_code
       LEFT JOIN rooms r ON b.room_code = r.room_code
       WHERE b.bed_id = $1 AND b.hospital_id = $2 FOR UPDATE OF b`,
      [new_bed_id, hospital_id]
    );

    if (newBedRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Target bed not found" });
    }

    const newBed = newBedRes.rows[0];
    if (newBed.status !== "Available") {
      await client.query("ROLLBACK");
      return res.status(400).json({
        success: false,
        message: `Target bed ${newBed.bed_number} is not available (Current status: ${newBed.status})`,
      });
    }

    // 3. End old bed allocation and mark old bed as 'Cleaning'
    await client.query(
      `UPDATE bed_allocations 
       SET allocation_end = CURRENT_TIMESTAMP, 
           notes = COALESCE(notes, '') || ' | Transferred to Bed ' || $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE patient_id = $2 AND bed_id = $3 AND allocation_end IS NULL`,
      [newBed.bed_number, admission.patient_id, oldBedId]
    );

    await client.query(
      `UPDATE beds SET status = 'Cleaning', is_occupied = false, updated_on = CURRENT_TIMESTAMP WHERE bed_id = $1`,
      [oldBedId]
    );

    // 4. Create new bed allocation and mark new bed as 'Occupied'
    await client.query(
      `INSERT INTO bed_allocations (
        bed_id, patient_id, allocation_start, notes, created_at, updated_at
      ) VALUES ($1, $2, CURRENT_TIMESTAMP, $3, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)`,
      [new_bed_id, admission.patient_id, notes || `Transferred from Bed ${oldBedId}`]
    );

    await client.query(
      `UPDATE beds SET status = 'Occupied', is_occupied = true, updated_on = CURRENT_TIMESTAMP WHERE bed_id = $1`,
      [new_bed_id]
    );

    // 5. Update admission bed_id
    await client.query(
      `UPDATE admissions SET bed_id = $1, updated_at = CURRENT_TIMESTAMP WHERE admission_id = $2`,
      [new_bed_id, admission_id]
    );

    // 6. Log transfer history in ipd_bed_transfers
    const transferLogRes = await client.query(
      `INSERT INTO ipd_bed_transfers (
        hospital_id, admission_id, patient_id, from_bed_id, to_bed_id, transfer_reason, requested_by, transferred_at, notes
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, $8)
      RETURNING *`,
      [hospital_id, admission_id, admission.patient_id, oldBedId, new_bed_id, transfer_reason, resolvedUser, notes]
    );

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: `Patient transferred to Bed ${newBed.bed_number} successfully. Previous bed is now marked for Cleaning.`,
      data: {
        transfer: transferLogRes.rows[0],
        new_bed: newBed,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error transferring patient bed:", error);
    return res.status(500).json({ success: false, message: "Bed transfer failed", error: error.message });
  } finally {
    client.release();
  }
};

// Release cleaned bed back to Available (Housekeeping confirmation)
export const markBedCleanedAndAvailable = async (req, res) => {
  try {
    const { bed_id } = req.params;
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);

    const bedRes = await pool.query(
      `UPDATE beds 
       SET status = 'Available', is_occupied = false, updated_on = CURRENT_TIMESTAMP 
       WHERE bed_id = $1 AND hospital_id = $2 AND status = 'Cleaning'
       RETURNING *`,
      [bed_id, hospital_id]
    );

    if (bedRes.rows.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Bed is not in 'Cleaning' status or does not exist in this hospital.",
      });
    }

    return res.status(200).json({
      success: true,
      message: `Bed ${bedRes.rows[0].bed_number} is now clean and Available for new admissions.`,
      data: bedRes.rows[0],
    });
  } catch (error) {
    console.error("Error releasing cleaned bed:", error);
    return res.status(500).json({ success: false, message: "Failed to release bed", error: error.message });
  }
};

/* =========================================================================
   6. NURSING MANAGEMENT: ASSESSMENTS, VITALS & MAR
   ========================================================================= */

// Record Initial Nursing Assessment
export const recordNursingAssessment = async (req, res) => {
  try {
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      admission_id,
      patient_id,
      condition_on_arrival,
      chief_complaints,
      medical_history,
      surgical_history,
      allergies,
      current_medications,
      pain_assessment,
      fall_risk_score,
      fall_risk_level,
      pressure_injury_risk,
      mobility_status,
      nutritional_status,
      nursing_care_plan,
      assessed_by,
    } = req.body;

    if (!admission_id || !patient_id) {
      return res.status(400).json({ success: false, message: "admission_id and patient_id are required" });
    }

    const query = `
      INSERT INTO ipd_nursing_assessments (
        hospital_id, admission_id, patient_id, condition_on_arrival, chief_complaints,
        medical_history, surgical_history, allergies, current_medications, pain_assessment,
        fall_risk_score, fall_risk_level, pressure_injury_risk, mobility_status,
        nutritional_status, nursing_care_plan, assessed_by, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, CURRENT_TIMESTAMP)
      ON CONFLICT (admission_id) DO UPDATE SET
        condition_on_arrival = EXCLUDED.condition_on_arrival,
        chief_complaints = EXCLUDED.chief_complaints,
        medical_history = EXCLUDED.medical_history,
        surgical_history = EXCLUDED.surgical_history,
        allergies = EXCLUDED.allergies,
        current_medications = EXCLUDED.current_medications,
        pain_assessment = EXCLUDED.pain_assessment,
        fall_risk_score = EXCLUDED.fall_risk_score,
        fall_risk_level = EXCLUDED.fall_risk_level,
        pressure_injury_risk = EXCLUDED.pressure_injury_risk,
        mobility_status = EXCLUDED.mobility_status,
        nutritional_status = EXCLUDED.nutritional_status,
        nursing_care_plan = EXCLUDED.nursing_care_plan,
        assessed_by = EXCLUDED.assessed_by
      RETURNING *
    `;

    const result = await pool.query(query, [
      hospital_id,
      admission_id,
      patient_id,
      condition_on_arrival || "",
      chief_complaints || "",
      medical_history || "",
      surgical_history || "",
      allergies || "",
      current_medications || "",
      pain_assessment ? JSON.stringify(pain_assessment) : null,
      fall_risk_score ? parseInt(fall_risk_score, 10) : 0,
      fall_risk_level || "Low",
      pressure_injury_risk || "Low",
      mobility_status || "Ambulatory",
      nutritional_status || "Normal",
      nursing_care_plan || "",
      assessed_by || req.user?.employee_id || 1,
    ]);

    return res.status(201).json({
      success: true,
      message: "Nursing assessment recorded successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error recording nursing assessment:", error);
    return res.status(500).json({ success: false, message: "Failed to record nursing assessment", error: error.message });
  }
};

// Record IPD Vitals Observation
export const recordIPDVitals = async (req, res) => {
  try {
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      admission_id,
      patient_id,
      temperature,
      blood_pressure_systolic,
      blood_pressure_diastolic,
      pulse_rate,
      heart_rate,
      respiratory_rate,
      spo2,
      blood_glucose,
      blood_sugar,
      pain_score,
      pain_level,
      height_cm,
      height,
      weight_kg,
      weight,
      notes,
      recorded_by,
      recorded_at,
    } = req.body;

    if (!admission_id || !patient_id) {
      return res.status(400).json({ success: false, message: "admission_id and patient_id are required" });
    }

    const resolvedPulse = pulse_rate !== undefined && pulse_rate !== '' ? pulse_rate : (heart_rate !== undefined && heart_rate !== '' ? heart_rate : null);
    const resolvedGlucose = blood_glucose !== undefined && blood_glucose !== '' ? blood_glucose : (blood_sugar !== undefined && blood_sugar !== '' ? blood_sugar : null);
    const resolvedPain = pain_score !== undefined && pain_score !== '' ? pain_score : (pain_level !== undefined && pain_level !== '' ? pain_level : null);
    const resolvedHeight = height_cm !== undefined && height_cm !== '' ? height_cm : (height !== undefined && height !== '' ? height : null);
    const resolvedWeight = weight_kg !== undefined && weight_kg !== '' ? weight_kg : (weight !== undefined && weight !== '' ? weight : null);

    const query = `
      INSERT INTO ipd_vitals (
        hospital_id, admission_id, patient_id, recorded_at,
        temperature, blood_pressure_systolic, blood_pressure_diastolic,
        pulse_rate, respiratory_rate, spo2, blood_glucose, pain_score,
        height_cm, weight_kg, recorded_by, notes, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const result = await pool.query(query, [
      hospital_id,
      admission_id,
      patient_id,
      recorded_at || new Date(),
      temperature ? parseFloat(temperature) : null,
      blood_pressure_systolic ? parseInt(blood_pressure_systolic, 10) : null,
      blood_pressure_diastolic ? parseInt(blood_pressure_diastolic, 10) : null,
      resolvedPulse ? parseInt(resolvedPulse, 10) : null,
      respiratory_rate ? parseInt(respiratory_rate, 10) : null,
      spo2 ? parseFloat(spo2) : null,
      resolvedGlucose ? parseFloat(resolvedGlucose) : null,
      resolvedPain !== null ? parseInt(resolvedPain, 10) : null,
      resolvedHeight ? parseFloat(resolvedHeight) : null,
      resolvedWeight ? parseFloat(resolvedWeight) : null,
      recorded_by || req.user?.employee_id || 1,
      notes || "",
    ]);

    // Also mirror to opd_vitals so vitals graphs and longitudinal health charts reflect IPD observations
    try {
      const admRes = await pool.query(
        `SELECT case_sheet_id FROM admissions WHERE admission_id = $1`,
        [admission_id]
      );
      const caseSheetId = admRes.rows[0]?.case_sheet_id || null;

      await pool.query(
        `INSERT INTO opd_vitals (
          hospital_id, patient_id, admission_id, casesheet_id, source,
          temperature, blood_pressure_systolic, blood_pressure_diastolic,
          heart_rate, respiratory_rate, spo2, blood_glucose, pain_score,
          height, weight, created_by, notes, created_at, updated_at
        ) VALUES ($1, $2, $3, $4, 'IPD', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $17)`,
        [
          hospital_id,
          patient_id,
          admission_id,
          caseSheetId,
          temperature ? parseFloat(temperature) : null,
          blood_pressure_systolic ? parseInt(blood_pressure_systolic, 10) : null,
          blood_pressure_diastolic ? parseInt(blood_pressure_diastolic, 10) : null,
          resolvedPulse ? parseInt(resolvedPulse, 10) : null,
          respiratory_rate ? parseInt(respiratory_rate, 10) : null,
          spo2 ? parseFloat(spo2) : null,
          resolvedGlucose ? parseFloat(resolvedGlucose) : null,
          resolvedPain !== null ? parseInt(resolvedPain, 10) : null,
          resolvedHeight ? parseFloat(resolvedHeight) : null,
          resolvedWeight ? parseFloat(resolvedWeight) : null,
          recorded_by || req.user?.employee_id || 1,
          notes || "",
          recorded_at || new Date(),
        ]
      );
    } catch (mirrorErr) {
      console.warn("Could not mirror IPD vitals into opd_vitals:", mirrorErr.message);
    }

    return res.status(201).json({
      success: true,
      message: "Vitals recorded successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error recording IPD vitals:", error);
    return res.status(500).json({ success: false, message: "Failed to record vitals", error: error.message });
  }
};

// Record Medication Administration Record (MAR)
export const recordMARAdministration = async (req, res) => {
  try {
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      admission_id,
      patient_id,
      prescription_item_id,
      medicine_name,
      dosage,
      route,
      scheduled_time,
      administered_time,
      nurse_id,
      status = "GIVEN",
      reason_missed,
      notes,
    } = req.body;

    if (!admission_id || !patient_id || !medicine_name) {
      return res.status(400).json({ success: false, message: "admission_id, patient_id, and medicine_name are required" });
    }

    const query = `
      INSERT INTO ipd_mar_administrations (
        hospital_id, admission_id, patient_id, prescription_item_id,
        medicine_name, dosage, route, scheduled_time, administered_time,
        nurse_id, status, reason_missed, notes, created_at
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, CURRENT_TIMESTAMP)
      RETURNING *
    `;

    const result = await pool.query(query, [
      hospital_id,
      admission_id,
      patient_id,
      prescription_item_id || null,
      medicine_name,
      dosage || "",
      route || "Oral",
      scheduled_time || new Date(),
      administered_time || (status === "GIVEN" ? new Date() : null),
      nurse_id || req.user?.employee_id || 1,
      status,
      reason_missed || "",
      notes || "",
    ]);

    return res.status(201).json({
      success: true,
      message: "Medication administration recorded successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error recording MAR:", error);
    return res.status(500).json({ success: false, message: "Failed to record MAR", error: error.message });
  }
};

/* =========================================================================
   7. DOCTOR ROUNDS & CLINICAL ORDERS
   ========================================================================= */

// Get Doctor Daily Rounds
export const getIPDDoctorRounds = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { admission_id, patient_id, doctor_id, round_type, patient_condition, date, search } = req.query;

    let query = `
      SELECT 
        pdpn.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no,
        p.gender,
        p.age,
        p.blood_group,
        a.admission_number,
        a.admission_time,
        a.bed_id,
        b.bed_number,
        w.ward_name,
        r.room_name,
        CONCAT(doc.first_name, ' ', doc.last_name) as doctor_name,
        doc.specialization as doctor_specialization,
        CONCAT(creator.first_name, ' ', creator.last_name) as recorded_by_name,
        pr.status as pharmacy_request_status,
        pr.priority as pharmacy_request_priority,
        sm.store_name as pharmacy_store_name
      FROM patient_daily_progress_notes pdpn
      JOIN patients p ON p.patient_id = pdpn.patient_id
      LEFT JOIN admissions a ON a.admission_id = pdpn.admission_id
      LEFT JOIN beds b ON b.bed_id = a.bed_id
      LEFT JOIN wards w ON w.ward_code = b.ward_code
      LEFT JOIN rooms r ON r.room_code = b.room_code
      LEFT JOIN employees doc ON doc.employee_id = pdpn.doctor_id
      LEFT JOIN employees creator ON creator.employee_id = pdpn.created_by
      LEFT JOIN pharmacy_requests pr ON pr.request_id = pdpn.pharmacy_request_id
      LEFT JOIN store_master sm ON sm.store_id = pdpn.pharmacy_store_id
      WHERE pdpn.hospital_id = $1
    `;
    const params = [hospital_id];
    let paramIndex = 2;

    if (admission_id) {
      query += ` AND pdpn.admission_id = $${paramIndex++}`;
      params.push(admission_id);
    }
    if (patient_id) {
      query += ` AND pdpn.patient_id = $${paramIndex++}`;
      params.push(patient_id);
    }
    if (doctor_id) {
      query += ` AND pdpn.doctor_id = $${paramIndex++}`;
      params.push(doctor_id);
    }
    if (round_type && round_type !== 'all') {
      query += ` AND pdpn.round_type = $${paramIndex++}`;
      params.push(round_type);
    }
    if (patient_condition && patient_condition !== 'all') {
      query += ` AND pdpn.patient_condition = $${paramIndex++}`;
      params.push(patient_condition);
    }
    if (date) {
      query += ` AND DATE(pdpn.progress_date) = $${paramIndex++}`;
      params.push(date);
    }
    if (search) {
      query += ` AND (
        p.first_name ILIKE $${paramIndex} OR
        p.last_name ILIKE $${paramIndex} OR
        p.umr_no ILIKE $${paramIndex} OR
        a.admission_number ILIKE $${paramIndex} OR
        b.bed_number ILIKE $${paramIndex} OR
        CONCAT(doc.first_name, ' ', doc.last_name) ILIKE $${paramIndex} OR
        pdpn.pharmacy_request_number ILIKE $${paramIndex}
      )`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` ORDER BY pdpn.progress_date DESC, pdpn.progress_id DESC`;

    const result = await pool.query(query, params);
    return res.status(200).json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    console.error("Error fetching IPD doctor rounds:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch doctor rounds", error: error.message });
  }
};

// Create Comprehensive Doctor Daily Round with Investigations and Pharmacy Ward Indent
export const createIPDDoctorRound = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      admission_id,
      patient_id,
      doctor_id,
      casesheet_id,
      round_date,
      round_type = "Morning Round",
      patient_condition = "Stable",
      subjective,
      objective,
      vital_signs,
      systemic_examination,
      assessment,
      plan,
      progress_notes,
      investigations_ordered,
      investigation_findings,
      diet_advice = "Normal Diet",
      nursing_instructions,
      medications_prescribed,
      pharmacy_store_id,
      pharmacy_priority = "NORMAL",
      created_by
    } = req.body;

    if (!patient_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "patient_id is required" });
    }

    const resolvedDoctorId = doctor_id ? parseInt(doctor_id, 10) : parseInt(created_by || req.user?.employee_id || 1, 10);
    const resolvedCreatorId = parseInt(created_by || req.user?.employee_id || req.user?.id || 1, 10);
    const roundTimestamp = round_date || new Date();

    // 1. Process Pharmacy Ward Request if medications were prescribed
    let createdPharmacyRequestId = null;
    let createdPharmacyRequestNumber = null;
    let targetStoreId = pharmacy_store_id ? parseInt(pharmacy_store_id, 10) : null;

    const hasMeds = Array.isArray(medications_prescribed) && medications_prescribed.length > 0;

    if (hasMeds) {
      // If targetStoreId not provided, find default active pharmacy store
      if (!targetStoreId) {
        const storeRes = await client.query(
          `SELECT store_id FROM store_master WHERE (hospital_id = $1 OR hospital_id IS NULL) AND is_active = TRUE AND store_type ILIKE '%pharmacy%' ORDER BY store_id ASC LIMIT 1`,
          [hospital_id]
        );
        if (storeRes.rows.length > 0) {
          targetStoreId = storeRes.rows[0].store_id;
        } else {
          const anyStore = await client.query(`SELECT store_id FROM store_master WHERE is_active = TRUE LIMIT 1`);
          if (anyStore.rows.length > 0) targetStoreId = anyStore.rows[0].store_id;
        }
      }

      if (targetStoreId) {
        // Generate request number: PREQ-YYYYMMDD-XXXX
        const today = new Date();
        const dateStr = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
        const countRes = await client.query(
          `SELECT COUNT(*) as count FROM pharmacy_requests WHERE hospital_id = $1 AND DATE(created_at) = CURRENT_DATE`,
          [hospital_id]
        );
        const count = parseInt(countRes.rows[0]?.count || 0, 10) + 1;
        createdPharmacyRequestNumber = `PREQ-${dateStr}-${String(count).padStart(4, '0')}`;

        // Create pharmacy_requests record
        const reqNotes = `Ward Indent via Doctor Round (${round_type}) - Diet: ${diet_advice || 'Standard'}. ${plan ? 'Plan: ' + plan.slice(0, 100) : ''}`;
        const prRes = await client.query(
          `INSERT INTO pharmacy_requests (
            request_number, hospital_id, requesting_department_id, store_id,
            patient_id, admission_id, casesheet_id, priority, status,
            request_notes, requested_by, created_at, updated_at
          ) VALUES ($1, $2, NULL, $3, $4, $5, $6, $7, 'PENDING', $8, $9, NOW(), NOW())
          RETURNING request_id`,
          [
            createdPharmacyRequestNumber,
            hospital_id,
            targetStoreId,
            patient_id,
            admission_id || null,
            casesheet_id || null,
            pharmacy_priority || 'NORMAL',
            reqNotes,
            resolvedDoctorId,
          ]
        );

        createdPharmacyRequestId = prRes.rows[0].request_id;

        // Insert items into pharmacy_request_items
        for (const med of medications_prescribed) {
          const qty = parseInt(med.quantity || med.requested_quantity || 1, 10);
          const notesText = [
            med.dosage ? `Dose: ${med.dosage}` : '',
            med.form ? `Form: ${med.form}` : '',
            med.route ? `Route: ${med.route}` : '',
            med.frequency ? `Freq: ${med.frequency}` : '',
            med.duration ? `Duration: ${med.duration}` : '',
            med.instructions ? `Note: ${med.instructions}` : ''
          ].filter(Boolean).join(' | ');

          const medItemId = med.item_id ? parseInt(med.item_id, 10) : null;

          await client.query(
            `INSERT INTO pharmacy_request_items (
              request_id, item_id, item_varient_id, requested_quantity, approved_quantity,
              dispensed_quantity, status, notes, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $4, 0, 'PENDING', $5, NOW(), NOW())`,
            [
              createdPharmacyRequestId,
              medItemId || 1,
              med.item_varient_id || null,
              qty > 0 ? qty : 1,
              `${med.item_name || 'Prescribed Medicine'} [${notesText}]`
            ]
          );
        }
      }
    }

    // 2. Insert into patient_daily_progress_notes
    const insertRoundQuery = `
      INSERT INTO patient_daily_progress_notes (
        hospital_id, patient_id, admission_id, casesheet_id,
        progress_date, doctor_id, round_type, patient_condition,
        subjective, objective, assessment, plan, progress_notes,
        vital_signs, systemic_examination, investigations_ordered,
        investigation_findings, diet_advice, nursing_instructions,
        medications_prescribed, pharmacy_request_id, pharmacy_request_number,
        pharmacy_store_id, patient_progress_status, created_by, created_at
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $8,
        $9, $10, $11, $12, $13,
        $14, $15, $16,
        $17, $18, $19,
        $20, $21, $22,
        $23, 'Ongoing', $24, CURRENT_TIMESTAMP
      )
      RETURNING *
    `;

    const roundRes = await client.query(insertRoundQuery, [
      hospital_id,
      patient_id,
      admission_id || null,
      casesheet_id || null,
      roundTimestamp,
      resolvedDoctorId,
      round_type,
      patient_condition,
      subjective || "",
      objective || "",
      assessment || "",
      plan || "",
      progress_notes || "",
      vital_signs ? JSON.stringify(vital_signs) : null,
      systemic_examination ? JSON.stringify(systemic_examination) : null,
      investigations_ordered ? JSON.stringify(investigations_ordered) : null,
      investigation_findings || "",
      diet_advice || "Normal Diet",
      nursing_instructions || "",
      medications_prescribed ? JSON.stringify(medications_prescribed) : null,
      createdPharmacyRequestId,
      createdPharmacyRequestNumber,
      targetStoreId,
      resolvedCreatorId,
    ]);

    const createdRound = roundRes.rows[0];

    // Commit primary transaction (Doctor Round & Pharmacy Indent)
    await client.query("COMMIT");

    // 3. Post-commit mirror Vitals to ipd_vitals & opd_vitals if admission_id is present
    if (admission_id && vital_signs) {
      const vHeight = parseFloat(vital_signs.height_cm || vital_signs.height) || null;
      const vWeight = parseFloat(vital_signs.weight_kg || vital_signs.weight) || null;
      try {
        await pool.query(`
          INSERT INTO ipd_vitals (
            hospital_id, admission_id, patient_id, recorded_at,
            blood_pressure_systolic, blood_pressure_diastolic, pulse_rate, temperature,
            spo2, respiratory_rate, blood_glucose,
            pain_score, height_cm, weight_kg, recorded_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        `, [
          hospital_id,
          admission_id,
          patient_id,
          roundTimestamp,
          parseInt(vital_signs.bp_systolic || vital_signs.blood_pressure_systolic) || null,
          parseInt(vital_signs.bp_diastolic || vital_signs.blood_pressure_diastolic) || null,
          parseInt(vital_signs.pulse || vital_signs.heart_rate) || null,
          parseFloat(vital_signs.temperature) || null,
          parseInt(vital_signs.spo2 || vital_signs.oxygen_saturation) || null,
          parseInt(vital_signs.respiratory_rate) || null,
          parseInt(vital_signs.blood_glucose || vital_signs.blood_sugar) || null,
          parseInt(vital_signs.pain_score || vital_signs.pain_level) || 0,
          vHeight,
          vWeight,
          resolvedDoctorId,
        ]);
      } catch (vitErr) {
        console.warn("Could not mirror vitals from doctor round to ipd_vitals:", vitErr.message);
      }

      // Also mirror to opd_vitals for patient charts and monitoring graphs
      try {
        let caseSheetId = null;
        try {
          const admRes = await pool.query(`SELECT case_sheet_id FROM admissions WHERE admission_id = $1`, [admission_id]);
          caseSheetId = admRes.rows[0]?.case_sheet_id || null;
        } catch (_) {}

        await pool.query(`
          INSERT INTO opd_vitals (
            hospital_id, patient_id, admission_id, casesheet_id, source,
            temperature, blood_pressure_systolic, blood_pressure_diastolic,
            heart_rate, respiratory_rate, spo2, blood_glucose, pain_score,
            height, weight, created_by, notes, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, 'IPD Doctor Round', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $17)
        `, [
          hospital_id,
          patient_id,
          admission_id,
          caseSheetId,
          parseFloat(vital_signs.temperature) || null,
          parseInt(vital_signs.bp_systolic || vital_signs.blood_pressure_systolic) || null,
          parseInt(vital_signs.bp_diastolic || vital_signs.blood_pressure_diastolic) || null,
          parseInt(vital_signs.pulse || vital_signs.heart_rate) || null,
          parseInt(vital_signs.respiratory_rate) || null,
          parseInt(vital_signs.spo2 || vital_signs.oxygen_saturation) || null,
          parseInt(vital_signs.blood_glucose || vital_signs.blood_sugar) || null,
          parseInt(vital_signs.pain_score || vital_signs.pain_level) || 0,
          vHeight,
          vWeight,
          resolvedDoctorId,
          "Doctor Daily Round vitals",
          roundTimestamp
        ]);
      } catch (opdErr) {
        console.warn("Could not mirror doctor round vitals to opd_vitals:", opdErr.message);
      }
    }

    // 4. Post-commit create investigation_orders if investigations were ordered
    if (Array.isArray(investigations_ordered) && investigations_ordered.length > 0) {
      for (const inv of investigations_ordered) {
        try {
          const mappedType = (inv.category || inv.test_type || 'lab').toLowerCase();
          await pool.query(`
            INSERT INTO investigation_orders (
              hospital_id, patient_id, test_type, test_name,
              priority, status, ordered_by, notes, created_at, updated_at
            ) VALUES ($1, $2, $3, $4, $5, 'ordered', $6, $7, NOW(), NOW())
          `, [
            hospital_id,
            patient_id,
            mappedType.includes('lab') ? 'lab' : 'investigation',
            inv.test_name || 'Investigation',
            (inv.priority || 'Routine').toLowerCase(),
            resolvedDoctorId,
            JSON.stringify({
              clinical_indication: inv.notes || inv.reason || '',
              ordered_in_round: createdRound.progress_id,
              admission_id: admission_id || null
            })
          ]);
        } catch (invErr) {
          console.warn("Could not insert investigation order:", invErr.message);
        }
      }
    }

    return res.status(201).json({
      success: true,
      message: "Doctor daily round recorded successfully" + (createdPharmacyRequestNumber ? ` with Pharmacy Ward Request ${createdPharmacyRequestNumber}.` : "."),
      data: createdRound,
      pharmacy_request: createdPharmacyRequestId ? {
        request_id: createdPharmacyRequestId,
        request_number: createdPharmacyRequestNumber,
        store_id: targetStoreId,
        items_count: medications_prescribed.length
      } : null
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error creating doctor round:", error);
    return res.status(500).json({ success: false, message: "Failed to record doctor round", error: error.message });
  } finally {
    client.release();
  }
};

// Update Doctor Daily Round
export const updateIPDDoctorRound = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      round_type,
      patient_condition,
      subjective,
      objective,
      assessment,
      plan,
      progress_notes,
      vital_signs,
      systemic_examination,
      investigations_ordered,
      investigation_findings,
      diet_advice,
      nursing_instructions,
      medications_prescribed
    } = req.body;

    const query = `
      UPDATE patient_daily_progress_notes SET
        round_type = COALESCE($1, round_type),
        patient_condition = COALESCE($2, patient_condition),
        subjective = COALESCE($3, subjective),
        objective = COALESCE($4, objective),
        assessment = COALESCE($5, assessment),
        plan = COALESCE($6, plan),
        progress_notes = COALESCE($7, progress_notes),
        vital_signs = COALESCE($8, vital_signs),
        systemic_examination = COALESCE($9, systemic_examination),
        investigations_ordered = COALESCE($10, investigations_ordered),
        investigation_findings = COALESCE($11, investigation_findings),
        diet_advice = COALESCE($12, diet_advice),
        nursing_instructions = COALESCE($13, nursing_instructions),
        medications_prescribed = COALESCE($14, medications_prescribed)
      WHERE progress_id = $15
      RETURNING *
    `;

    const result = await pool.query(query, [
      round_type,
      patient_condition,
      subjective,
      objective,
      assessment,
      plan,
      progress_notes,
      vital_signs ? (typeof vital_signs === 'object' ? JSON.stringify(vital_signs) : vital_signs) : null,
      systemic_examination ? (typeof systemic_examination === 'object' ? JSON.stringify(systemic_examination) : systemic_examination) : null,
      investigations_ordered ? (typeof investigations_ordered === 'object' ? JSON.stringify(investigations_ordered) : investigations_ordered) : null,
      investigation_findings,
      diet_advice,
      nursing_instructions,
      medications_prescribed ? (typeof medications_prescribed === 'object' ? JSON.stringify(medications_prescribed) : medications_prescribed) : null,
      id
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Doctor round not found" });
    }

    return res.status(200).json({ success: true, message: "Doctor round updated successfully", data: result.rows[0] });
  } catch (error) {
    console.error("Error updating doctor round:", error);
    return res.status(500).json({ success: false, message: "Failed to update doctor round", error: error.message });
  }
};

// Delete Doctor Daily Round
export const deleteIPDDoctorRound = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`DELETE FROM patient_daily_progress_notes WHERE progress_id = $1 RETURNING progress_id`, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Doctor round not found" });
    }
    return res.status(200).json({ success: true, message: "Doctor round deleted successfully" });
  } catch (error) {
    console.error("Error deleting doctor round:", error);
    return res.status(500).json({ success: false, message: "Failed to delete doctor round", error: error.message });
  }
};

// Search medicines for IPD Rounds & Prescriptions
export const searchMedicinesForIPD = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { search, store_id, limit = 30 } = req.query;

    let query = `
      SELECT 
        im.item_id,
        im.item_name,
        im.item_code,
        im.description,
        COALESCE(SUM(s.quantity), 0) as available_stock
      FROM items_master im
      LEFT JOIN stock s ON s.item_id = im.item_id AND (s.hospital_id = $1 OR s.hospital_id IS NULL)
    `;
    const params = [hospital_id];
    let paramIndex = 2;

    if (store_id && store_id !== 'all') {
      query += ` AND s.store_id = $${paramIndex++}`;
      params.push(parseInt(store_id, 10));
    }

    query += ` WHERE (im.hospital_id = $1 OR im.hospital_id IS NULL)`;

    if (search && search.trim()) {
      query += ` AND (im.item_name ILIKE $${paramIndex} OR im.item_code ILIKE $${paramIndex} OR im.description ILIKE $${paramIndex})`;
      params.push(`%${search.trim()}%`);
      paramIndex++;
    }

    query += `
      GROUP BY im.item_id, im.item_name, im.item_code, im.description
      ORDER BY im.item_name ASC
      LIMIT $${paramIndex}
    `;
    params.push(parseInt(limit, 10));

    const result = await pool.query(query, params);
    return res.status(200).json({ success: true, data: result.rows });
  } catch (error) {
    console.error("Error searching medicines for IPD:", error);
    return res.status(500).json({ success: false, message: "Failed to search medicines", error: error.message });
  }
};

// Backwards-compatible legacy recordDoctorRound
export const recordDoctorRound = createIPDDoctorRound;

/* =========================================================================
   8. DISCHARGE MANAGEMENT & CLEARANCE GATES
   ========================================================================= */

// Update Department Clearance Status
export const updateDepartmentClearance = async (req, res) => {
  try {
    const { admission_id, department } = req.params;
    const { is_cleared, remarks, cleared_by } = req.body;
    // The doctor's sign-off is a clinical decision: the front desk or a nurse cannot give it for them.
    if (/doctor/i.test(department) && !/\b(admin|doctor|physician|surgeon|consultant|resident|rmo)\b|medical officer/i.test(req.user?.role || "")) {
      return res.status(403).json({ success: false, message: "Only a doctor or the clinic admin can change the Doctor clearance" });
    }
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const resolvedUser = parseInt(cleared_by || req.user?.employee_id || req.user?.id || 1, 10);

    const query = `
      UPDATE ipd_department_clearances
      SET is_cleared = $1,
          remarks = $2,
          cleared_by = $3,
          cleared_at = CASE WHEN $1 = true THEN CURRENT_TIMESTAMP ELSE NULL END
      WHERE admission_id = $4 AND department = $5 AND hospital_id = $6
      RETURNING *
    `;

    const result = await pool.query(query, [
      is_cleared,
      remarks || "",
      resolvedUser,
      admission_id,
      department,
      hospital_id,
    ]);

    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Clearance record not found for this department" });
    }

    return res.status(200).json({
      success: true,
      message: `${department} clearance ${is_cleared ? "approved" : "revoked"} successfully`,
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error updating department clearance:", error);
    return res.status(500).json({ success: false, message: "Failed to update clearance", error: error.message });
  }
};

// Create or Update Discharge Summary
export const saveDischargeSummary = async (req, res) => {
  try {
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      admission_id,
      patient_id,
      casesheet_id,
      bed_id,
      discharge_type = "Normal",
      discharge_date,
      discharge_time,
      condition_at_discharge,
      final_diagnosis_text,
      secondary_diagnosis,
      icd_code,
      procedures_done,
      treatment_summary,
      advice_on_discharge,
      medications_prescribed,
      follow_up_instructions,
      follow_up_date,
      follow_up_required,
      diet_advice,
      lab_investigations_summary,
      chief_complaints,
      history_of_present_illness,
      past_medical_surgical_history,
      allergies,
      discharge_vitals,
      physical_examination,
      wound_care_instructions,
      emergency_warning_signs,
      consultant_doctor_id,
      referral_facility,
      cause_of_death,
      death_time,
      length_of_stay_days,
      length_of_stay_hours,
      created_by,
    } = req.body;

    if (!admission_id || !patient_id) {
      return res.status(400).json({ success: false, message: "admission_id and patient_id are required" });
    }

    // Check if summary already exists
    const checkRes = await pool.query(
      `SELECT summary_id FROM discharge_summaries WHERE admission_id = $1`,
      [admission_id]
    );

    const caseSheetId = casesheet_id || (await caseSheetFor(pool, admission_id, hospital_id));

    // Helper to format values safely for jsonb columns
    const safeJsonb = (val) => {
      if (val === null || val === undefined || val === '') return null;
      if (typeof val === 'object') return JSON.stringify(val);
      try {
        JSON.parse(val);
        return val;
      } catch (e) {
        return JSON.stringify(val);
      }
    };

    const formattedDiagnosis = safeJsonb(final_diagnosis_text);
    const formattedProcedures = safeJsonb(procedures_done);
    const formattedMeds = safeJsonb(medications_prescribed);
    const formattedDischargeVitals = safeJsonb(discharge_vitals);

    let result;
    if (checkRes.rows.length > 0) {
      const updateQuery = `
        UPDATE discharge_summaries SET
          discharge_type = $1,
          discharge_date = $2,
          discharge_time = $3,
          condition_at_discharge = $4,
          final_diagnosis_text = $5,
          secondary_diagnosis = $6,
          icd_code = $7,
          procedures_done = $8,
          treatment_summary = $9,
          advice_on_discharge = $10,
          medications_prescribed = $11,
          follow_up_instructions = $12,
          follow_up_date = $13,
          diet_advice = $14,
          lab_investigations_summary = $15,
          chief_complaints = $16,
          history_of_present_illness = $17,
          past_medical_surgical_history = $18,
          allergies = $19,
          discharge_vitals = $20,
          physical_examination = $21,
          wound_care_instructions = $22,
          emergency_warning_signs = $23,
          consultant_doctor_id = $24,
          referral_facility = $25,
          cause_of_death = $26,
          death_time = $27,
          length_of_stay_days = $28,
          length_of_stay_hours = $29,
          follow_up_required = $30,
          created_by = $31,
          updated_at = CURRENT_TIMESTAMP
        WHERE admission_id = $32
        RETURNING *
      `;
      result = await pool.query(updateQuery, [
        discharge_type,
        discharge_date || new Date(),
        discharge_time || "12:00:00",
        condition_at_discharge || "Stable",
        formattedDiagnosis,
        secondary_diagnosis || "",
        icd_code || "",
        formattedProcedures,
        treatment_summary || "",
        advice_on_discharge || "",
        formattedMeds,
        follow_up_instructions || "",
        follow_up_date || null,
        diet_advice || "",
        lab_investigations_summary || "",
        chief_complaints || "",
        history_of_present_illness || "",
        past_medical_surgical_history || "",
        allergies || "",
        formattedDischargeVitals,
        physical_examination || "",
        wound_care_instructions || "",
        emergency_warning_signs || "",
        consultant_doctor_id ? parseInt(consultant_doctor_id, 10) : null,
        referral_facility || "",
        cause_of_death || "",
        death_time || null,
        parseInt(length_of_stay_days, 10) || 0,
        parseInt(length_of_stay_hours, 10) || 0,
        Boolean(follow_up_required),
        created_by || req.user?.employee_id || 1,
        admission_id,
      ]);
    } else {
      const insertQuery = `
        INSERT INTO discharge_summaries (
          hospital_id, patient_id, casesheet_id, admission_id, bed_id,
          discharge_type, discharge_date, discharge_time, condition_at_discharge,
          final_diagnosis_text, secondary_diagnosis, icd_code, procedures_done, treatment_summary,
          advice_on_discharge, medications_prescribed, follow_up_instructions,
          follow_up_date, follow_up_required, diet_advice, lab_investigations_summary,
          chief_complaints, history_of_present_illness, past_medical_surgical_history,
          allergies, discharge_vitals, physical_examination, wound_care_instructions,
          emergency_warning_signs, consultant_doctor_id, referral_facility, cause_of_death,
          death_time, length_of_stay_days, length_of_stay_hours, created_by, created_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12, $13, $14,
          $15, $16, $17,
          $18, $19, $20, $21,
          $22, $23, $24,
          $25, $26, $27, $28,
          $29, $30, $31, $32,
          $33, $34, $35, $36, CURRENT_TIMESTAMP
        )
        RETURNING *
      `;
      result = await pool.query(insertQuery, [
        hospital_id,
        patient_id,
        caseSheetId,
        admission_id,
        bed_id || null,
        discharge_type,
        discharge_date || new Date(),
        discharge_time || "12:00:00",
        condition_at_discharge || "Stable",
        formattedDiagnosis,
        secondary_diagnosis || "",
        icd_code || "",
        formattedProcedures,
        treatment_summary || "",
        advice_on_discharge || "",
        formattedMeds,
        follow_up_instructions || "",
        follow_up_date || null,
        Boolean(follow_up_required),
        diet_advice || "",
        lab_investigations_summary || "",
        chief_complaints || "",
        history_of_present_illness || "",
        past_medical_surgical_history || "",
        allergies || "",
        formattedDischargeVitals,
        physical_examination || "",
        wound_care_instructions || "",
        emergency_warning_signs || "",
        consultant_doctor_id ? parseInt(consultant_doctor_id, 10) : null,
        referral_facility || "",
        cause_of_death || "",
        death_time || null,
        parseInt(length_of_stay_days, 10) || 0,
        parseInt(length_of_stay_hours, 10) || 0,
        created_by || req.user?.employee_id || 1,
      ]);
    }

    // Also update admissions record if diagnosis or condition is provided
    try {
      await pool.query(
        `UPDATE admissions SET diagnosis = COALESCE($1, diagnosis), discharge_condition = COALESCE($2, discharge_condition), updated_at = CURRENT_TIMESTAMP WHERE admission_id = $3`,
        [typeof final_diagnosis_text === 'string' ? final_diagnosis_text : JSON.stringify(final_diagnosis_text), condition_at_discharge, admission_id]
      );
    } catch (e) {}

    return res.status(200).json({
      success: true,
      message: "Discharge summary saved successfully",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Error saving discharge summary:", error);
    return res.status(500).json({ success: false, message: "Failed to save discharge summary", error: error.message });
  }
};

// Final Discharge Execution: Validates clearances, settles bed, updates admission status
export const executeFinalDischarge = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const { admission_id, discharge_reason, discharge_condition, bypass_clearance = false } = req.body;
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);

    if (!admission_id) {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "admission_id is required" });
    }

    // 1. Lock and validate admission
    const admRes = await client.query(
      `SELECT a.*, p.patient_id, p.first_name, p.last_name 
       FROM admissions a
       JOIN patients p ON p.patient_id = a.patient_id
       WHERE a.admission_id = $1 AND a.hospital_id = $2 FOR UPDATE OF a`,
      [admission_id, hospital_id]
    );

    if (admRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Admission record not found" });
    }

    const admission = admRes.rows[0];
    if (admission.status === "discharged") {
      await client.query("ROLLBACK");
      return res.status(400).json({ success: false, message: "Patient is already discharged" });
    }

    // 2. Validate Departmental Clearances
    if (!bypass_clearance) {
      const unclearedRes = await client.query(
        `SELECT department FROM ipd_department_clearances 
         WHERE admission_id = $1 AND is_cleared = false`,
        [admission_id]
      );

      if (unclearedRes.rows.length > 0) {
        const pendingDepts = unclearedRes.rows.map((r) => r.department).join(", ");
        await client.query("ROLLBACK");
        return res.status(400).json({
          success: false,
          message: `Cannot discharge patient: Pending clearances from [${pendingDepts}]. All departmental clearances must be approved before final discharge.`,
          pending_departments: unclearedRes.rows.map((r) => r.department),
        });
      }
    }

    // 3. Calculate Stay Hours and Bed Bill
    const admTime = new Date(admission.admission_time);
    const disTime = new Date();
    const diffMs = Math.max(0, disTime - admTime);
    const totalHours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));

    let hourlyRate = 0;
    let bedTotal = 0;
    let bedNumber = "";
    let bedType = "";

    if (admission.bed_id) {
      const bedQuery = await client.query(
        `SELECT b.bed_id, b.bed_number, b.bed_type, COALESCE(b.hourly_rate, 0) as hourly_rate
         FROM beds b
         WHERE b.bed_id = $1`,
        [admission.bed_id]
      );
      if (bedQuery.rows.length > 0) {
        const bedRow = bedQuery.rows[0];
        hourlyRate = parseFloat(bedRow.hourly_rate || 0);
        bedTotal = Math.round(totalHours * hourlyRate * 100) / 100;
        bedNumber = bedRow.bed_number;
        bedType = bedRow.bed_type || "General";
      }
    }

    // 4. Update Admission Record to 'discharged' with stay calculation
    await client.query(
      `UPDATE admissions 
       SET status = 'discharged',
           discharge_time = CURRENT_TIMESTAMP,
           discharge_reason = $1,
           discharge_condition = $2,
           total_stay_hours = $3,
           bed_hourly_rate = $4,
           total_bed_charge = $5,
           updated_at = CURRENT_TIMESTAMP
       WHERE admission_id = $6`,
      [discharge_reason || "Normal Discharge", discharge_condition || "Stable", totalHours, hourlyRate, bedTotal, admission_id]
    );

    // 5. Close Bed Allocation & Set Bed Status to 'Cleaning'
    if (admission.bed_id) {
      await client.query(
        `UPDATE bed_allocations 
         SET allocation_end = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP 
         WHERE patient_id = $1 AND bed_id = $2 AND allocation_end IS NULL`,
        [admission.patient_id, admission.bed_id]
      );

      await client.query(
        `UPDATE beds SET status = 'Cleaning', is_occupied = false, updated_on = CURRENT_TIMESTAMP WHERE bed_id = $1`,
        [admission.bed_id]
      );
    }

    // 6. Generate or Settle Billing Invoice with Bed Charges
    let invoiceId = null;
    let invoiceNumber = "";

    // Ensure service_item_mapping has a reference for billing_invoice_items
    let simServiceId = null;
    if (admission.bed_id) {
      const simRes = await client.query(
        `SELECT service_id FROM service_item_mapping WHERE service_type = 'Bed' AND service_ref_id = $1 LIMIT 1`,
        [admission.bed_id]
      );
      if (simRes.rows.length > 0) {
        simServiceId = simRes.rows[0].service_id;
      } else {
        const newSim = await client.query(
          `INSERT INTO service_item_mapping (hospital_id, service_name, service_type, service_ref_id, price, currency, valid_from, is_active, created_at)
           VALUES ($1, $2, 'Bed', $3, $4, 'INR', CURRENT_DATE, true, NOW()) RETURNING service_id`,
          [hospital_id, `Bed Accommodation - ${bedNumber || admission.bed_id} (${bedType})`, admission.bed_id, hourlyRate]
        );
        simServiceId = newSim.rows[0].service_id;
      }
    }

    const existingInv = await client.query(
      `SELECT id, invoice_number, total_amount FROM billing_invoice WHERE admission_id = $1 ORDER BY id DESC LIMIT 1`,
      [admission_id]
    );

    const lineItemTitle = `Bed Accommodation Stay (Bed #${bedNumber || admission.bed_id} - ${bedType}) - ${totalHours} hrs @ ₹${hourlyRate}/hr`;

    if (existingInv.rows.length > 0) {
      invoiceId = existingInv.rows[0].id;
      invoiceNumber = existingInv.rows[0].invoice_number;

      const itemCheck = await client.query(
        `SELECT id FROM billing_invoice_items WHERE invoice_id = $1 AND (service_name ILIKE '%Bed%Accommodation%' OR service_name ILIKE '%Bed%Stay%')`,
        [invoiceId]
      );
      if (itemCheck.rows.length > 0) {
        await client.query(
          `UPDATE billing_invoice_items 
           SET service_name = $1, quantity = $2, unit_price = $3, total_price = $4, updated_at = NOW() 
           WHERE id = $5`,
          [lineItemTitle, totalHours, hourlyRate, bedTotal, itemCheck.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
          [invoiceId, simServiceId || 1, lineItemTitle, totalHours, hourlyRate, bedTotal]
        );
      }

      const sumRes = await client.query(
        `SELECT COALESCE(SUM(total_price), 0) as total FROM billing_invoice_items WHERE invoice_id = $1`,
        [invoiceId]
      );
      const newTotal = parseFloat(sumRes.rows[0].total || bedTotal);
      await client.query(
        `UPDATE billing_invoice 
         SET total_amount = $1, final_amount = $1, total_hours = $2, bed_charges = $3, bed_id = $4, updated_at = NOW() 
         WHERE id = $5`,
        [newTotal, totalHours, bedTotal, admission.bed_id, invoiceId]
      );
    } else {
      invoiceNumber = `INV-IPD-${admission.admission_number || admission_id}`;
      const newInv = await client.query(
        `INSERT INTO billing_invoice (
           patient_id, hospital_id, admission_id, umr_number, invoice_number, invoice_date,
           total_amount, final_amount, total_hours, bed_charges, bed_id, is_paid, created_by, created_at
         ) VALUES ($1, $2, $3, $4, $5, NOW(), $6, $6, $7, $8, $9, false, $10, NOW())
         RETURNING id`,
        [
          admission.patient_id,
          hospital_id,
          admission_id,
          admission.umr_no || null,
          invoiceNumber,
          bedTotal,
          totalHours,
          bedTotal,
          admission.bed_id,
          req.user?.id || 1,
        ]
      );
      invoiceId = newInv.rows[0].id;

      await client.query(
        `INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
        [invoiceId, simServiceId || 1, lineItemTitle, totalHours, hourlyRate, bedTotal]
      );
    }

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: `Patient successfully discharged. Bed bill generated: ₹${bedTotal.toFixed(2)} (${totalHours} hrs @ ₹${hourlyRate}/hr). Bed released to 'Cleaning' status.`,
      data: {
        admission_id,
        status: "discharged",
        bed_id: admission.bed_id,
        bed_status: "Cleaning",
        invoice_number: invoiceNumber,
        total_hours_stayed: totalHours,
        bed_hourly_rate: hourlyRate,
        total_bed_charges: bedTotal,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error executing final discharge:", error);
    return res.status(500).json({ success: false, message: "Final discharge execution failed", error: error.message });
  } finally {
    client.release();
  }
};


// ==========================================
// DAILY NURSING ROUNDS ENDPOINTS
// ==========================================

export const getIPDNursingRounds = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { admission_id, patient_id, shift, date, search } = req.query;

    let query = `
      SELECT 
        ncn.note_id,
        ncn.hospital_id,
        ncn.patient_id,
        ncn.casesheet_id,
        ncn.note_date,
        ncn.observations,
        ncn.medications_administered,
        ncn.vital_signs,
        ncn.remarks,
        ncn.created_by,
        ncn.created_at,
        COALESCE(ncn.vital_signs->>'shift', 'Morning') AS shift,
        COALESCE(ncn.vital_signs->>'patient_condition', 'Stable') AS patient_condition,
        ncn.vital_signs->'intake_output' AS intake_output,
        COALESCE(ncn.vital_signs->>'interventions', '') AS interventions,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no,
        p.gender,
        p.age,
        a.admission_id,
        a.admission_number,
        a.bed_id,
        b.bed_number,
        w.ward_name,
        CONCAT(e.first_name, ' ', e.last_name) as nurse_name
      FROM nursing_care_notes ncn
      JOIN patients p ON p.patient_id = ncn.patient_id
      LEFT JOIN LATERAL (
        SELECT adm.admission_id, adm.admission_number, adm.bed_id
        FROM admissions adm
        WHERE adm.hospital_id = ncn.hospital_id
          AND (
            (ncn.vital_signs->>'admission_id' ~ '^[0-9]+$' AND adm.admission_id = (ncn.vital_signs->>'admission_id')::integer)
            OR (ncn.casesheet_id IS NOT NULL AND adm.case_sheet_id = ncn.casesheet_id)
            OR adm.patient_id = ncn.patient_id
          )
        ORDER BY
          CASE
            WHEN ncn.vital_signs->>'admission_id' ~ '^[0-9]+$' AND adm.admission_id = (ncn.vital_signs->>'admission_id')::integer THEN 0
            WHEN ncn.casesheet_id IS NOT NULL AND adm.case_sheet_id = ncn.casesheet_id THEN 1
            ELSE 2
          END,
          adm.admission_id DESC
        LIMIT 1
      ) a ON TRUE
      LEFT JOIN beds b ON b.bed_id = a.bed_id
      LEFT JOIN wards w ON w.ward_code = b.ward_code
      LEFT JOIN employees e ON e.employee_id = ncn.created_by
      WHERE ncn.hospital_id = $1
    `;
    const params = [hospital_id];
    let paramIndex = 2;

    if (admission_id) {
      query += ` AND a.admission_id = $${paramIndex++}`;
      params.push(parseInt(admission_id, 10));
    }
    if (patient_id) {
      query += ` AND ncn.patient_id = $${paramIndex++}`;
      params.push(parseInt(patient_id, 10));
    }
    if (shift && shift !== 'all') {
      query += ` AND LOWER(COALESCE(ncn.vital_signs->>'shift', 'Morning')) = LOWER($${paramIndex++})`;
      params.push(shift);
    }
    if (date) {
      query += ` AND DATE(ncn.note_date) = $${paramIndex++}`;
      params.push(date);
    }
    if (search) {
      query += ` AND (
        p.first_name ILIKE $${paramIndex} OR
        p.last_name ILIKE $${paramIndex} OR
        p.umr_no ILIKE $${paramIndex} OR
        a.admission_number ILIKE $${paramIndex} OR
        b.bed_number ILIKE $${paramIndex}
      )`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` ORDER BY ncn.note_date DESC, ncn.note_id DESC`;

    const result = await pool.query(query, params);
    return res.status(200).json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    console.error("Error fetching IPD nursing rounds:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch nursing rounds", error: error.message });
  }
};

export const createIPDNursingRound = async (req, res) => {
  try {
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      admission_id,
      patient_id,
      casesheet_id,
      shift = "Morning",
      patient_condition = "Stable",
      note_date,
      observations,
      vital_signs,
      intake_output,
      interventions,
      medications_administered,
      remarks,
      created_by
    } = req.body;

    if (!patient_id) {
      return res.status(400).json({ success: false, message: "patient_id is required" });
    }

    const parsedPatientId = parseInt(patient_id, 10);
    const parsedAdmissionId = admission_id ? parseInt(admission_id, 10) : null;
    const nurse_id = parseInt(created_by || req.user?.employee_id || req.user?.id || 1, 10);
    const roundDate = note_date || new Date();

    // Resolve required NOT NULL casesheet_id without changing DB schema
    let resolvedCasesheetId = casesheet_id ? parseInt(casesheet_id, 10) : null;
    if (!resolvedCasesheetId && parsedAdmissionId) {
      const admCs = await pool.query(
        `SELECT case_sheet_id FROM admissions WHERE admission_id = $1`,
        [parsedAdmissionId]
      );
      resolvedCasesheetId = admCs.rows[0]?.case_sheet_id || null;
    }
    if (!resolvedCasesheetId) {
      const latestCs = await pool.query(
        `SELECT casesheet_id FROM casesheets WHERE patient_id = $1 ORDER BY casesheet_id DESC LIMIT 1`,
        [parsedPatientId]
      );
      resolvedCasesheetId = latestCs.rows[0]?.casesheet_id || null;
    }
    if (!resolvedCasesheetId) {
      const createdCs = await pool.query(
        `INSERT INTO casesheets (hospital_id, patient_id, is_ipd, status) VALUES ($1, $2, true, 'open') RETURNING casesheet_id`,
        [hospital_id, parsedPatientId]
      );
      resolvedCasesheetId = createdCs.rows[0]?.casesheet_id;
      if (parsedAdmissionId && resolvedCasesheetId) {
        await pool.query(
          `UPDATE admissions SET case_sheet_id = $1 WHERE admission_id = $2 AND case_sheet_id IS NULL`,
          [resolvedCasesheetId, parsedAdmissionId]
        );
      }
    }

    let parsedVitalObj = {};
    if (vital_signs) {
      try {
        parsedVitalObj = typeof vital_signs === 'string' ? JSON.parse(vital_signs) : { ...vital_signs };
      } catch (_) {
        parsedVitalObj = {};
      }
    }
    let parsedIntakeObj = null;
    if (intake_output) {
      try {
        parsedIntakeObj = typeof intake_output === 'string' ? JSON.parse(intake_output) : intake_output;
      } catch (_) {
        parsedIntakeObj = intake_output;
      }
    }

    const storedVitalSigns = {
      ...parsedVitalObj,
      shift,
      patient_condition,
      interventions: interventions || "",
      intake_output: parsedIntakeObj,
      admission_id: parsedAdmissionId,
    };

    const insertQuery = `
      INSERT INTO nursing_care_notes (
        hospital_id, patient_id, casesheet_id,
        note_date, observations,
        vital_signs, medications_administered,
        remarks, created_by, created_at
      ) VALUES (
        $1, $2, $3,
        $4, $5,
        $6, $7,
        $8, $9, CURRENT_TIMESTAMP
      )
      RETURNING *
    `;

    const result = await pool.query(insertQuery, [
      hospital_id,
      parsedPatientId,
      resolvedCasesheetId,
      roundDate,
      observations || "",
      JSON.stringify(storedVitalSigns),
      medications_administered ? (typeof medications_administered === 'object' ? JSON.stringify(medications_administered) : medications_administered) : null,
      remarks || "",
      nurse_id
    ]);

    // Also mirror into ipd_vitals & opd_vitals if vital_signs are present and admission_id is present
    if (admission_id && vital_signs) {
      const vHeight = parseFloat(vital_signs.height_cm || vital_signs.height) || null;
      const vWeight = parseFloat(vital_signs.weight_kg || vital_signs.weight) || null;
      try {
        await pool.query(`
          INSERT INTO ipd_vitals (
            hospital_id, admission_id, patient_id, recorded_at,
            blood_pressure_systolic, blood_pressure_diastolic, pulse_rate, temperature,
            spo2, respiratory_rate, blood_glucose,
            pain_score, height_cm, weight_kg, recorded_by
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
        `, [
          hospital_id,
          admission_id,
          patient_id,
          roundDate,
          parseInt(vital_signs.bp_systolic || vital_signs.blood_pressure_systolic) || null,
          parseInt(vital_signs.bp_diastolic || vital_signs.blood_pressure_diastolic) || null,
          parseInt(vital_signs.pulse || vital_signs.heart_rate) || null,
          parseFloat(vital_signs.temperature) || null,
          parseInt(vital_signs.spo2 || vital_signs.oxygen_saturation) || null,
          parseInt(vital_signs.respiratory_rate) || null,
          parseInt(vital_signs.blood_glucose || vital_signs.blood_sugar) || null,
          parseInt(vital_signs.pain_score || vital_signs.pain_level) || 0,
          vHeight,
          vWeight,
          nurse_id
        ]);
      } catch (vitErr) {
        console.warn("Could not mirror vitals into ipd_vitals:", vitErr.message);
      }

      // Also mirror to opd_vitals for patient charts and monitoring graphs
      try {
        let caseSheetId = null;
        try {
          const admRes = await pool.query(`SELECT case_sheet_id FROM admissions WHERE admission_id = $1`, [admission_id]);
          caseSheetId = admRes.rows[0]?.case_sheet_id || null;
        } catch (_) {}

        await pool.query(`
          INSERT INTO opd_vitals (
            hospital_id, patient_id, admission_id, casesheet_id, source,
            temperature, blood_pressure_systolic, blood_pressure_diastolic,
            heart_rate, respiratory_rate, spo2, blood_glucose, pain_score,
            height, weight, created_by, notes, created_at, updated_at
          ) VALUES ($1, $2, $3, $4, 'IPD Nursing Round', $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $17)
        `, [
          hospital_id,
          patient_id,
          admission_id,
          caseSheetId,
          parseFloat(vital_signs.temperature) || null,
          parseInt(vital_signs.bp_systolic || vital_signs.blood_pressure_systolic) || null,
          parseInt(vital_signs.bp_diastolic || vital_signs.blood_pressure_diastolic) || null,
          parseInt(vital_signs.pulse || vital_signs.heart_rate) || null,
          parseInt(vital_signs.respiratory_rate) || null,
          parseInt(vital_signs.spo2 || vital_signs.oxygen_saturation) || null,
          parseInt(vital_signs.blood_glucose || vital_signs.blood_sugar) || null,
          parseInt(vital_signs.pain_score || vital_signs.pain_level) || 0,
          vHeight,
          vWeight,
          nurse_id,
          "Nursing Shift Round vitals",
          roundDate
        ]);
      } catch (opdErr) {
        console.warn("Could not mirror nursing round vitals to opd_vitals:", opdErr.message);
      }
    }

    const row = result.rows[0];
    return res.status(201).json({
      success: true,
      message: "Daily nursing round recorded successfully",
      data: {
        ...row,
        admission_id: parsedAdmissionId,
        shift,
        patient_condition,
        interventions: interventions || "",
        intake_output: parsedIntakeObj,
      }
    });
  } catch (error) {
    console.error("Error creating nursing round:", error);
    return res.status(500).json({ success: false, message: "Failed to record nursing round", error: error.message });
  }
};

export const updateIPDNursingRound = async (req, res) => {
  try {
    const { id } = req.params;
    const {
      shift,
      patient_condition,
      observations,
      vital_signs,
      intake_output,
      interventions,
      remarks,
    } = req.body;

    const existingRes = await pool.query(
      `SELECT vital_signs FROM nursing_care_notes WHERE note_id = $1`,
      [id]
    );
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Nursing round not found" });
    }

    let existingVitals = existingRes.rows[0].vital_signs || {};
    if (typeof existingVitals === 'string') {
      try { existingVitals = JSON.parse(existingVitals); } catch (_) { existingVitals = {}; }
    }

    let incomingVitals = {};
    if (vital_signs) {
      try {
        incomingVitals = typeof vital_signs === 'string' ? JSON.parse(vital_signs) : vital_signs;
      } catch (_) {
        incomingVitals = {};
      }
    }

    let mergedIntake = existingVitals.intake_output ?? null;
    if (intake_output !== undefined) {
      try {
        mergedIntake = typeof intake_output === 'string' ? JSON.parse(intake_output) : intake_output;
      } catch (_) {
        mergedIntake = intake_output;
      }
    }

    const mergedVitalSigns = {
      ...existingVitals,
      ...incomingVitals,
      shift: shift ?? existingVitals.shift ?? 'Morning',
      patient_condition: patient_condition ?? existingVitals.patient_condition ?? 'Stable',
      interventions: interventions ?? existingVitals.interventions ?? '',
      intake_output: mergedIntake,
    };

    const query = `
      UPDATE nursing_care_notes SET
        observations = COALESCE($1, observations),
        vital_signs = $2,
        remarks = COALESCE($3, remarks)
      WHERE note_id = $4
      RETURNING *
    `;

    const result = await pool.query(query, [
      observations ?? null,
      JSON.stringify(mergedVitalSigns),
      remarks ?? null,
      id
    ]);

    const updated = result.rows[0];
    return res.status(200).json({
      success: true,
      message: "Nursing round updated",
      data: {
        ...updated,
        admission_id: mergedVitalSigns.admission_id ?? null,
        shift: mergedVitalSigns.shift,
        patient_condition: mergedVitalSigns.patient_condition,
        interventions: mergedVitalSigns.interventions,
        intake_output: mergedVitalSigns.intake_output,
      }
    });
  } catch (error) {
    console.error("Error updating nursing round:", error);
    return res.status(500).json({ success: false, message: "Failed to update nursing round", error: error.message });
  }
};

export const deleteIPDNursingRound = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(`DELETE FROM nursing_care_notes WHERE note_id = $1 RETURNING note_id`, [id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Nursing round not found" });
    }
    return res.status(200).json({ success: true, message: "Nursing round deleted successfully" });
  } catch (error) {
    console.error("Error deleting nursing round:", error);
    return res.status(500).json({ success: false, message: "Failed to delete nursing round", error: error.message });
  }
};

// ==========================================
// DISCHARGE SUMMARIES LIST & DETAIL ENDPOINTS
// ==========================================

export const getIPDDischargeSummaries = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { search, discharge_type } = req.query;

    let query = `
      SELECT 
        ds.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no,
        p.gender,
        p.age,
        COALESCE(c.phone_number, p.attender_ph_no) as phone_number,
        a.admission_number,
        a.admission_time,
        a.discharge_time as actual_discharge_time,
        a.status as admission_status,
        b.bed_number,
        w.ward_name,
        CONCAT(e.first_name, ' ', e.last_name) as doctor_name
      FROM discharge_summaries ds
      JOIN patients p ON p.patient_id = ds.patient_id
      LEFT JOIN communication c ON c.contact_id = p.contact_id
      LEFT JOIN admissions a ON a.admission_id = ds.admission_id
      LEFT JOIN beds b ON b.bed_id = a.bed_id
      LEFT JOIN wards w ON w.ward_code = b.ward_code
      LEFT JOIN employees e ON e.employee_id = a.doctor_id
      WHERE ds.hospital_id = $1
    `;
    const params = [hospital_id];
    let paramIndex = 2;

    if (discharge_type && discharge_type !== 'all') {
      query += ` AND ds.discharge_type = $${paramIndex++}`;
      params.push(discharge_type);
    }
    if (search) {
      query += ` AND (
        p.first_name ILIKE $${paramIndex} OR
        p.last_name ILIKE $${paramIndex} OR
        p.umr_no ILIKE $${paramIndex} OR
        a.admission_number ILIKE $${paramIndex}
      )`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` ORDER BY ds.discharge_date DESC, ds.summary_id DESC`;

    const result = await pool.query(query, params);
    return res.status(200).json({ success: true, count: result.rows.length, data: result.rows });
  } catch (error) {
    console.error("Error fetching discharge summaries:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch discharge summaries", error: error.message });
  }
};

export const getIPDDischargeSummaryByAdmission = async (req, res) => {
  try {
    const { admission_id } = req.params;
    const query = `
      SELECT 
        ds.*,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no,
        p.gender,
        p.age,
        COALESCE(c.phone_number, p.attender_ph_no) as phone_number,
        a.admission_number,
        a.admission_time,
        a.discharge_time as actual_discharge_time,
        a.status as admission_status,
        a.admission_reason,
        b.bed_number,
        w.ward_name,
        CONCAT(e.first_name, ' ', e.last_name) as doctor_name,
        CONCAT(cb.first_name, ' ', cb.last_name) as created_by_name
      FROM discharge_summaries ds
      JOIN patients p ON p.patient_id = ds.patient_id
      LEFT JOIN communication c ON c.contact_id = p.contact_id
      LEFT JOIN admissions a ON a.admission_id = ds.admission_id
      LEFT JOIN beds b ON b.bed_id = a.bed_id
      LEFT JOIN wards w ON w.ward_code = b.ward_code
      LEFT JOIN employees e ON e.employee_id = a.doctor_id
      LEFT JOIN employees cb ON cb.employee_id = ds.created_by
      WHERE ds.admission_id = $1
    `;
    const result = await pool.query(query, [admission_id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Discharge summary not found for this admission" });
    }
    return res.status(200).json({ success: true, data: result.rows[0] });
  } catch (error) {
    console.error("Error fetching discharge summary:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch discharge summary", error: error.message });
  }
};

// ==========================================
// MULTI-DEPARTMENT CLEARANCES ENDPOINTS
// ==========================================

export const getIPDAllClearances = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const { status = "admitted", search } = req.query;

    let query = `
      SELECT 
        a.admission_id,
        a.admission_number,
        a.admission_time,
        a.discharge_time,
        a.status as admission_status,
        a.admission_reason,
        a.diagnosis,
        p.patient_id,
        p.first_name as patient_first_name,
        p.last_name as patient_last_name,
        p.umr_no,
        p.gender,
        p.age,
        COALESCE(c.phone_number, p.attender_ph_no) as phone_number,
        b.bed_id,
        b.bed_number,
        b.bed_type,
        COALESCE(b.hourly_rate, 0) as bed_hourly_rate,
        b.service_id as bed_service_id,
        w.ward_name,
        CONCAT(doc.first_name, ' ', doc.last_name) as doctor_name,
        ROUND(EXTRACT(EPOCH FROM (COALESCE(a.discharge_time, CURRENT_TIMESTAMP) - a.admission_time)) / 3600, 1) as stay_duration_hours,
        ROUND(EXTRACT(EPOCH FROM (COALESCE(a.discharge_time, CURRENT_TIMESTAMP) - a.admission_time)) / 86400, 1) as length_of_stay_days,
        (
          SELECT json_agg(json_build_object(
            'clearance_id', idc.clearance_id,
            'department', idc.department,
            'is_cleared', idc.is_cleared,
            'cleared_at', idc.cleared_at,
            'remarks', idc.remarks,
            'cleared_by_name', CONCAT(cl_emp.first_name, ' ', cl_emp.last_name)
          ) ORDER BY idc.clearance_id)
          FROM ipd_department_clearances idc
          LEFT JOIN employees cl_emp ON cl_emp.employee_id = idc.cleared_by
          WHERE idc.admission_id = a.admission_id
        ) as clearances,
        (
          SELECT COUNT(*)
          FROM ipd_department_clearances idc
          WHERE idc.admission_id = a.admission_id
        ) as total_departments,
        (
          SELECT COUNT(*)
          FROM ipd_department_clearances idc
          WHERE idc.admission_id = a.admission_id AND idc.is_cleared = true
        ) as cleared_count,
        (
          SELECT COALESCE(SUM(bi.total_amount), 0)
          FROM billing_invoice bi
          WHERE bi.admission_id = a.admission_id
        ) as total_invoiced,
        (
          SELECT COALESCE(SUM(ap.amount), 0)
          FROM advance_payments ap
          WHERE ap.admission_id = a.admission_id
        ) as total_deposits
      FROM admissions a
      JOIN patients p ON p.patient_id = a.patient_id
      LEFT JOIN communication c ON c.contact_id = p.contact_id
      LEFT JOIN beds b ON b.bed_id = a.bed_id
      LEFT JOIN wards w ON w.ward_code = b.ward_code
      LEFT JOIN employees doc ON doc.employee_id = a.doctor_id
      WHERE a.hospital_id = $1
    `;
    const params = [hospital_id];
    let paramIndex = 2;

    if (status && status !== 'all') {
      query += ` AND a.status = $${paramIndex++}`;
      params.push(status);
    }
    if (search) {
      query += ` AND (
        p.first_name ILIKE $${paramIndex} OR
        p.last_name ILIKE $${paramIndex} OR
        p.umr_no ILIKE $${paramIndex} OR
        a.admission_number ILIKE $${paramIndex} OR
        b.bed_number ILIKE $${paramIndex}
      )`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    query += ` ORDER BY a.admission_time DESC`;

    const result = await pool.query(query, params);
    
    const enriched = result.rows.map(row => {
      const admTime = new Date(row.admission_time);
      const disTime = row.discharge_time ? new Date(row.discharge_time) : new Date();
      const diffMs = Math.max(0, disTime - admTime);
      const totalHours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
      const hourlyRate = parseFloat(row.bed_hourly_rate || 0);
      const calculatedBedCharges = Math.round(totalHours * hourlyRate * 100) / 100;

      let totalInv = parseFloat(row.total_invoiced || 0);
      if (totalInv === 0 && calculatedBedCharges > 0) {
        totalInv = calculatedBedCharges;
      }
      const totalDep = parseFloat(row.total_deposits || 0);
      const balanceDue = Math.max(0, totalInv - totalDep);
      const totalDepts = parseInt(row.total_departments, 10) || 0;
      const clearedCount = parseInt(row.cleared_count, 10) || 0;
      const isFullyCleared = totalDepts > 0 && clearedCount >= totalDepts;
      return {
        ...row,
        total_invoiced: totalInv,
        balance_due: balanceDue,
        is_fully_cleared: isFullyCleared,
        stay_duration_hours: totalHours,
        bed_hourly_rate: hourlyRate,
        calculated_bed_charges: calculatedBedCharges,
      };
    });

    return res.status(200).json({ success: true, count: enriched.length, data: enriched });
  } catch (error) {
    console.error("Error fetching IPD clearances:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch clearances", error: error.message });
  }
};

export const getAdmissionClearances = async (req, res) => {
  try {
    const { admission_id } = req.params;

    const clearancesRes = await pool.query(
      `SELECT idc.*, CONCAT(e.first_name, ' ', e.last_name) as cleared_by_name
       FROM ipd_department_clearances idc
       LEFT JOIN employees e ON e.employee_id = idc.cleared_by
       WHERE idc.admission_id = $1
       ORDER BY idc.clearance_id ASC`,
      [admission_id]
    );

    // Admission & Bed stay calculation
    const admRes = await pool.query(
      `SELECT a.*, p.first_name, p.last_name, p.umr_no,
              b.bed_number, b.bed_type, b.ward_code, b.room_code,
              COALESCE(b.hourly_rate, 0) as bed_hourly_rate,
              COALESCE(
                (SELECT SUM(total_amount) FROM billing_invoice WHERE admission_id = a.admission_id), 0
              ) as total_invoiced,
              COALESCE(
                (SELECT SUM(amount) FROM advance_payments WHERE admission_id = a.admission_id), 0
              ) as total_deposits
       FROM admissions a
       JOIN patients p ON p.patient_id = a.patient_id
       LEFT JOIN beds b ON b.bed_id = a.bed_id
       WHERE a.admission_id = $1`,
      [admission_id]
    );

    const admData = admRes.rows[0] || {};
    const admTime = admData.admission_time ? new Date(admData.admission_time) : new Date();
    const disTime = admData.discharge_time ? new Date(admData.discharge_time) : new Date();
    const diffMs = Math.max(0, disTime - admTime);
    const totalHours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
    const hourlyRate = parseFloat(admData.bed_hourly_rate || 0);
    const calculatedBedCharge = Math.round(totalHours * hourlyRate * 100) / 100;
    const totalInvoiced = parseFloat(admData.total_invoiced || 0);
    const effectiveInvoiced = totalInvoiced > 0 ? totalInvoiced : calculatedBedCharge;
    const totalDeposits = parseFloat(admData.total_deposits || 0);

    return res.status(200).json({
      success: true,
      data: clearancesRes.rows,
      stay_calculation: {
        admission_time: admData.admission_time,
        discharge_time: admData.discharge_time || disTime,
        total_hours: totalHours,
        bed_number: admData.bed_number,
        bed_type: admData.bed_type || "General",
        hourly_rate: hourlyRate,
        calculated_bed_charges: calculatedBedCharge,
        total_invoiced: effectiveInvoiced,
        total_deposits: totalDeposits,
        balance_due: Math.max(0, effectiveInvoiced - totalDeposits),
      },
    });
  } catch (error) {
    console.error("Error fetching admission clearances:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch clearances", error: error.message });
  }
};

// Generate or Recalculate Bed Stay Bill for an Admission
export const generateBedStayBill = async (req, res) => {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const { admission_id } = req.params;
    const hospital_id = parseInt(req.body.hospital_id || req.user?.hospital_id || 1, 10);

    const admRes = await client.query(
      `SELECT a.*, p.patient_id, p.first_name, p.last_name, p.umr_no,
              b.bed_number, b.bed_type, COALESCE(b.hourly_rate, 0) as hourly_rate
       FROM admissions a
       JOIN patients p ON p.patient_id = a.patient_id
       LEFT JOIN beds b ON b.bed_id = a.bed_id
       WHERE a.admission_id = $1`,
      [admission_id]
    );

    if (admRes.rows.length === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ success: false, message: "Admission record not found" });
    }

    const adm = admRes.rows[0];
    const admTime = new Date(adm.admission_time);
    const disTime = adm.discharge_time ? new Date(adm.discharge_time) : new Date();
    const diffMs = Math.max(0, disTime - admTime);
    const totalHours = Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60)));
    const hourlyRate = parseFloat(adm.hourly_rate || 0);
    const bedTotal = Math.round(totalHours * hourlyRate * 100) / 100;

    // Update admission record
    await client.query(
      `UPDATE admissions 
       SET total_stay_hours = $1, bed_hourly_rate = $2, total_bed_charge = $3, updated_at = CURRENT_TIMESTAMP
       WHERE admission_id = $4`,
      [totalHours, hourlyRate, bedTotal, admission_id]
    );

    // Ensure service_item_mapping has a reference for billing_invoice_items
    let simServiceId = null;
    if (adm.bed_id) {
      const simRes = await client.query(
        `SELECT service_id FROM service_item_mapping WHERE service_type = 'Bed' AND service_ref_id = $1 LIMIT 1`,
        [adm.bed_id]
      );
      if (simRes.rows.length > 0) {
        simServiceId = simRes.rows[0].service_id;
      } else {
        const newSim = await client.query(
          `INSERT INTO service_item_mapping (hospital_id, service_name, service_type, service_ref_id, price, currency, valid_from, is_active, created_at)
           VALUES ($1, $2, 'Bed', $3, $4, 'INR', CURRENT_DATE, true, NOW()) RETURNING service_id`,
          [hospital_id, `Bed Accommodation - ${adm.bed_number || adm.bed_id} (${adm.bed_type || 'General'})`, adm.bed_id, hourlyRate]
        );
        simServiceId = newSim.rows[0].service_id;
      }
    }

    const lineItemTitle = `Bed Accommodation Stay (Bed #${adm.bed_number || adm.bed_id} - ${adm.bed_type || 'General'}) - ${totalHours} hrs @ ₹${hourlyRate}/hr`;

    const existingInv = await client.query(
      `SELECT id, invoice_number, total_amount FROM billing_invoice WHERE admission_id = $1 ORDER BY id DESC LIMIT 1`,
      [admission_id]
    );

    let invoiceId = null;
    let invoiceNumber = "";

    if (existingInv.rows.length > 0) {
      invoiceId = existingInv.rows[0].id;
      invoiceNumber = existingInv.rows[0].invoice_number;

      const itemCheck = await client.query(
        `SELECT id FROM billing_invoice_items WHERE invoice_id = $1 AND (service_name ILIKE '%Bed%Accommodation%' OR service_name ILIKE '%Bed%Stay%')`,
        [invoiceId]
      );

      if (itemCheck.rows.length > 0) {
        await client.query(
          `UPDATE billing_invoice_items 
           SET service_name = $1, quantity = $2, unit_price = $3, total_price = $4, updated_at = NOW() 
           WHERE id = $5`,
          [lineItemTitle, totalHours, hourlyRate, bedTotal, itemCheck.rows[0].id]
        );
      } else {
        await client.query(
          `INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price, created_at, updated_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
          [invoiceId, simServiceId || 1, lineItemTitle, totalHours, hourlyRate, bedTotal]
        );
      }

      const sumRes = await client.query(
        `SELECT COALESCE(SUM(total_price), 0) as total FROM billing_invoice_items WHERE invoice_id = $1`,
        [invoiceId]
      );
      const newTotal = parseFloat(sumRes.rows[0].total || bedTotal);
      await client.query(
        `UPDATE billing_invoice 
         SET total_amount = $1, final_amount = $1, total_hours = $2, bed_charges = $3, bed_id = $4, updated_at = NOW() 
         WHERE id = $5`,
        [newTotal, totalHours, bedTotal, adm.bed_id, invoiceId]
      );
    } else {
      invoiceNumber = `INV-IPD-${adm.admission_number || admission_id}`;
      const newInv = await client.query(
        `INSERT INTO billing_invoice (
           patient_id, hospital_id, admission_id, umr_number, invoice_number, invoice_date,
           total_amount, final_amount, total_hours, bed_charges, bed_id, is_paid, created_by, created_at
         ) VALUES ($1, $2, $3, $4, $5, NOW(), $6, $6, $7, $8, $9, false, $10, NOW())
         RETURNING id`,
        [adm.patient_id, hospital_id, admission_id, adm.umr_no || null, invoiceNumber, bedTotal, totalHours, bedTotal, adm.bed_id, req.user?.id || 1]
      );
      invoiceId = newInv.rows[0].id;

      await client.query(
        `INSERT INTO billing_invoice_items (invoice_id, service_id, service_name, quantity, unit_price, total_price, created_at, updated_at)
         VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())`,
        [invoiceId, simServiceId || 1, lineItemTitle, totalHours, hourlyRate, bedTotal]
      );
    }

    await client.query("COMMIT");

    return res.status(200).json({
      success: true,
      message: `Bed stay bill successfully generated: ₹${bedTotal.toFixed(2)} (${totalHours} hrs @ ₹${hourlyRate}/hr).`,
      data: {
        admission_id,
        invoice_id: invoiceId,
        invoice_number: invoiceNumber,
        total_hours: totalHours,
        hourly_rate: hourlyRate,
        total_bed_charge: bedTotal,
        bed_number: adm.bed_number,
        bed_type: adm.bed_type,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Error generating bed stay bill:", error);
    return res.status(500).json({ success: false, message: "Failed to generate bed stay bill", error: error.message });
  } finally {
    client.release();
  }
};


// ==========================================
// BED CHART & TIMELINE CALENDAR MATRIX
// ==========================================

export const getIPDBedChart = async (req, res) => {
  try {
    const hospital_id = parseInt(req.query.hospital_id || req.user?.hospital_id || 1, 10);
    const {
      start_date,
      end_date,
      building_id,
      ward_code,
      bed_type,
      status,
      search,
    } = req.query;

    const startDate = start_date ? new Date(start_date) : new Date(new Date().setDate(new Date().getDate() - 1));
    const endDate = end_date ? new Date(end_date) : new Date(new Date().setDate(startDate.getDate() + 7));

    // 1. Fetch all beds joined with hierarchy
    let bedsQuery = `
      SELECT 
        b.bed_id,
        b.bed_number,
        b.bed_type,
        b.status,
        b.is_occupied,
        b.description,
        b.ward_code,
        b.room_code,
        b.updated_on,
        -- Room
        r.room_name,
        r.room_type,
        -- Ward
        w.ward_id,
        w.ward_name,
        -- Floor
        f.floor_id,
        f.floor_name,
        f.floor_code,
        -- Building
        bd.building_id,
        bd.building_name,
        bd.building_code,
        -- Current active admission & patient if occupied
        a.admission_id,
        a.admission_number,
        a.admission_time,
        a.admission_reason,
        a.diagnosis,
        p.patient_id,
        CONCAT(p.first_name, ' ', p.last_name) as patient_name,
        p.umr_no,
        p.gender,
        p.age,
        CONCAT(doc.first_name, ' ', doc.last_name) as doctor_name
      FROM beds b
      LEFT JOIN rooms r ON r.room_code = b.room_code
      LEFT JOIN wards w ON w.ward_code = b.ward_code OR w.ward_code = r.ward_code
      LEFT JOIN floors f ON f.floor_id = w.floor_id
      LEFT JOIN buildings bd ON bd.building_id = f.building_id
      LEFT JOIN admissions a ON a.bed_id = b.bed_id AND a.status = 'admitted' AND a.discharge_time IS NULL
      LEFT JOIN patients p ON p.patient_id = a.patient_id
      LEFT JOIN employees doc ON doc.employee_id = a.doctor_id
      WHERE (b.hospital_id = $1 OR (b.hospital_id IS NULL AND bd.hospital_id = $1))
    `;

    const params = [hospital_id];
    let paramIndex = 2;

    if (building_id) {
      bedsQuery += ` AND bd.building_id = $${paramIndex++}`;
      params.push(building_id);
    }
    if (ward_code) {
      bedsQuery += ` AND (b.ward_code = $${paramIndex} OR w.ward_code = $${paramIndex})`;
      params.push(ward_code);
      paramIndex++;
    }
    if (bed_type && bed_type !== 'all') {
      bedsQuery += ` AND b.bed_type ILIKE $${paramIndex++}`;
      params.push(bed_type);
    }
    if (status && status !== 'all') {
      bedsQuery += ` AND b.status ILIKE $${paramIndex++}`;
      params.push(status);
    }
    if (search) {
      bedsQuery += ` AND (
        b.bed_number ILIKE $${paramIndex} OR
        CAST(b.bed_id AS TEXT) ILIKE $${paramIndex} OR
        b.bed_type ILIKE $${paramIndex} OR
        p.first_name ILIKE $${paramIndex} OR
        p.last_name ILIKE $${paramIndex} OR
        p.umr_no ILIKE $${paramIndex} OR
        a.admission_number ILIKE $${paramIndex}
      )`;
      params.push(`%${search}%`);
      paramIndex++;
    }

    bedsQuery += ` ORDER BY bd.building_name NULLS LAST, f.floor_name NULLS LAST, w.ward_name NULLS LAST, r.room_name NULLS LAST, b.bed_number ASC, b.bed_id ASC`;

    const bedsResult = await pool.query(bedsQuery, params);
    const beds = bedsResult.rows;

    // 2. Fetch all allocations for these beds that overlap [startDate, endDate]
    const bedIds = beds.map((b) => b.bed_id);
    let allocations = [];
    if (bedIds.length > 0) {
      const allocQuery = `
        SELECT 
          ba.allocation_id,
          ba.bed_id,
          ba.patient_id,
          ba.allocation_start,
          ba.allocation_end,
          ba.notes,
          p.umr_no,
          CONCAT(p.first_name, ' ', p.last_name) as patient_name,
          p.gender,
          p.age,
          a.admission_id,
          a.admission_number,
          a.status as admission_status,
          CONCAT(doc.first_name, ' ', doc.last_name) as doctor_name
        FROM bed_allocations ba
        JOIN patients p ON p.patient_id = ba.patient_id
        LEFT JOIN admissions a ON a.patient_id = ba.patient_id AND a.bed_id = ba.bed_id
        LEFT JOIN employees doc ON doc.employee_id = a.doctor_id
        WHERE ba.bed_id = ANY($1::int[])
          AND ba.allocation_start <= $3
          AND (ba.allocation_end IS NULL OR ba.allocation_end >= $2)
        ORDER BY ba.allocation_start ASC
      `;
      const allocResult = await pool.query(allocQuery, [bedIds, startDate, endDate]);
      allocations = allocResult.rows;
    }

    // 3. Distinct Bed Types
    const bedTypesRes = await pool.query(
      `SELECT DISTINCT bed_type FROM beds WHERE (hospital_id = $1 OR hospital_id IS NULL) AND bed_type IS NOT NULL AND bed_type != '' ORDER BY bed_type ASC`,
      [hospital_id]
    );
    const bedTypes = bedTypesRes.rows.map((r) => r.bed_type);

    // 4. Distinct Buildings & Wards for quick filters
    const buildingsRes = await pool.query(
      `SELECT DISTINCT building_id, building_name FROM buildings WHERE hospital_id = $1 ORDER BY building_name ASC`,
      [hospital_id]
    );
    const wardsRes = await pool.query(
      `SELECT DISTINCT w.ward_code, w.ward_name, f.building_id 
       FROM wards w 
       JOIN floors f ON f.floor_id = w.floor_id 
       JOIN buildings b ON b.building_id = f.building_id 
       WHERE b.hospital_id = $1 
       ORDER BY w.ward_name ASC`,
      [hospital_id]
    );

    // 5. Summary counts
    const totalBeds = beds.length;
    const availableBeds = beds.filter((b) => b.status === "Available").length;
    const occupiedBeds = beds.filter((b) => b.status === "Occupied" || b.is_occupied).length;
    const cleaningBeds = beds.filter((b) => b.status === "Cleaning").length;
    const reservedBeds = beds.filter((b) => b.status === "Reserved").length;
    const maintenanceBeds = beds.filter((b) => b.status === "Maintenance").length;
    const occupancyRate = totalBeds > 0 ? Math.round((occupiedBeds / totalBeds) * 100) : 0;

    return res.status(200).json({
      success: true,
      data: {
        beds,
        allocations,
        bed_types: bedTypes,
        buildings: buildingsRes.rows,
        wards: wardsRes.rows,
        summary: {
          total_beds: totalBeds,
          available_beds: availableBeds,
          occupied_beds: occupiedBeds,
          cleaning_beds: cleaningBeds,
          reserved_beds: reservedBeds,
          maintenance_beds: maintenanceBeds,
          occupancy_rate: occupancyRate,
        },
        date_range: {
          start_date: startDate.toISOString().split("T")[0],
          end_date: endDate.toISOString().split("T")[0],
        },
      },
    });
  } catch (error) {
    console.error("Error in getIPDBedChart:", error);
    return res.status(500).json({ success: false, message: "Failed to fetch bed chart", error: error.message });
  }
};

export const updateBedStatusQuick = async (req, res) => {
  try {
    const { bed_id } = req.params;
    const { status, description } = req.body;
    const allowed = ['Available', 'Occupied', 'Reserved', 'Cleaning', 'Maintenance'];
    if (!allowed.includes(status)) {
      return res.status(400).json({ success: false, message: "Invalid status value" });
    }

    const isOccupied = status === 'Occupied';
    const query = `
      UPDATE beds 
      SET status = $1, 
          is_occupied = $2,
          description = COALESCE($3, description),
          updated_on = CURRENT_TIMESTAMP
      WHERE bed_id = $4
      RETURNING *;
    `;
    const result = await pool.query(query, [status, isOccupied, description || null, bed_id]);
    if (result.rows.length === 0) {
      return res.status(404).json({ success: false, message: "Bed not found" });
    }
    return res.status(200).json({ success: true, message: `Bed status updated to ${status}`, data: result.rows[0] });
  } catch (error) {
    console.error("Error updating bed status:", error);
    return res.status(500).json({ success: false, message: "Failed to update bed status", error: error.message });
  }
};
