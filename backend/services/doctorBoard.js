// The doctors a desk or a patient sees: photo, today's timings from Doctor Shifts, and whether they are in right now.
import crypto from "node:crypto";
import path from "node:path";
import pool from "../config/database.js";

// A photo link only opens one doctor's photo, and only if the server itself wrote the link.
export const photoKey = (id) => crypto.createHmac("sha256", process.env.JWT_SECRET).update(`doctor-photo:${id}`).digest("hex").slice(0, 32);
// the stored address ("uploads\\x.jpg", "/uploads/x.jpg", a full path) as a file inside uploads, or null
export const photoFile = (stored) => {
  const rest = String(stored ?? "").replace(/\\/g, "/").split(/(?:^|\/)uploads\//).pop();
  const root = path.join(process.cwd(), "uploads"), file = path.resolve(root, rest);
  return rest && /\.(jpe?g|png|webp|gif)$/i.test(rest) && file.startsWith(root + path.sep) ? file : null;
};

// a shift counts unless the clinic is closed for a holiday that day
const WORKS = `m.hospital_id = e.hospital_id AND m.employee_id = e.employee_id AND m.is_active IS NOT FALSE
  AND NOT EXISTS (SELECT 1 FROM holidays hl WHERE hl.hospital_id = m.hospital_id AND hl.holiday_date = m.shift_date AND hl.is_mandatory_coverage IS NOT TRUE)`;

export async function doctorBoard(hospitalId) {
  const { rows } = await pool.query(`SELECT e.employee_id AS id, TRIM(CONCAT_WS(' ', e.first_name, e.last_name)) AS name, e.specialization, e.qualification, e.photo_url,
      (SELECT price::float FROM consultation_master c WHERE c.emp_id = e.employee_id AND c.hospital_id = e.hospital_id AND c.is_active IS NOT FALSE ORDER BY c.consultation_id DESC LIMIT 1) AS fee,
      (SELECT json_agg(json_build_object('from', TO_CHAR(m.from_time, 'HH24:MI'), 'to', TO_CHAR(m.to_time, 'HH24:MI')) ORDER BY m.from_time) FROM doctor_shift_master m WHERE ${WORKS} AND m.shift_date = CURRENT_DATE) AS today,
      EXISTS (SELECT 1 FROM doctor_shift_master m WHERE ${WORKS} AND m.shift_date = CURRENT_DATE AND LOCALTIME >= m.from_time AND LOCALTIME < m.to_time) AS in_now,
      EXISTS (SELECT 1 FROM doctor_shift_master m WHERE ${WORKS} AND m.shift_date = CURRENT_DATE AND LOCALTIME < m.from_time) AS later,
      (SELECT json_build_object('date', TO_CHAR(m.shift_date, 'YYYY-MM-DD'), 'from', TO_CHAR(m.from_time, 'HH24:MI'), 'to', TO_CHAR(m.to_time, 'HH24:MI'))
         FROM doctor_shift_master m WHERE ${WORKS} AND m.shift_date > CURRENT_DATE ORDER BY m.shift_date, m.from_time LIMIT 1) AS next
    FROM employees e WHERE e.hospital_id = $1 AND e.is_active IS NOT FALSE AND e.role ILIKE '%doctor%' ORDER BY name`, [hospitalId]);
  return rows.map(({ photo_url, in_now, later, ...d }) => ({ ...d, today: d.today || [], status: in_now ? "in" : later ? "later" : "out",
    photo: photoFile(photo_url) ? `/api/public-clinic/photo/${d.id}?k=${photoKey(d.id)}` : null }));
}
