import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import mongoose from 'mongoose';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { bookings } from './routes/bookings.js';
import { forms } from './routes/forms.js';
import { admin } from './routes/admin.js';
import { publicApi } from './routes/public.js';
import { emailEnabled } from './lib/mailer.js';
import { UPLOAD_DIR, uploadHeaders } from './lib/uploads.js';

// The dashboard's files live in the project's top-level admin/ folder.
const ADMIN_DIR = process.env.ADMIN_DIR
  ? path.resolve(process.env.ADMIN_DIR)
  : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'admin');

// In development the website (3000) and booking engine (3100) may be opened
// from another device on the network, so private addresses on those ports are allowed.
const LAN_DEV_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+):(3000|3100|5173)$/;

const allowedOrigin = (origin) =>
  !origin || config.corsOrigins.includes(origin) || (!config.isProduction && LAN_DEV_ORIGIN.test(origin));

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

  // `upgrade-insecure-requests` only in production: in development the
  // dashboard is opened over plain http, also from other devices on the network.
  // Images may come from this server, and the dashboard previews uploads.
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          upgradeInsecureRequests: config.isProduction ? [] : null,
          imgSrc: ["'self'", 'data:', 'blob:', 'https:'],
          frameSrc: ["'self'"],
        },
      },
      crossOriginResourcePolicy: { policy: 'same-site' },
    }),
  );

  // Public, read-only data and uploaded images: any site may read them.
  app.use('/api/public', cors({ origin: true, methods: ['GET'] }));
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      maxAge: '7d',
      immutable: true,
      fallthrough: false,
      dotfiles: 'deny',
      setHeaders: (res) => uploadHeaders(res),
    }),
  );

  app.use(
    cors({
      origin: (origin, cb) => cb(null, allowedOrigin(origin)),
      methods: ['GET', 'POST'],
    }),
  );
  app.use(express.json({ limit: '300kb' }));
  app.use(express.urlencoded({ extended: false, limit: '100kb' }));
  app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: 'draft-8', legacyHeaders: false, skip: (req) => req.path.startsWith('/admin') || req.path.startsWith('/public') }));
  // The dashboard makes many small requests; it has its own, higher limit.
  app.use('/api/admin', rateLimit({ windowMs: 15 * 60 * 1000, limit: 3000, standardHeaders: 'draft-8', legacyHeaders: false }));
  app.use('/api/public', rateLimit({ windowMs: 15 * 60 * 1000, limit: 1500, standardHeaders: 'draft-8', legacyHeaders: false }));

  app.get('/api/health', (_req, res) => {
    const db = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.status(db === 'connected' ? 200 : 503).json({ ok: db === 'connected', db, email: emailEnabled });
  });

  app.use('/api/public', publicApi);
  app.use('/api/bookings', bookings);
  app.use('/api/forms', forms);
  app.use('/api/admin', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  }, admin);

  // Staff dashboard (static files; talks to /api/admin on this same address).
  app.get('/', (_req, res) => res.redirect('/admin/'));
  app.use('/admin', express.static(ADMIN_DIR, { index: 'index.html', maxAge: 0 }));

  app.use((_req, res) => res.status(404).json({ error: 'Not found', message: 'Not found' }));

  // Errors: the booking engine and dashboard read `response.data.message`.
  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    let status = err.status || err.statusCode || 500;
    let message = err.message;
    if (err.type === 'entity.parse.failed') message = 'The request could not be read.';
    else if (err.type === 'entity.too.large') message = 'The request is too large.';
    else if (err.name === 'ValidationError') {
      status = 400;
      const first = Object.values(err.errors || {})[0];
      message = first?.message ? `Invalid ${first.path}: ${first.message}` : 'Some details are missing or invalid.';
    } else if (err.name === 'CastError') {
      status = 400;
      message = `Invalid ${err.path}.`;
    } else if (err.code === 11000) {
      status = 409;
      const field = Object.keys(err.keyValue || err.keyPattern || {})[0] || 'value';
      message = `That ${field} is already used. Please choose another.`;
    } else if (status === 404 && err.code === 'ENOENT') {
      message = 'File not found';
    }
    if (status >= 500 && !err.expose) {
      console.error(err);
      message = 'Something went wrong on our side. Please try again.';
    }
    res.status(status).json({ error: message, message });
  });

  return app;
}
