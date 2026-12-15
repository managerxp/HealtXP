// Who may open a file under /uploads. Staff get their own hospital's files, patients their family's,
// the super admin everything. Two ways to know whose a file is:
//   1. uploaded_files, written as each upload arrives
//   2. otherwise, a record the user is allowed to see that points at the file
import path from 'node:path';
import pool from '../config/database.js';
import { tenant } from '../config/tenant.js';

const uploadsDir = () => path.join(process.cwd(), 'uploads');

// "/lab_results/x.pdf" -> "lab_results/x.pdf", or null for anything that could point somewhere else
export const fileName = (urlPath) => {
  let name;
  try { name = decodeURIComponent(urlPath); } catch { return null; }
  const parts = name.replace(/^\//, '').split('/');
  return name.includes('\\') || parts.some((p) => p === '' || p === '.' || p === '..') ? null : parts.join('/');
};

export async function recordUploads(req, hospitalId) {
  const files = [req.file, ...(Array.isArray(req.files) ? req.files : Object.values(req.files ?? {}).flat())];
  for (const file of files) {
    if (!file?.path) continue; // kept in memory: found through its record instead
    const name = path.relative(uploadsDir(), path.resolve(file.path)).replaceAll('\\', '/');
    await tenant.exit(() => pool.query(
      'INSERT INTO uploaded_files (name, hospital_id) VALUES ($1, $2) ON CONFLICT (name) DO NOTHING',
      [name, hospitalId],
    ));
  }
}

let columns; // [{ t, c, has_patient }] of every column that may hold a file address
const fileColumns = async () => columns ??= (await tenant.exit(() => pool.query(`
  SELECT quote_ident(c.relname) AS t, quote_ident(a.attname) AS c,
         EXISTS (SELECT 1 FROM pg_attribute x WHERE x.attrelid = c.oid AND x.attname = 'patient_id') AS has_patient
    FROM pg_class c JOIN pg_attribute a ON a.attrelid = c.oid AND a.attnum > 0 AND NOT a.attisdropped
   WHERE c.relnamespace = 'public'::regnamespace AND c.relkind = 'r' AND c.relrowsecurity
     AND a.attname ~* '(url|path|photo|signature|logo|badge|attach|file|image|document|report|upload|custom_elements)'
     AND format_type(a.atttypid, NULL) ~ '(text|character|json)'`))).rows;

const FAMILY = `SELECT b.patient_id FROM patients a JOIN patients b ON a.patient_id = b.patient_id OR a.contact_id = b.contact_id
  OR a.parent_patient_id = b.patient_id OR b.parent_patient_id = a.patient_id OR a.parent_patient_id = b.parent_patient_id
  WHERE a.patient_id = $2`;

export async function mayOpen(user, name) {
  if (!user.hospital_id && user.role && user.role === process.env.ADMIN_ROLE) return true;
  const staff = !!user.hospital_id && user.role !== 'patient';
  const me = Number(user.patientId ?? user.id);
  if (!staff && !(user.role === 'patient' && me)) return false;

  if (staff) {
    const owner = (await pool.query('SELECT hospital_id FROM uploaded_files WHERE name = $1', [name])).rows[0];
    if (owner) return String(owner.hospital_id) === String(user.hospital_id);
  }

  // stored addresses differ ("uploads/x", "/uploads/x", "http://host/uploads/x", Windows slashes)
  const pattern = `%uploads/${name.replace(/[\\%_]/g, '\\$&')}%`;
  const tables = (await fileColumns()).filter((x) => staff || x.has_patient);
  const sql = `SELECT 1 WHERE ${tables.map(({ t, c }) => `EXISTS (SELECT 1 FROM ${t} WHERE regexp_replace(${c}::text, '\\\\+', '/', 'g') LIKE $1${
    staff ? '' : ` AND patient_id IN (${FAMILY})`})`).join(' OR ')}`;
  const search = () => pool.query(sql, staff ? [pattern] : [pattern, me]);
  // as the hospital, so row level security hides other hospitals' records
  const found = await (staff ? tenant.run(user.hospital_id, search) : search());
  return found.rowCount > 0;
}
