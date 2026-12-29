import jwt from 'jsonwebtoken';
import { fileName, mayOpen } from './fileAccess.js';

// Sort options are pasted into ORDER BY by many controllers, so allow only plain column names and ASC/DESC.
export const safeSortParams = (req, res, next) => {
  for (const [key, value] of Object.entries(req.query)) {
    const order = /^(sort|sort_?order|sort_?dir(ection)?|order)$/i.test(key);
    const column = /^(sort_?by|sort_?field|sort_?col(umn)?|order_?by)$/i.test(key);
    if (!order && !column) continue;
    const ok = typeof value === 'string' && (column ? /^[a-z_]+$/i : /^(asc|desc)$/i).test(value);
    if (!ok) delete req.query[key]; // the controller's default applies
  }
  next();
};

// Wrong passwords and one-time codes: 10 per account and 50 per address in 15 minutes.
// ponytail: counted in memory, so per server process; use a shared store if you run several.
const WINDOW = 15 * 60 * 1000;
const hits = new Map();
const count = (key) => {
  const entry = hits.get(key);
  if (entry && entry.until > Date.now()) return entry;
  const fresh = { n: 0, until: Date.now() + WINDOW };
  hits.set(key, fresh);
  return fresh;
};
setInterval(() => hits.forEach((v, k) => v.until < Date.now() && hits.delete(k)), WINDOW).unref();

export const limitLogins = (req, res, next) => {
  if (req.method !== 'POST' || !/(login|otp|password|clinics)/i.test(req.path)) return next();
  const who = String(req.body?.email ?? req.body?.phone ?? req.body?.mobile ?? req.body?.identifier ?? '').toLowerCase();
  // the sign-in page's branch check counts wrong tries on its own, so half-typed passwords never lock out a real sign-in
  const check = req.body?.check_only === true;
  const bucket = check ? 'check|' : '';
  const account = count(`${bucket}${req.ip}|${who}`);
  const address = count(`${bucket}${req.ip}`);
  if (account.n >= 10 || address.n >= 50) {
    return res.status(429).json({ success: false, message: 'Too many attempts. Try again in 15 minutes.' });
  }
  const sendsMessage = /send|forgot/i.test(req.path); // each of these emails or texts someone
  res.on('finish', () => {
    // res.locals.failed: a wrong password answered with 200. A check never clears the wrong-password count.
    if (sendsMessage || res.statusCode >= 400 || res.locals.failed) { account.n++; address.n++; } else if (!check) account.n = 0;
  });
  next();
};

// Uploaded files need a login. <img> and <a> cannot send an Authorization header, so the token is also
// kept in an HttpOnly cookie that the browser sends only for /uploads.
const production = process.env.NODE_ENV === 'production';
const cookieOptions = { httpOnly: true, path: '/uploads', secure: production, sameSite: production ? 'none' : 'lax' };

export const rememberForFiles = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (req.user && token) res.cookie('hxp_files', token, cookieOptions);
  next();
};

export const forgetFiles = (req, res) => res.clearCookie('hxp_files', cookieOptions).json({ success: true });

// The user manual needs a login too (same cookie), but is the same for every hospital.
export const requireManualLogin = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1]
    ?? req.headers.cookie?.match(/(?:^|;\s*)hxp_files=([^;]+)/)?.[1];
  try { jwt.verify(token, process.env.JWT_SECRET); } catch { return res.status(401).send('Sign in to open the user manual'); }
  next();
};

export const requireFileLogin = async (req, res, next) => {
  const name = fileName(req.path);
  if (name === null) return res.status(404).json({ message: 'File not found' });
  if (name.startsWith('hospital/')) return next(); // hospital logos appear on public pages
  const token = req.headers.authorization?.split(' ')[1]
    ?? req.headers.cookie?.match(/(?:^|;\s*)hxp_files=([^;]+)/)?.[1];
  let user;
  try {
    user = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: 'Sign in to open this file' });
  }
  try {
    // 404, so another hospital cannot tell the file exists
    return (await mayOpen(user, name)) ? next() : res.status(404).json({ message: 'File not found' });
  } catch (error) {
    console.error('file access check failed:', error.message);
    return res.status(500).json({ message: 'Internal server error' });
  }
};
