import pool from "../../config/database.js";
import { logger } from "../../utils/feedback/logger.js";
import {
  buildFeedbackUrl,
  generateToken,
  getExpiryDate,
  isTokenExpired,
} from "../../utils/feedback/tokenUtils.js";
import { sendFeedbackMessage } from "./messagingService.js";

// ── Generate Token ─────────────────────────────────────────────────────────────
export const generateFeedbackToken = async ({ patientId, casesheetId }) => {
  // Check casesheet exists and is CLOSED
  const caseRes = await pool.query(
    `SELECT casesheet_id, status 
     FROM casesheets 
     WHERE casesheet_id = $1 AND patient_id = $2`,
    [casesheetId, patientId],
  );

  if (!caseRes.rowCount) throw { status: 404, message: "Casesheet not found" };

  const cs = caseRes.rows[0];

  if (cs.status !== "closed") {
    throw {
      status: 400,
      message: `Casesheet must be closed before feedback`,
    };
  }

  // Check existing token
  const existing = await pool.query(
    `SELECT * FROM feedback_tokens WHERE casesheet_id = $1`,
    [casesheetId],
  );

  if (existing.rowCount) {
    const t = existing.rows[0];

    if (t.is_used)
      throw {
        status: 409,
        message: "Feedback already submitted",
      };

    return {
      token: t.token,
      feedbackUrl: buildFeedbackUrl(t.token),
      expiryDate: t.expiry_date,
      isNew: false,
    };
  }

  const token = generateToken();
  const expiryDate = getExpiryDate();

  await pool.query(
    `INSERT INTO feedback_tokens (hospital_id, patient_id, casesheet_id, token, expiry_date)
     VALUES ((SELECT hospital_id FROM casesheets WHERE casesheet_id = $2), $1, $2, $3, $4)`,
    [patientId, casesheetId, token, expiryDate],
  );

  return {
    token,
    feedbackUrl: buildFeedbackUrl(token),
    expiryDate,
    isNew: true,
  };
};

// ── Send Feedback Link ─────────────────────────────────────────────────────────

export const sendFeedbackLink = async ({
  patientId,
  casesheetId,
}) => {
  // Get patient + mobile from communication table
  const patientRes = await pool.query(
    `SELECT p.patient_id, p.first_name, c.phone_number
     FROM patients p
     JOIN communication c ON p.contact_id = c.contact_id
     WHERE p.patient_id = $1`,
    [patientId],
  );

  if (!patientRes.rowCount) throw { status: 404, message: "Patient not found" };

  const patient = patientRes.rows[0];

  const { token, feedbackUrl } = await generateFeedbackToken({
    patientId,
    casesheetId,
  });

  const result = await sendFeedbackMessage({
    patientId,
    casesheetId,
    patientName: patient.first_name,
    mobile: patient.phone_number,
    feedbackUrl,
  });

  return { ...result, feedbackUrl, token };
};

// ── Get Feedback Form Data ─────────────────────────────────────────────────────
export const getFeedbackFormData = async (token) => {
  const tokenRes = await pool.query(
    `SELECT 
        ft.id AS token_id,
        ft.patient_id,
        ft.casesheet_id,
        ft.expiry_date,
        ft.is_used,
        h.hospital_name,
        h.google_review_url,

        p.first_name,
        p.last_name,

        c.phone_number,

        cs.created_at,
        cs.updated_at,
        cs.nursing_notes,
        cs.is_opd,
        cs.is_ipd

     FROM feedback_tokens ft
     JOIN patients p 
       ON p.patient_id = ft.patient_id
     JOIN communication c 
       ON p.contact_id = c.contact_id
     JOIN casesheets cs 
       ON cs.casesheet_id = ft.casesheet_id
     JOIN hospital_info h
       ON h.hospital_id = ft.hospital_id

     WHERE ft.token = $1`,
    [token],
  );

  if (!tokenRes.rowCount)
    throw { status: 404, message: "Invalid feedback link" };

  const data = tokenRes.rows[0];

  if (data.is_used)
    throw { status: 410, message: "Feedback already submitted for this visit" };

  if (isTokenExpired(data.expiry_date))
    throw { status: 410, message: "This feedback link has expired" };

  //Extracting from JSONB (safe parsing)
  const notes = data.nursing_notes || {};
  const preferredDoctor = notes.preferred_doctors?.[0] || {};

  return {
    hospitalName: data.hospital_name,
    reviewUrl: data.google_review_url || null,
    patientName: `${data.first_name} ${data.last_name}`,

    doctorName: preferredDoctor.doctor_name || "N/A",
    department:
      preferredDoctor.department || notes.preferred_department || "N/A",

    visitDate: data.created_at,
    dischargeDate: data.updated_at,

    tokenId: data.token_id,
    patientId: data.patient_id,
    casesheetId: data.casesheet_id,
    visitType: data.is_ipd ? "IPD" : data.is_opd ? "OPD" : "GENERAL",
  };
};

