// Reads and checks the environment once, at start-up.
import 'dotenv/config';

const required = (name) => {
  const value = process.env[name];
  if (!value) {
    console.error(`Missing ${name}. Copy .env.example to .env and fill it in.`);
    process.exit(1);
  }
  return value;
};

const list = (value) =>
  String(value || '')
    .split(',')
    .map((s) => s.trim().replace(/\/$/, ''))
    .filter(Boolean);

export const config = {
  port: Number(process.env.PORT) || 5000,
  isProduction: process.env.NODE_ENV === 'production',
  mongoUri: required('MONGODB_URI'),
  mongoDb: process.env.MONGODB_DB || 'hummingbird',
  corsOrigins: list(process.env.CORS_ORIGINS || 'http://localhost:3000,http://localhost:3100'),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
  },
  mailFrom: process.env.MAIL_FROM || 'Hummingbird Surf House <info@hummingbirdsurfhouse.com>',
  staffEmail: process.env.STAFF_EMAIL || '',
  /** Public address of the booking engine, for links in emails to guests. */
  bookingEngineUrl: (process.env.BOOKING_ENGINE_URL || 'http://localhost:3100').replace(/\/$/, ''),
  admin: {
    username: process.env.ADMIN_USERNAME || 'admin',
    passwordHash: process.env.ADMIN_PASSWORD_HASH || '',
    sessionSecret: process.env.ADMIN_SESSION_SECRET || '',
    get enabled() {
      return Boolean(this.passwordHash && this.sessionSecret && this.sessionSecret.length >= 32);
    },
  },
};
