// `npm run dev` from the project folder: starts the API (with the admin
// dashboard), the website and the booking engine together. Ctrl+C stops all three.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const apps = [
  { name: 'api', dir: 'backend', color: 36, url: 'http://localhost:5000/admin  (admin dashboard)' },
  { name: 'website', dir: 'frontend', color: 35, url: 'http://localhost:3000' },
  { name: 'booking', dir: 'frontend/booking-engine', color: 33, url: 'http://localhost:3100' },
];

const missing = apps.filter((a) => !existsSync(path.join(root, a.dir, 'node_modules')));
if (missing.length) {
  console.error(`Not installed yet: ${missing.map((a) => a.dir).join(', ')}. Run: npm run install:all`);
  process.exit(1);
}

const children = apps.map((app) => {
  const tag = `\x1b[${app.color}m[${app.name}]\x1b[0m `;
  const child = spawn('npm run dev', { cwd: path.join(root, app.dir), shell: true, env: { ...process.env, FORCE_COLOR: '1' } });
  const pipe = (stream, out) => {
    let rest = '';
    stream.on('data', (chunk) => {
      const lines = (rest + chunk).split(/\r?\n/);
      rest = lines.pop();
      for (const line of lines) out.write(tag + line + '\n');
    });
  };
  pipe(child.stdout, process.stdout);
  pipe(child.stderr, process.stderr);
  child.on('exit', (code) => console.log(`${tag}stopped${code ? ` (exit code ${code})` : ''}`));
  return child;
});

console.log('Starting:\n' + apps.map((a) => `  ${a.name.padEnd(8)} ${a.url}`).join('\n') + '\nPress Ctrl+C to stop.\n');

const stopAll = () => {
  for (const c of children) {
    if (c.exitCode !== null) continue;
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    else c.kill('SIGTERM');
  }
  setTimeout(() => process.exit(0), 500);
};
process.on('SIGINT', stopAll);
process.on('SIGTERM', stopAll);
