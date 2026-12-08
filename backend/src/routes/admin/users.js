// Sign-in, own profile and password, admin users, roles and the activity log.
import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { AdminUser, ActivityLog, ROLES } from '../../models/ops.js';
import { HttpError, str } from '../../lib/validate.js';
import { clean } from '../../lib/fields.js';
import { logActivity } from '../../lib/records.js';
import {
  COOKIE,
  PERMISSIONS,
  ROLE_LABELS,
  ROLE_PERMISSIONS,
  checkPasswordStrength,
  cookieOptions,
  createSession,
  findLogin,
  hashPassword,
  requirePermission,
  verifyPassword,
} from '../../lib/auth.js';
import { escapeRegex, loadById, pageParams, queryDate, DAY } from './helpers.js';

/* --------------------------------------------- before sign-in (public) */

export const authPublic = Router();

const loginLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many sign-in attempts. Please wait 15 minutes.' },
});

authPublic.post('/login', loginLimit, async (req, res) => {
  const username = str(req.body?.username, 60).toLowerCase();
  const user = await findLogin(username, String(req.body?.password || ''));
  if (!user) {
    logActivity({ ip: req.ip, admin: { username: username || '(blank)' } }, 'auth.login_failed', { entity: 'auth', summary: `Failed sign-in for "${username}"` });
    throw new HttpError(401, 'Wrong username or password.');
  }
  user.lastLoginAt = new Date();
  await user.save();
  res.cookie(COOKIE, createSession(user), cookieOptions());
  logActivity({ ip: req.ip, admin: { username: user.username } }, 'auth.login', { entity: 'auth', summary: 'Signed in' });
  res.json({ ok: true });
});

authPublic.post('/logout', (req, res) => {
  const { maxAge, ...options } = cookieOptions();
  res.clearCookie(COOKIE, options);
  res.json({ ok: true });
});

/* --------------------------------------------------- after sign-in */

export const usersAdmin = Router();

const publicUser = (u) => ({
  _id: u._id,
  username: u.username,
  name: u.name,
  email: u.email,
  role: u.role,
  roleLabel: ROLE_LABELS[u.role],
  active: u.active,
  lastLoginAt: u.lastLoginAt,
  passwordChangedAt: u.passwordChangedAt,
  createdAt: u.createdAt,
});

usersAdmin.get('/me', async (req, res) => {
  const user = await AdminUser.findById(req.admin.id).lean();
  res.json({ ...publicUser(user), permissions: req.admin.permissions });
});

const profileSpec = {
  name: { type: 'string', label: 'Name', max: 80 },
  email: { type: 'email', label: 'Email' },
};

usersAdmin.patch('/me', async (req, res) => {
  const user = await loadById(AdminUser, req.admin.id, 'User');
  user.set(clean(profileSpec, req.body || {}, { partial: true }));
  await user.save();
  logActivity(req, 'user.profile', { entity: 'user', entityId: user._id, summary: 'Updated own profile' });
  res.json({ ...publicUser(user), permissions: req.admin.permissions });
});

usersAdmin.post('/me/password', async (req, res) => {
  const user = await loadById(AdminUser, req.admin.id, 'User');
  if (!verifyPassword(String(req.body?.currentPassword || ''), user.passwordHash)) throw new HttpError(400, 'The current password is wrong.');
  const next = String(req.body?.newPassword || '');
  checkPasswordStrength(next, user.username);
  if (verifyPassword(next, user.passwordHash)) throw new HttpError(400, 'Choose a password different from the current one.');
  user.passwordHash = hashPassword(next);
  user.passwordChangedAt = new Date();
  await user.save();
  // Other sessions end (their token no longer matches); this one gets a new token.
  res.cookie(COOKIE, createSession(user), cookieOptions());
  logActivity(req, 'user.password', { entity: 'user', entityId: user._id, summary: 'Changed own password' });
  res.json({ ok: true });
});

/* ------------------------------------------------------------- roles */

usersAdmin.get('/roles', (_req, res) => {
  res.json({
    permissions: Object.entries(PERMISSIONS).map(([key, label]) => ({ key, label })),
    roles: ROLES.map((role) => ({ role, label: ROLE_LABELS[role], permissions: ROLE_PERMISSIONS[role] })),
  });
});

/* ------------------------------------------------------------- users */

