// DPDP Act helpers: the notice people agreed to, and where to send complaints.
import pool from "../config/database.js";

// everything we hold about one patient, as one download (the right of access); used for the patient's own download and for staff answering a request
export async function patientExport(patientId, hospitalId) {
  const q = (sql) => pool.query(sql, [patientId, hospitalId]).then((r) => r.rows);
  const profile = await q(`SELECT p.*, a.address_line1, a.address_line2, a.landmark, a.city, a.district, a.state, a.postal_code, a.country,
      c.phone_number, c.email_id, c.emergency_contact_name, c.emergency_contact_no, c.guardian_name, c.guardian_contact_no, c.whatsapp_opt_in
    FROM patients p LEFT JOIN address a ON a.address_id = p.address_id LEFT JOIN communication c ON c.contact_id = p.contact_id
    WHERE p.patient_id = $1 AND p.hospital_id = $2`);
  if (!profile[0]) return null;
  const [visits, appointments, reports, consents, requests] = await Promise.all([
    q("SELECT visit_id, visit_date, visit_type, cheif_complaint FROM opd_visits WHERE patient_id = $1 AND hospital_id = $2 ORDER BY visit_date DESC"),
    q("SELECT appointment_id, appointment_date, status FROM appointments WHERE patient_id = $1 AND hospital_id = $2 ORDER BY appointment_date DESC"),
    q("SELECT r.report_id, r.reported_at FROM lab_test_reports r LEFT JOIN casesheets cs ON cs.casesheet_id = r.case_sheet_id LEFT JOIN investigation_orders io ON io.order_id = r.order_id WHERE COALESCE(io.patient_id, cs.patient_id) = $1 AND r.hospital_id = $2"),
    q("SELECT purpose, granted, notice_version, given_by, created_at FROM consent_records WHERE patient_id = $1 AND hospital_id = $2 ORDER BY created_at"),
    q("SELECT request_type, status, created_at FROM data_requests WHERE patient_id = $1 AND hospital_id = $2 ORDER BY created_at DESC"),
  ]);
  const { password, ...person } = profile[0];
  return { exported_at: new Date().toISOString(), profile: person, opd_visits: visits, appointments, lab_reports: reports, consents, requests };
}
export const NOTICE_VERSION = "2026-12";

export const privacyInfo = () => ({
  version: NOTICE_VERSION,
  grievance_name: process.env.GRIEVANCE_NAME || null,
  grievance_email: process.env.GRIEVANCE_EMAIL || null,
});

export const PURPOSES = ["care_and_records", "whatsapp_updates"];