// ── Submit Feedback ────────────────────────────────────────────────────────────
export const submitPatientFeedback = async ({
  token,
  doctorRating,
  staffRating,
  cleanlinessRating,
  waitingTimeRating,
  overallRating,
  comments,
  recommend,
}) => {
  // Re-validate token
  const tokenRes = await pool.query(
    "SELECT id, hospital_id, patient_id, casesheet_id, expiry_date, is_used FROM feedback_tokens WHERE token = $1",
    [token],
  );

  if (!tokenRes.rowCount)
    throw { status: 404, message: "Invalid feedback link" };

  const t = tokenRes.rows[0];

  if (t.is_used) throw { status: 409, message: "Feedback already submitted" };

  if (isTokenExpired(t.expiry_date))
    throw { status: 410, message: "Feedback link has expired" };

  // Check if feedback already exists (extra safety)
  const existingFeedback = await pool.query(
    "SELECT id FROM feedback WHERE casesheet_id = $1",
    [t.casesheet_id],
  );

  if (existingFeedback.rowCount)
    throw { status: 409, message: "Feedback already submitted for this visit" };

  // Insert feedback
  const feedbackRes = await pool.query(
    `INSERT INTO feedback
       (patient_id, casesheet_id, token_id, doctor_rating, staff_rating, cleanliness_rating,
        waiting_time_rating, overall_rating, comments, recommend, hospital_id)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
     RETURNING *`,
    [
      t.patient_id,
      t.casesheet_id,
      t.id,
      doctorRating,
      staffRating,
      cleanlinessRating,
      waitingTimeRating,
      overallRating,
      comments || null,
      recommend,
      t.hospital_id,
    ],
  );

  // Mark token as used
  await pool.query("UPDATE feedback_tokens SET is_used = TRUE WHERE id = $1", [
    t.id,
  ]);

  logger.info("Feedback submitted", {
    feedbackId: feedbackRes.rows[0].id,
    casesheetId: t.casesheet_id,
    overallRating,
  });

  return feedbackRes.rows[0];
};