const canManage = requirePermission('users.manage');
const userSpec = {
  username: { type: 'string', required: true, label: 'Username', max: 40, pattern: /^[a-z0-9._-]{3,40}$/i, patternMessage: 'must be 3–40 letters, numbers, dots, dashes or underscores' },
  name: { type: 'string', label: 'Name', max: 80 },
  email: { type: 'email', label: 'Email' },
  role: { type: 'enum', values: ROLES, label: 'Role' },
  active: { type: 'boolean' },
};

/** At least one active owner must always remain. */
async function keepAnOwner(user, next) {
  const losing = user.role === 'owner' && user.active && (next.role !== 'owner' || next.active === false);
  if (!losing) return;
  const owners = await AdminUser.countDocuments({ role: 'owner', active: true, _id: { $ne: user._id } });
  if (!owners) throw new HttpError(409, 'There must always be at least one active owner.');
}

usersAdmin.get('/users', canManage, async (_req, res) => {
  const users = await AdminUser.find().sort({ active: -1, role: 1, username: 1 }).lean();
  res.json({ items: users.map(publicUser) });
});

usersAdmin.post('/users', canManage, async (req, res) => {
  const data = clean(userSpec, { role: 'reception', active: true, ...req.body });
  data.username = data.username.toLowerCase();
  if (await AdminUser.exists({ username: data.username })) throw new HttpError(409, `The username "${data.username}" is taken.`);
  const password = String(req.body?.password || '');
  checkPasswordStrength(password, data.username);
  const user = await AdminUser.create({ ...data, passwordHash: hashPassword(password), passwordChangedAt: new Date() });
  logActivity(req, 'user.create', { entity: 'user', entityId: user._id, summary: `Created user ${user.username} (${ROLE_LABELS[user.role]})` });
  res.status(201).json(publicUser(user));
});

usersAdmin.patch('/users/:id', canManage, async (req, res) => {
  const user = await loadById(AdminUser, req.params.id, 'User');
  const { username, ...spec } = userSpec;
  const data = clean(spec, req.body || {}, { partial: true });
  if (String(user._id) === req.admin.id && ((data.role && data.role !== user.role) || data.active === false)) {
    throw new HttpError(409, 'You cannot change your own role or disable yourself.');
  }
  await keepAnOwner(user, { role: data.role ?? user.role, active: data.active ?? user.active });
  const changes = Object.keys(data).filter((k) => data[k] !== user[k]);
  user.set(data);
  if (req.body?.password) {
    checkPasswordStrength(req.body.password, user.username);
    user.passwordHash = hashPassword(req.body.password);
    user.passwordChangedAt = new Date();
    changes.push('password reset');
  }
  await user.save();
  if (changes.length) logActivity(req, 'user.update', { entity: 'user', entityId: user._id, summary: `Updated user ${user.username}: ${changes.join(', ')}` });
  res.json(publicUser(user));
});

usersAdmin.delete('/users/:id', canManage, async (req, res) => {
  const user = await loadById(AdminUser, req.params.id, 'User');
  if (String(user._id) === req.admin.id) throw new HttpError(409, 'You cannot delete yourself.');
  await keepAnOwner(user, { role: null, active: false });
  await user.deleteOne();
  logActivity(req, 'user.delete', { entity: 'user', entityId: user._id, summary: `Deleted user ${user.username}` });
  res.json({ ok: true });
});

/* ------------------------------------------------------- activity log */

usersAdmin.get('/activity', requirePermission('activity.view'), async (req, res) => {
  const filter = {};
  const user = str(req.query.user, 60);
  if (user) filter.username = user.toLowerCase();
  const entity = str(req.query.entity, 40);
  if (entity) filter.entity = entity;
  const entityId = str(req.query.entityId, 60);
  if (entityId) filter.entityId = entityId;
  const q = str(req.query.q, 80);
  if (q) filter.summary = new RegExp(escapeRegex(q), 'i');
  const from = queryDate(req.query.from);
  const to = queryDate(req.query.to);
  if (from || to) {
    filter.at = {};
    if (from) filter.at.$gte = from;
    if (to) filter.at.$lt = new Date(to.getTime() + DAY);
  }
  const { page, pageSize, skip } = pageParams(req.query, 50);
  const [items, total, users, entities] = await Promise.all([
    ActivityLog.find(filter).sort({ at: -1 }).skip(skip).limit(pageSize).lean(),
    ActivityLog.countDocuments(filter),
    ActivityLog.distinct('username'),
    ActivityLog.distinct('entity'),
  ]);
  res.json({ page, pageSize, total, items, users: users.filter(Boolean).sort(), entities: entities.filter(Boolean).sort() });
});
