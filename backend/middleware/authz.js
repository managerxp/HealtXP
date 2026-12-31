// Who may do what, applied to every /api request after requireLogin.
//   super admin    the ADMIN_EMAIL account: no hospital, may do anything
//   hospital staff limited to their own hospital; administration is for role "admin"
//   patient        limited to their own family's records
import multer from 'multer';
import pool from '../config/database.js';
import { tenant } from '../config/tenant.js';
import { recordUploads } from './fileAccess.js';
import { FEATURES, excludedFor, closedBy } from '../utils/features.js';
import { blocked, hideClinicalFields } from '../utils/clinicalAccess.js';

const deny = (res, message = 'You do not have access to this') => res.status(403).json({ message });
export const isSuperAdmin = (u) => !u.hospital_id && !!u.role && u.role === process.env.ADMIN_ROLE;
const isStaff = (u) => !!u.hospital_id && !!u.role && u.role !== 'patient';
const isHospitalAdmin = (u) => isStaff(u) && u.role.toLowerCase() === 'admin';
const patientIdOf = (u) => Number(u.patientId ?? u.id);

const PROFILE_SWITCH = /^\/(auth|patients)\/(select|switch)-profile\/?$/;

// [methods, path] only the super admin may call
const PLATFORM = [
  [['GET'], /^\/hospital-info\/?$/],
  [['DELETE'], /^\/hospital-info(\/|$)/],
  [['PUT', 'PATCH'], /^\/hospital-info\/\d+\/status\/?$/],
  [['GET'], /^\/plans(\/subscriptions)?\/?$/],
  [['GET'], /^\/usage(\/|$)/],
  [['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], /^\/master-templates(\/|$)/],
  [['POST'], /^\/plans\/?$/],
  [['PUT', 'DELETE'], /^\/plans\/\d+/],
  [['POST', 'PUT', 'PATCH', 'DELETE'], /^\/country-currencies(\/|$)/],
];

// [methods, path] that need a hospital admin
const ADMIN_ONLY = [
  [['POST', 'PUT', 'PATCH', 'DELETE'], /^\/(employees|roles|departments|designations|tab-access|tab-master)(\/|$)/],
  [['PUT', 'PATCH'], /^\/hospital-info(\/|$)/],
  [['POST', 'PUT', 'PATCH', 'DELETE'], /^\/dashboard-access(\/|$)/], // or staff could give themselves access
  [['PUT'], /^\/portal-link(\/|$)/],
  [['PUT'], /^\/practice-address(\/|$)/],
  [['POST'], /^\/online-pay\/refund(\/|$)/], // giving money back
  [['PUT'], /^\/online-pay\/settings(\/|$)/], // where patients' money goes
  [['POST'], /^\/plans\/subscribe\/?$/],
  [['DELETE'], /^\/patients\/\d+\/?$/],
  [['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], /^\/privacy\/admin(\/|$)/],
  [['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], /^\/autopilot(\/|$)/],
  [['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], /^\/fhir-keys(\/|$)/],
  [['GET', 'POST', 'PUT', 'PATCH', 'DELETE'], /^\/hl7(\/|$)/],
];

const matches = (rules, req) => rules.some(([methods, path]) => methods.includes(req.method) && path.test(req.path));

// true if the request names a hospital other than the user's own
const otherHospital = (user, ...sources) =>
  sources.some((s) => ['hospital_id', 'hospitalId'].some((k) => s?.[k] !== undefined && s[k] !== '' && String(s[k]) !== String(user.hospital_id)));

const sameFamily = async (a, b) => (await pool.query(
  `SELECT 1 FROM patients a JOIN patients b ON b.patient_id = $2
    WHERE a.patient_id = $1 AND (a.patient_id = b.patient_id OR a.contact_id = b.contact_id
      OR a.parent_patient_id = b.patient_id OR b.parent_patient_id = a.patient_id OR a.parent_patient_id = b.parent_patient_id)`,
  [a, b],
)).rowCount > 0;

// record-by-id routes whose owning hospital we can look up
const OWNED = [
  [/^\/patients\/(?:profile\/)?(\d+)(\/|$)/, 'SELECT hospital_id FROM patients WHERE patient_id = $1'],
  [/^\/employees\/(\d+)(\/|$)/, 'SELECT hospital_id FROM employees WHERE employee_id = $1'],
  [/^\/(?:hospital-info|plans\/subscription|designations\/hospital)\/(\d+)(\/|$)/, null], // the id is the hospital
];

async function check(req, res, next) {
  const user = req.user;
  if (!user || isSuperAdmin(user)) return next(); // no user = public endpoint

  const target = Number(req.body?.patient_id ?? req.body?.patientId);

  if (!isStaff(user)) {
    const me = patientIdOf(user);
    if (!me) return deny(res);
    if (PROFILE_SWITCH.test(req.path)) {
      return target && (await sameFamily(me, target)) ? next() : deny(res);
    }
    if (req.method === 'GET' && /^\/portal\/(appointments|my-data|requests|discharge-summaries|prescriptions|video-visits|refills|results|reports(\/\d+\/file)?)\/?$/.test(req.path)) return next();
    if (req.method === 'POST' && /^\/portal\/(requests|refills|video-visits\/\d+\/join)\/?$/.test(req.path)) return next();
    if (req.method === 'GET' && /^\/portal\/(booking|slots|bills|vitals)\/?$/.test(req.path)) return next();
    if (req.method === 'GET' && /^\/portal\/prescriptions\/[\w-]+\/voice\/?$/.test(req.path)) return next();
    if (req.method === 'POST' && /^\/portal\/(bookings(\/\d+\/(cancel|reschedule|pay))?|family)\/?$/.test(req.path)) return next();
    const own = req.path.match(/^\/(?:patients|appointments\/patient|prescriptions\/patient)\/(\d+)(\/profiles)?\/?$/);
    return req.method === 'GET' && Number(own?.[1]) === me ? next() : deny(res);
  }

  if (matches(PLATFORM, req)) return deny(res);
  const editingSelf = req.method === 'PUT' && req.path.replace(/\/$/, '') === `/employees/${user.id}`;
  if (matches(ADMIN_ONLY, req) && !isHospitalAdmin(user) && !editingSelf) return deny(res, 'Admin access required');

  if (blocked(user, req.path)) return deny(res, 'Your role does not include these clinical records. Ask your admin if your job needs them.');
  hideClinicalFields(user, req.path, res);

  if (otherHospital(user, req.query, req.body)) return deny(res);
  if (FEATURES.some((f) => f.api.includes(req.path.split('/')[1]))) {
    const locked = closedBy(req.path, await excludedFor(user.hospital_id));
    if (locked) return res.status(403).json({ message: `${locked.label} is not part of your plan. See My Plan to upgrade.`, feature_locked: true });
  }
  const ids = [[PROFILE_SWITCH.test(req.path) && target, OWNED[0][1]]];
  for (const [path, sql] of OWNED) {
    const id = req.path.match(path)?.[1];
    if (id) ids.push([id, sql]);
  }
  for (const [id, sql] of ids) {
    if (!id) continue;
    const owner = sql ? (await pool.query(sql, [id])).rows[0]?.hospital_id : id;
    if (owner != null && String(owner) !== String(user.hospital_id)) return deny(res);
  }

  // lists that filter by hospital must not return every hospital just because none was named
  req.query.hospital_id ??= String(user.hospital_id);
  next();
}

// Everything after this point reaches the database as that hospital only (see config/tenant.js).
const scopeTo = (user, next) => (user?.hospital_id && !isSuperAdmin(user)
  ? (...args) => tenant.run(user.hospital_id, next, ...args)
  : next);

export const authorize = (req, res, next) => check(req, res, scopeTo(req.user, next)).catch((error) => {
  console.error('authorization check failed:', error);
  res.status(500).json({ message: 'Internal server error' });
});

// Multipart bodies are only parsed inside the route, so repeat the hospital check after every upload.
// Must be imported before any route module creates its upload middleware.
const uploader = Object.getPrototypeOf(multer());
for (const method of ['single', 'array', 'fields', 'any', 'none']) {
  const original = uploader[method];
  uploader[method] = function (...args) {
    const parse = original.apply(this, args);
    return (req, res, next) => parse(req, res, (error) => {
      if (!error && req.user && isStaff(req.user) && otherHospital(req.user, req.body)) return deny(res);
      const proceed = () => scopeTo(req.user, next)(error); // upload parsing loses the request context
      if (error || !req.user || !isStaff(req.user)) return proceed();
      recordUploads(req, req.user.hospital_id).then(proceed, next);
    });
  };
}
