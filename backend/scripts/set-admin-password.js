// Set the admin dashboard's username and password in .env.
//
//   npm run set-admin-password                      -> user "admin", random password (printed once)
//   npm run set-admin-password -- maria             -> user "maria", random password
//   npm run set-admin-password -- maria "My pass"   -> user "maria", that password (12+ characters)
//
// Only a hash of the password is saved. Changing it signs out every session.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const envPath = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '.env');
const [username = 'admin', given] = process.argv.slice(2);

if (!/^[A-Za-z0-9._@-]{3,40}$/.test(username)) {
  console.error('Username: 3-40 letters, digits or . _ @ -');
  process.exit(1);
}
if (given !== undefined && given.length < 12) {
  console.error('Password must be at least 12 characters.');
  process.exit(1);
}

const password = given ?? crypto.randomBytes(12).toString('base64url');
const salt = crypto.randomBytes(16);
const hash = `scrypt$${salt.toString('hex')}$${crypto.scryptSync(password, salt, 64).toString('hex')}`;

let env = fs.existsSync(envPath) ? fs.readFileSync(envPath, 'utf8') : '';
const setVar = (key, value, keepExisting = false) => {
  const line = new RegExp(`^${key}=.*$`, 'm');
  if (line.test(env)) {
    if (!keepExisting) env = env.replace(line, `${key}=${value}`);
  } else {
    env += `${env.endsWith('\n') || env === '' ? '' : '\n'}${key}=${value}\n`;
  }
};

if (!/^ADMIN_USERNAME=/m.test(env)) env += `${env.endsWith('\n') ? '' : '\n'}\n# Admin dashboard (http://localhost:5000/admin). Set with: npm run set-admin-password\n`;
setVar('ADMIN_USERNAME', username);
setVar('ADMIN_PASSWORD_HASH', `'${hash}'`);
const secret = (env.match(/^ADMIN_SESSION_SECRET=(.*)$/m) || [])[1];
if (!secret || secret.length < 32) setVar('ADMIN_SESSION_SECRET', crypto.randomBytes(32).toString('hex'));

fs.writeFileSync(envPath, env);
console.log(`Admin login saved to .env\n  Username: ${username}\n  Password: ${given ? '(the one you gave)' : password}`);

// Staff accounts live in MongoDB once the API has started. .env is only used to
// create the first one, so also reset (or create) this user in the database:
// the way back in when the owner's password is lost.
const { default: dotenv } = await import('dotenv');
const parsed = dotenv.parse(env);
if (!parsed.MONGODB_URI) {
  console.log('No MONGODB_URI in .env: the account is created when the API first starts.');
} else {
  const { default: mongoose } = await import('mongoose');
  const { AdminUser } = await import('../src/models/ops.js');
  await mongoose.connect(parsed.MONGODB_URI, { dbName: parsed.MONGODB_DB || 'hummingbird', serverSelectionTimeoutMS: 15000 });
  const name = username.toLowerCase();
  const existing = await AdminUser.findOne({ username: name });
  if (existing) {
    existing.passwordHash = hash;
    existing.active = true;
    existing.passwordChangedAt = new Date();
    await existing.save();
    console.log(`Password reset for "${name}" in the database (role: ${existing.role}). Their open sessions are signed out.`);
  } else if ((await AdminUser.estimatedDocumentCount()) > 0) {
    await AdminUser.create({ username: name, name, role: 'owner', passwordHash: hash, passwordChangedAt: new Date() });
    console.log(`Created owner account "${name}" in the database.`);
  } else {
    console.log('No accounts in the database yet: the API creates this one as the owner when it starts.');
  }
  await mongoose.disconnect();
}
console.log('Restart the API if it is running.');
