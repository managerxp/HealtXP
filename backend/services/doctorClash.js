// One doctor, several clinics: the same person has one staff record per clinic, linked by their email.
// Is this doctor already booked at ANOTHER clinic at an overlapping time? Only yes/no leaves the clinic, never who or where.
import pool from "../config/database.js";

export const bookedElsewhere = async (db, { empId, hospitalId, date, start, end }) => {
  if (!start || !end) return false;
  const { rowCount } = await db.query(
    `SELECT 1 FROM employees me
       JOIN communication mc ON mc.contact_id = me.contact_id
       JOIN communication oc ON LOWER(oc.email_id) = LOWER(mc.email_id) AND mc.email_id IS NOT NULL
       JOIN employees oe ON oe.contact_id = oc.contact_id AND oe.hospital_id <> me.hospital_id
       JOIN appointments a ON a.emp_id = oe.employee_id
       JOIN doctor_slots s ON s.slot_id = a.slot_id
      WHERE me.employee_id = $1 AND me.hospital_id = $2
        AND a.appointment_date = $3 AND a.status NOT IN ('cancelled', 'rescheduled')
        AND s.slot_start_time < $5 AND s.slot_end_time > $4
      LIMIT 1`,
    [empId, hospitalId, date, start, end],
  );
  return rowCount > 0;
};
export default bookedElsewhere;
