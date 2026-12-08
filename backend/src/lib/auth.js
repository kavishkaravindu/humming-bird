// Admin users, roles and sessions.
//
// - Passwords are stored only as scrypt hashes.
// - A signed session token sits in an HttpOnly, SameSite=Strict cookie.
// - The token carries a fingerprint of the user's password hash, so changing a
//   password (or disabling the user) signs out that user's sessions.
// - Every admin route declares the permission it needs (requirePermission).
import crypto from 'node:crypto';
import { config } from '../config.js';
import { HttpError } from './validate.js';
import { AdminUser } from '../models/ops.js';

export const COOKIE = 'hb_admin';
const SESSION_HOURS = 12;

/* ------------------------------------------------------------ permissions */

export const PERMISSIONS = {
  'dashboard.view': 'See the overview',
  'bookings.view': 'See bookings and the calendar',
  'bookings.edit': 'Create, change, confirm, cancel bookings; email guests; block rooms',
  'payments.view': 'See payments and invoices',
  'payments.record': 'Record payments and refunds',
  'customers.view': 'See customers',
  'customers.edit': 'Edit customer notes',
  'rooms.manage': 'Manage rooms and room prices',
  'packages.manage': 'Manage packages and package prices',
  'services.manage': 'Manage facilities and services',
  'restaurant.manage': 'Manage restaurant and menus',
  'gallery.manage': 'Manage the gallery',
  'content.manage': 'Edit website content',
  'reports.view': 'See and export reports',
  'activity.view': 'See the activity log',
  'users.manage': 'Manage admin users and roles',
  'settings.manage': 'Change system settings',
};

const ALL = Object.keys(PERMISSIONS);
export const ROLE_PERMISSIONS = {
  owner: ALL,
  manager: ALL.filter((p) => !['users.manage', 'settings.manage'].includes(p)),
  reception: ['dashboard.view', 'bookings.view', 'bookings.edit', 'payments.view', 'payments.record', 'customers.view', 'customers.edit'],
  accountant: ['dashboard.view', 'bookings.view', 'payments.view', 'payments.record', 'customers.view', 'reports.view'],
  content: ['dashboard.view', 'packages.manage', 'services.manage', 'restaurant.manage', 'gallery.manage', 'content.manage', 'rooms.manage'],
};
export const ROLE_LABELS = {
  owner: 'Owner',
  manager: 'Manager',
  reception: 'Reception',
  accountant: 'Accountant',
  content: 'Content editor',
};

/* --------------------------------------------------------------- passwords */

export function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(String(password), salt, 64);
  return `scrypt$${salt.toString('hex')}$${hash.toString('hex')}`;
}

export function verifyPassword(password, stored) {
  const [scheme, saltHex, hashHex] = String(stored || '').split('$');
  if (scheme !== 'scrypt' || !saltHex || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(String(password), Buffer.from(saltHex, 'hex'), expected.length);
  return crypto.timingSafeEqual(actual, expected);
}

export function checkPasswordStrength(password, username = '') {
  const p = String(password || '');
  if (p.length < 8) throw new HttpError(400, 'The password must be at least 8 characters.');
  if (p.length > 200) throw new HttpError(400, 'The password is too long.');
  if (username && p.toLowerCase().includes(String(username).toLowerCase())) {
    throw new HttpError(400, 'The password must not contain the username.');
  }
}

/** A hash to compare against when the username does not exist (same timing). */
const DUMMY_HASH = hashPassword(crypto.randomBytes(16).toString('hex'));

/** Returns the user, or null. Takes the same time whether or not the user exists. */
export async function findLogin(username, password) {
  const user = await AdminUser.findOne({ username: String(username || '').trim().toLowerCase() });
  const ok = verifyPassword(password, user?.passwordHash || DUMMY_HASH);
  return ok && user?.active ? user : null;
}

/**
 * First start after the upgrade: if there are no admin users yet, create the
 * owner from ADMIN_USERNAME / ADMIN_PASSWORD_HASH in .env.
 */
export async function ensureFirstAdmin() {
  if ((await AdminUser.estimatedDocumentCount()) > 0) return;
  if (!config.admin.passwordHash) {
    console.warn('No admin users yet. Run: npm run set-admin-password');
    return;
  }
  try {
    await AdminUser.create({
      username: config.admin.username.toLowerCase(),
      name: 'Owner',
      role: 'owner',
      passwordHash: config.admin.passwordHash,
    });
  } catch (err) {
    if (err.code === 11000) return; // created by another process at the same moment
    throw err;
  }
  console.log(`Created the first admin user "${config.admin.username}" (owner).`);
}

/* ---------------------------------------------------------------- sessions */

const b64url = (buf) => Buffer.from(buf).toString('base64url');
const fingerprint = (hash) => crypto.createHash('sha256').update(String(hash)).digest('hex').slice(0, 16);
const sign = (payload) => b64url(crypto.createHmac('sha256', config.admin.sessionSecret).update(payload).digest());

export function createSession(user) {
  if (!config.admin.sessionSecret || config.admin.sessionSecret.length < 32) {
    throw new HttpError(503, 'Admin sessions are not set up. Run: npm run set-admin-password');
  }
  const payload = b64url(JSON.stringify({ id: String(user._id), v: fingerprint(user.passwordHash), exp: Date.now() + SESSION_HOURS * 3600_000 }));
  return `${payload}.${sign(payload)}`;
}

function readToken(token) {
  if (!config.admin.sessionSecret || typeof token !== 'string') return null;
  const [payload, signature] = token.split('.');
  if (!payload || !signature) return null;
  const expected = sign(payload);
  if (signature.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}

const readCookie = (req, name) => {
  for (const part of String(req.headers.cookie || '').split(';')) {
    const [key, ...rest] = part.trim().split('=');
    if (key === name) return decodeURIComponent(rest.join('='));
  }
  return null;
};

export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: config.isProduction,
  path: '/',
  maxAge: SESSION_HOURS * 3600_000,
});

/**
 * Guards /api/admin. Loads the user (so a disabled user or a changed password
 * takes effect at once) and refuses changes without the dashboard's header.
 */
export async function requireAdmin(req, _res, next) {
  try {
    const token = readToken(readCookie(req, COOKIE));
    if (!token) throw new HttpError(401, 'Please sign in.');
    const user = await AdminUser.findById(token.id).lean();
    if (!user || !user.active || fingerprint(user.passwordHash) !== token.v) throw new HttpError(401, 'Please sign in.');
    if (req.method !== 'GET' && req.get('X-HB-Admin') !== '1') throw new HttpError(403, 'Request refused.');
    req.admin = {
      id: String(user._id),
      username: user.username,
      name: user.name,
      role: user.role,
      permissions: ROLE_PERMISSIONS[user.role] || [],
    };
    next();
  } catch (err) {
    next(err);
  }
}

/** Route guard: the signed-in user needs every listed permission. */
export const requirePermission = (...perms) => (req, _res, next) => {
  const missing = perms.filter((p) => !req.admin?.permissions.includes(p));
  if (missing.length) return next(new HttpError(403, 'Your role does not allow this. Ask the owner for access.'));
  next();
};

export const can = (req, perm) => Boolean(req.admin?.permissions.includes(perm));
