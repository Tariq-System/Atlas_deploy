#!/usr/bin/env node
/**
 * End-to-end smoke test against the RUNNING application (web + API + database).
 *   1. start the app (npm start), then run:  node scripts/e2e-smoke.mjs [http://localhost:3000]
 *   2. every user of private/users.xlsx signs in through the web interface with the exact password of the file
 *   3. the session cookie is HTTP-only, pages and the proxied API answer, and the users file is not reachable from the browser
 */
import { createRequire } from 'node:module';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'apps', 'api', 'package.json'));
const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');
const ExcelJS = require('exceljs');

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(path.join(root, 'private', 'users.xlsx'));
const ws = wb.worksheets[0];
const head = new Map();
ws.getRow(1).eachCell((c, i) => head.set(String(c.value).trim().toLowerCase(), i));
const users = [];
ws.eachRow((row, n) => {
  if (n === 1) return;
  const get = (k) => String(row.getCell(head.get(k)).value ?? '');
  if (get('username').trim()) users.push({ username: get('username').trim(), password: get('password'), role: get('role') });
});

let failed = 0;
const results = [];
const ok = (name, cond, detail = '') => {
  results.push({ name, ok: !!cond, detail });
  if (!cond) failed++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`);
};

// pages that need no session
const login = await fetch(`${base}/login`);
const html = await login.text();
ok('login page is served', login.status === 200 && html.includes('id="username"'));
ok('security headers are set', /frame-ancestors 'none'/.test(login.headers.get('content-security-policy') ?? '') && login.headers.get('x-frame-options') === 'DENY');
const protectedPage = await fetch(`${base}/repository`, { redirect: 'manual' });
ok('pages redirect to sign-in without a session', protectedPage.status >= 300 && protectedPage.status < 400 && (protectedPage.headers.get('location') ?? '').includes('/login'));
const anonApi = await fetch(`${base}/api/proxy/repository/objects`);
ok('the API refuses requests without a session', anonApi.status === 401);

for (const path_ of ['/private/users.xlsx', '/users.xlsx', '/Bunyan%20DEMO%20users%20.xlsx', '/_next/../private/users.xlsx', '/data/pgdata/PG_VERSION']) {
  const r = await fetch(`${base}${path_}`, { redirect: 'manual' });
  const body = r.status === 200 ? await r.text() : '';
  ok(`not reachable from the browser: ${path_}`, r.status !== 200 || (!body.startsWith('PK') && !body.includes('Tariq-Demo')));
}

// every user signs in
for (const u of users) {
  const res = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: u.username, password: u.password }) });
  const data = await res.json().catch(() => ({}));
  const cookie = res.headers.get('set-cookie') ?? '';
  ok(`sign-in: ${u.username} (${u.role})`, res.status === 200 && data.user?.username === u.username && /bunyan_session=/.test(cookie) && /HttpOnly/i.test(cookie) && !JSON.stringify(data).includes('atl_s.'), `${data.user?.role ?? data.code}`);
  if (res.status !== 200) continue;
  const session = cookie.split(';')[0];
  const me = await fetch(`${base}/api/proxy/auth/me`, { headers: { cookie: session } });
  const meData = await me.json();
  ok(`  session works and role matches: ${u.username}`, me.status === 200 && meData.role === data.user.role);
  const page = await fetch(`${base}/repository`, { headers: { cookie: session }, redirect: 'manual' });
  ok(`  protected page opens: ${u.username}`, page.status === 200);
  const stats = await fetch(`${base}/api/proxy/repository/stats`, { headers: { cookie: session } });
  ok(`  repository readable: ${u.username}`, stats.status === 200 && (await stats.json()).objects > 0);
  const admin = await fetch(`${base}/api/proxy/admin/users`, { headers: { cookie: session } });
  ok(`  user administration only for the administrator: ${u.username}`, (u.role.startsWith('Administrator') ? admin.status === 200 : admin.status === 403));
  const audit = await fetch(`${base}/api/proxy/admin/audit?limit=1`, { headers: { cookie: session } });
  ok(`  audit log only for administrator and auditor: ${u.username}`, u.role.startsWith('Administrator') || u.role.startsWith('Auditor') ? audit.status === 200 : audit.status === 403);
  await fetch(`${base}/api/auth/logout`, { method: 'POST', headers: { cookie: session } });
  const after = await fetch(`${base}/api/proxy/auth/me`, { headers: { cookie: session } });
  ok(`  sign-out ends the session: ${u.username}`, after.status === 401);
}

const wrong = await fetch(`${base}/api/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ username: users[0].username, password: 'wrong-password' }) });
ok('a wrong password is refused', wrong.status === 401);

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