// ── Reports ────────────────────────────────────────────────────────────────────
export const getFeedbackReport = async ({
  startDate,
  endDate,
  doctor_id,
  department,
  visitType,
}) => {
  const baseConditions = [];
  const employeeConditions = [];
  const baseParams = [];
  const employeeParams = [];
  let baseIdx = 1;
  let empIdx = 1;

  if (startDate) {
    baseConditions.push(`f.submitted_at >= $${baseIdx++}`);
    baseParams.push(startDate);
  }

  if (endDate) {
    baseConditions.push(`f.submitted_at <= $${baseIdx++}`);
    baseParams.push(endDate + "T23:59:59");
  }

  if (department) {
    baseConditions.push(
      `c.nursing_notes->>'preferred_department' = $${baseIdx++}`,
    );
    baseParams.push(department);
  }

  if (visitType) {
    baseConditions.push(`
    CASE 
      WHEN c.is_opd = TRUE THEN 'OPD'
      WHEN c.is_ipd = TRUE THEN 'IPD'
      ELSE 'UNKNOWN'
    END = $${baseIdx++}
  `);
    baseParams.push(visitType.toUpperCase());
  }

  if (doctor_id) {
    employeeConditions.push(`e.employee_id = $${baseIdx + empIdx - 1}`);
    employeeParams.push(doctor_id);
    empIdx++;
  }

  const listParams = [...baseParams, ...employeeParams];

  const whereClause = baseConditions.length
    ? `WHERE ${baseConditions.join(" AND ")}`
    : "";

  const listWhereClause = [...baseConditions, ...employeeConditions].length
    ? `WHERE ${[...baseConditions, ...employeeConditions].join(" AND ")}`
    : "";

  // Main feedback list
  const listRes = await pool.query(
    `SELECT
       f.id, f.submitted_at,
       CASE 
        WHEN c.is_opd = TRUE THEN 'OPD'
        WHEN c.is_ipd = TRUE THEN 'IPD'
        ELSE 'UNKNOWN'
       END AS visit_type,
       p.first_name || ' ' || p.last_name AS patient_name, 
       c2.phone_number as mobile,
       e.first_name || ' ' || e.last_name AS doctor_name,
       c.nursing_notes->>'preferred_department' AS department,
       f.doctor_rating, f.staff_rating, f.cleanliness_rating,
       f.waiting_time_rating, f.overall_rating,
       f.comments, f.recommend
     FROM feedback f
     JOIN patients p ON p.patient_id = f.patient_id
     JOIN casesheets c ON c.casesheet_id = f.casesheet_id
     JOIN communication c2 ON p.contact_id = c2.contact_id
     LEFT JOIN employees e 
      ON e.employee_id = NULLIF(
        (c.nursing_notes->'preferred_doctors'->0->>'doctor_id'),
        ''
      )::INT
     ${listWhereClause}
     ORDER BY f.submitted_at DESC`,
    listParams,
  );

  // Aggregated summary
  const summaryRes = await pool.query(
    `SELECT
       COUNT(*)                                  AS total,
       ROUND(AVG(f.doctor_rating),2)             AS avg_doctor,
       ROUND(AVG(f.staff_rating),2)              AS avg_staff,
       ROUND(AVG(f.cleanliness_rating),2)        AS avg_cleanliness,
       ROUND(AVG(f.waiting_time_rating),2)       AS avg_waiting_time,
       ROUND(AVG(f.overall_rating),2)            AS avg_overall,
       COUNT(*) FILTER (WHERE f.overall_rating < 3) AS low_ratings,
       COUNT(*) FILTER (WHERE f.recommend = TRUE)   AS recommend_yes
     FROM   feedback f
     JOIN   casesheets c ON c.casesheet_id = f.casesheet_id
     ${whereClause}`,
    baseParams,
  );

  // Monthly trend
  const trendRes = await pool.query(
    `SELECT
       TO_CHAR(DATE_TRUNC('month', f.submitted_at), 'YYYY-MM') AS month,
       COUNT(*)                                                  AS count,
       ROUND(AVG(f.overall_rating),2)                           AS avg_overall
     FROM   feedback f
     JOIN   casesheets c ON c.casesheet_id = f.casesheet_id
     ${whereClause}
     GROUP BY DATE_TRUNC('month', f.submitted_at)
     ORDER BY DATE_TRUNC('month', f.submitted_at)`,
    baseParams,
  );

  // Department breakdown
  const deptRes = await pool.query(
    `SELECT
       c.nursing_notes->>'preferred_department' AS department,
       COUNT(*) AS count,
       ROUND(AVG(f.overall_rating),2)   AS avg_overall
     FROM feedback f
     JOIN casesheets c ON c.casesheet_id = f.casesheet_id
     JOIN patients p ON p.patient_id = f.patient_id
     JOIN communication c2 ON p.contact_id = c2.contact_id
     ${whereClause}
     GROUP BY c.nursing_notes->>'preferred_department'
     ORDER BY avg_overall DESC`,
    baseParams,
  );

  const summary = summaryRes.rows[0];

  return {
    summary: {
      total: parseInt(summary.total),
      avgDoctor: parseFloat(summary.avg_doctor) || 0,
      avgStaff: parseFloat(summary.avg_staff) || 0,
      avgCleanliness: parseFloat(summary.avg_cleanliness) || 0,
      avgWaitingTime: parseFloat(summary.avg_waiting_time) || 0,
      avgOverall: parseFloat(summary.avg_overall) || 0,
      lowRatings: parseInt(summary.low_ratings),
      recommendYes: parseInt(summary.recommend_yes),
    },
    monthlyTrend: trendRes.rows,
    departmentBreakdown: deptRes.rows,
    feedbackList: listRes.rows,
  };
};
