// Image and document uploads, stored under backend/uploads/<year-month>/ and
// served at /uploads/... . Each file is checked by its first bytes, not only
// its name or browser-sent type, so a renamed script cannot get through.
// SVG is not accepted (it can carry scripts).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import multer from 'multer';
import { HttpError } from './validate.js';

export const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'uploads');

const TYPES = {
  'image/jpeg': { ext: '.jpg', kind: 'image', magic: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  'image/png': { ext: '.png', kind: 'image', magic: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  'image/webp': { ext: '.webp', kind: 'image', magic: (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP' },
  'image/gif': { ext: '.gif', kind: 'image', magic: (b) => b.subarray(0, 4).toString() === 'GIF8' },
  'application/pdf': { ext: '.pdf', kind: 'file', magic: (b) => b.subarray(0, 4).toString() === '%PDF' },
};

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    const dir = path.join(UPLOAD_DIR, new Date().toISOString().slice(0, 7));
    fs.mkdir(dir, { recursive: true }, (err) => cb(err, dir));
  },
  filename(_req, file, cb) {
    cb(null, `${crypto.randomBytes(12).toString('hex')}${TYPES[file.mimetype].ext}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024, files: 20 },
  fileFilter(_req, file, cb) {
    if (TYPES[file.mimetype]) return cb(null, true);
    cb(new HttpError(400, `"${file.originalname}" is not a supported file. Use JPG, PNG, WebP, GIF or PDF.`));
  },
}).array('files', 20);

/** POST handler: saves the files and answers [{ url, name, kind, size }]. */
export function handleUpload(req, res, next) {
  upload(req, res, async (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') return next(new HttpError(400, 'Each file can be at most 10 MB.'));
      if (err.code === 'LIMIT_FILE_COUNT') return next(new HttpError(400, 'Upload at most 20 files at a time.'));
      return next(err instanceof HttpError ? err : new HttpError(400, err.message));
    }
    const files = req.files || [];
    if (!files.length) return next(new HttpError(400, 'Choose at least one file.'));
    try {
      const saved = [];
      for (const f of files) {
        const head = Buffer.alloc(12);
        const fd = await fs.promises.open(f.path, 'r');
        await fd.read(head, 0, 12, 0);
        await fd.close();
        if (!TYPES[f.mimetype].magic(head)) {
          await Promise.all(files.map((x) => fs.promises.unlink(x.path).catch(() => {})));
          return next(new HttpError(400, `"${f.originalname}" is not really a ${TYPES[f.mimetype].ext.slice(1).toUpperCase()} file.`));
        }
        saved.push({
          url: `/uploads/${path.relative(UPLOAD_DIR, f.path).split(path.sep).join('/')}`,
          name: f.originalname.slice(0, 150),
          kind: TYPES[f.mimetype].kind,
          size: f.size,
        });
      }
      req.uploaded = saved;
      res.status(201).json({ files: saved });
    } catch (e) {
      next(e);
    }
  });
}

/** Headers for serving uploads: never sniffed, may be shown on the website. */
export function uploadHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader('Content-Security-Policy', "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox");
}
