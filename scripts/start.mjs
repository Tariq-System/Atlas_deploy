#!/usr/bin/env node
/**
 * Starts Bunyan on this machine: the API (NestJS) and the web interface (Next.js).
 *   node scripts/start.mjs         production mode (builds first when needed)
 *   node scripts/start.mjs --dev   development mode for the web interface (hot reload)
 * Environment: API_PORT (4000), WEB_PORT (3000), DATABASE_URL (optional), BUNYAN_DATA_DIR (./data).
 */
import { spawn, spawnSync } from 'node:child_process';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// Optional local settings (for example the language model key) from private/ai.env. The folder is not published.
const localEnv = path.join(root, 'private', 'ai.env');
if (fs.existsSync(localEnv)) {
  for (const line of fs.readFileSync(localEnv, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z][A-Z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
const dev = process.argv.includes('--dev');
const apiPort = process.env.API_PORT ?? '4000';
const webPort = process.env.PORT ?? process.env.WEB_PORT ?? '3000';
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';

function run(cmd, args, opts = {}) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: 'inherit', shell: process.platform === 'win32' && cmd.endsWith('.cmd'), ...opts });
  if (r.status !== 0) {
    console.error(`\nCommand failed: ${cmd} ${args.join(' ')}`);
    process.exit(r.status ?? 1);
  }
}

if (!fs.existsSync(path.join(root, 'node_modules'))) {
  console.log('Installing dependencies (first run)...');
  run(npm, ['install', '--no-audit', '--no-fund']);
}
const libBuilt = fs.existsSync(path.join(root, 'libs', 'metamodel', 'dist', 'index.js'));
const apiBuilt = fs.existsSync(path.join(root, 'apps', 'api', 'dist', 'main.js'));
const webBuilt = fs.existsSync(path.join(root, 'apps', 'web', '.next', 'BUILD_ID'));
if (!libBuilt) run(npm, ['run', 'build', '-w', '@bunyan/metamodel']);
if (!apiBuilt) run(npm, ['run', 'build', '-w', '@bunyan/api']);
if (!dev && !webBuilt) run(npm, ['run', 'build', '-w', '@bunyan/web']);

const env = { ...process.env, API_PORT: apiPort, BUNYAN_API_URL: `http://127.0.0.1:${apiPort}`, NODE_ENV: dev ? 'development' : 'production' };
const children = [];
function start(name, args, cwd) {
  const child = spawn(process.execPath, args, { cwd, env, stdio: ['ignore', 'pipe', 'pipe'] });
  const tag = (d) => String(d).split(/\r?\n/).filter(Boolean).forEach((l) => console.log(`[${name}] ${l}`));
  child.stdout.on('data', tag);
  child.stderr.on('data', tag);
  child.on('exit', (code) => {
    console.log(`[${name}] stopped (${code})`);
    shutdown(code ?? 0);
  });
  children.push(child);
  return child;
}
let closing = false;
function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  for (const c of children) c.kill();
  setTimeout(() => process.exit(code), 500);
}
process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

start('api', [path.join(root, 'apps', 'api', 'dist', 'main.js')], root);

async function waitFor(url, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      const r = await fetch(url);
      if (r.ok) return true;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 500));
  }
  return false;
}

if (!(await waitFor(`http://127.0.0.1:${apiPort}/health`, 180_000))) {
  console.error('The API did not start in time.');
  shutdown(1);
} else {
  const nextBin = path.join(root, 'node_modules', 'next', 'dist', 'bin', 'next');
  start('web', [nextBin, dev ? 'dev' : 'start', '-p', webPort], path.join(root, 'apps', 'web'));
  if (await waitFor(`http://127.0.0.1:${webPort}/login`, 180_000)) {
    console.log(`\n  Bunyan is running:  http://localhost:${webPort}\n  Sign in with a user from private/users.xlsx (stop with Ctrl+C)\n`);
  }
}
