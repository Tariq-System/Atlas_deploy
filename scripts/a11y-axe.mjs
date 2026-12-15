#!/usr/bin/env node
/**
 * Accessibility test of the running application with axe-core (WCAG 2.1 A and AA) in a real browser,
 * for every main page, in English (left to right) and in Arabic (right to left).
 *   npm start   (in another terminal), then:   node scripts/a11y-axe.mjs [http://localhost:3000]
 * Uses the Microsoft Edge or Google Chrome that is installed on this computer (no browser download).
 */
import { createRequire } from 'node:module';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright-core');
const axeSource = fs.readFileSync(require.resolve('axe-core/axe.min.js'), 'utf8');
const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');

const candidates = [
  process.env.BROWSER_PATH,
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
].filter(Boolean);
const executablePath = candidates.find((p) => fs.existsSync(p));
if (!executablePath) {
  console.error('No Edge or Chrome found. Set BROWSER_PATH to a Chromium based browser.');
  process.exit(2);
}

const browser = await chromium.launch({ executablePath, headless: true });
let failures = 0;
let pages = 0;

for (const locale of ['en', 'ar']) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, locale: locale === 'ar' ? 'ar-SA' : 'en-GB' });
  await context.addCookies([{ name: 'bunyan_locale', value: locale, url: base }]);
  const page = await context.newPage();

  const audit = async (label) => {
    await page.waitForLoadState('networkidle').catch(() => undefined);
    await page.waitForTimeout(1200);
    await page.evaluate(axeSource);
    const result = await page.evaluate(() => axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } }));
    const dir = await page.evaluate(() => `${document.documentElement.lang}/${document.documentElement.dir}`);
    pages++;
    const ok = result.violations.length === 0 && dir === (locale === 'ar' ? 'ar/rtl' : 'en/ltr');
    if (!ok) failures++;
    console.log(`${ok ? 'PASS' : 'FAIL'}  [${locale}] ${label}  (${dir}, ${result.passes.length} rules passed)`);
    for (const v of result.violations) console.log(`        ${v.impact}: ${v.id} — ${v.nodes.length} element(s), e.g. ${v.nodes[0].html.slice(0, 120)}`);
  };

  // sign-in page, then sign in as the administrator of the demo organization
  await page.goto(`${base}/login`);
  await audit('/login');
  const sheet = require('exceljs');
  const wb = new sheet.Workbook();
  await wb.xlsx.readFile(path.join(root, 'private', 'users.xlsx'));
  const row = wb.worksheets[0].getRow(2);
  await page.fill('#username', String(row.getCell(1).value));
  await page.fill('#password', String(row.getCell(4).value));
  // sign-in attempts are rate limited per address: when the limit is reached, wait for the window and try again
  for (let attempt = 0; attempt < 3; attempt++) {
    const [res] = await Promise.all([page.waitForResponse((r) => r.url().includes('/api/auth/login')), page.click('button[type=submit]')]);
    if (res.status() !== 429) break;
    await page.waitForTimeout((Number(res.headers()['retry-after'] ?? 60) + 1) * 1000);
  }
  await page.waitForURL(`${base}/`, { timeout: 20000 });

  const api = async (p) => page.evaluate(async (u) => (await fetch(`/api/proxy${u}`)).json(), p);
  await page.waitForTimeout(500);
  // sample data differs between databases: use whatever exists, and skip a detail page when there is none
  const first = async (p, pick) => {
    try {
      return pick(await api(p));
    } catch {
      return undefined;
    }
  };
  const obj = await first('/repository/objects?limit=1', (r) => r.rows[0].id);
  const cs = await first('/governance/change-sets?limit=1', (r) => r.rows[0].id);
  const qn = await first('/questionnaires', (r) => r[0].id);
  const dg = await first('/diagrams', (r) => r[0].id);
  const dec = await first('/decisions?limit=1', (r) => r.rows[0].id);

  const routes = [
    '/', '/repository', obj && `/repository/${obj}`, '/diagrams', dg && `/diagrams/${dg}`, '/decisions', dec && `/decisions/${dec}`,
    '/metamodel?tab=types', '/metamodel?tab=relationships', '/metamodel?tab=viewpoints', '/metamodel?tab=definition', '/metamodel?tab=templates',
    '/governance/change-sets', cs && `/governance/change-sets/${cs}`, '/governance/policy', '/governance/workflows', '/approvals', '/tasks',
    '/questionnaires', qn && `/questionnaires/${qn}`, '/notifications', '/security',
    '/services', '/guide', '/departments', '/requests', '/repository/quality', '/admin/audit', '/admin/users', '/admin/identity', '/admin/backups', '/admin/isolation',
  ];
  for (const r of routes.filter(Boolean)) {
    await page.goto(`${base}${r}`);
    await audit(r.replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, ':id'));
  }
  await context.close();
}

await browser.close();
console.log(`\n${pages - failures}/${pages} pages without accessibility violations`);
process.exit(failures ? 1 : 0);
