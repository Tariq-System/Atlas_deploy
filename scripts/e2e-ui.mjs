#!/usr/bin/env node
/**
 * Browser test of the main user journeys, driven through the real interface (Microsoft Edge or Chrome).
 *   npm start (another terminal), then:  node scripts/e2e-ui.mjs [http://localhost:3000]
 * It changes demo data (creates change sets and so on). Use a fresh data folder when you want a clean demo afterwards.
 *
 * Journeys: governed edit -> approval path with segregation of duties -> apply; metamodel counts; diagram connection that
 * the metamodel validates; audit chain verification and checkpoint; language switch (saved); two-step verification set-up and sign-in.
 */
import { createRequire } from 'node:module';
import * as crypto from 'node:crypto';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(path.join(root, 'package.json'));
const { chromium } = require('playwright-core');
const ExcelJS = require('exceljs');
const base = (process.argv[2] ?? 'http://localhost:3000').replace(/\/$/, '');

const exe = [process.env.BROWSER_PATH, 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].filter(Boolean).find((p) => fs.existsSync(p));
if (!exe) {
  console.error('No Edge or Chrome found. Set BROWSER_PATH.');
  process.exit(2);
}

const wb = new ExcelJS.Workbook();
await wb.xlsx.readFile(path.join(root, 'private', 'users.xlsx'));
const users = {};
wb.worksheets[0].eachRow((r, n) => {
  if (n > 1) users[String(r.getCell(1).value)] = String(r.getCell(4).value);
});

const base32 = (buf) => {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, val = 0, out = '';
  for (const b of buf) { val = (val << 8) | b; bits += 8; while (bits >= 5) { out += A[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  return out;
};
const unbase32 = (s) => {
  const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = 0, val = 0; const out = [];
  for (const c of s.replace(/=+$/, '')) { val = (val << 5) | A.indexOf(c); bits += 5; if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
};
const totp = (secret, at = Date.now()) => {
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(Math.floor(at / 30000)));
  const h = crypto.createHmac('sha1', unbase32(secret)).update(buf).digest();
  const o = h[h.length - 1] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1_000_000).padStart(6, '0');
};
void base32;

const browser = await chromium.launch({ executablePath: exe, headless: true });
let failed = 0;
let current = null; // the page of the running step, to show what was on screen when a step fails
const step = async (name, fn) => {
  try {
    await fn();
    console.log(`PASS  ${name}`);
  } catch (e) {
    failed++;
    console.log(`FAIL  ${name}\n        ${String(e.message ?? e).split('\n')[0]}`);
    if (current) console.log('        on screen: ' + (await current.locator('body').innerText().catch(() => '')).replace(/\s+/g, ' ').slice(0, 400));
  }
};
const expect = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

async function session(username, locale = 'en') {
  const context = await browser.newContext({ viewport: { width: 1360, height: 900 }, locale: locale === 'ar' ? 'ar-SA' : 'en-GB' });
  await context.addCookies([{ name: 'bunyan_locale', value: locale, url: base }]);
  const page = await context.newPage();
  await page.goto(`${base}/login`);
  await page.fill('#username', username);
  await page.fill('#password', users[username]);
  // sign-in attempts are rate limited per address: when the limit is reached, wait for the window and try again
  for (let attempt = 0; attempt < 3; attempt++) {
    const [res] = await Promise.all([page.waitForResponse((r) => r.url().includes('/api/auth/login')), page.click('button[type=submit]')]);
    if (res.status() !== 429) break;
    await page.waitForTimeout((Number(res.headers()['retry-after'] ?? 60) + 1) * 1000);
  }
  await page.waitForURL(`${base}/`, { timeout: 20000 });
  return { context, page };
}
const text = (page) => page.locator('main').innerText();
const use = (page) => {
  current = page;
  return page;
};

// ---- 1. governed edit by a contributor goes through the approval path ---------------------------------------
let changeSetUrl = '';
const huda = await session('dawood');
use(huda.page);
await step('contributor edits a governed object: the change is routed to approval, not written', async () => {
  await huda.page.goto(`${base}/repository?q=`);
  await huda.page.fill('input[type=search]', 'Beneficiary portal');
  await huda.page.getByRole('link', { name: 'Beneficiary portal' }).first().click();
  await huda.page.getByRole('button', { name: 'Edit' }).click();
  const dialog = huda.page.getByRole('dialog');
  await dialog.locator('.banner[data-tone=info]').waitFor({ timeout: 10000 });
  expect(/governed/i.test(await dialog.innerText()), 'the governed notice is shown');
  await dialog.getByLabel('Owner').fill('Portal operations team');
  await dialog.getByRole('button', { name: 'Save' }).click();
  await huda.page.waitForURL(/\/governance\/change-sets\//, { timeout: 15000 });
  changeSetUrl = huda.page.url();
  await huda.page.waitForFunction(() => /In review/.test(document.querySelector('main')?.innerText ?? '') && /Portal operations team/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 15000 });
});
await step('the author cannot approve (segregation of duties is explained)', async () => {
  const approve = huda.page.getByRole('button', { name: 'Approve' });
  expect(await approve.isDisabled(), 'approve is disabled for the author');
  expect(/Segregation of duties|Your role is not allowed/.test(await text(huda.page)), 'the reason is shown');
  await huda.page.goto(`${base}/repository?x=1`);
  await huda.page.fill('input[type=search]', 'Beneficiary portal');
  await huda.page.getByRole('link', { name: 'Beneficiary portal' }).first().click();
  await huda.page.waitForSelector('h1');
  expect(!/Portal operations team/.test(await text(huda.page)), 'the repository is unchanged before approval');
});
await huda.context.close();

const sara = await session('theeb');
use(sara.page);
await step('an architect sees it in "My approvals" and approves with a comment', async () => {
  await sara.page.goto(`${base}/approvals`);
  await sara.page.waitForSelector('article');
  expect(/Beneficiary portal|Update Beneficiary portal/.test(await text(sara.page)) || (await sara.page.locator('article').count()) > 0, 'the inbox lists change sets');
  await sara.page.goto(changeSetUrl);
  await sara.page.getByLabel('Comment').fill('Checked with the portal team.');
  await sara.page.getByRole('button', { name: 'Approve' }).click();
  await sara.page.waitForFunction(() => /Approved/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 15000 });
});
await sara.context.close();

const theeb = await session('tariq');
use(theeb.page);
await step('the administrator applies it; the repository changes and the history shows the change set', async () => {
  await theeb.page.goto(changeSetUrl);
  await theeb.page.getByRole('button', { name: 'Apply to the repository' }).click();
  await theeb.page.waitForFunction(() => /Applied/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 15000 });
  const t = await text(theeb.page);
  expect(/Submit for review/.test(t) && /Approve/.test(t) && /Apply to the repository/.test(t), 'all steps are in the history');
  await theeb.page.goto(`${base}/repository`);
  await theeb.page.fill('input[type=search]', 'Beneficiary portal');
  await theeb.page.getByRole('link', { name: 'Beneficiary portal' }).first().click();
  await theeb.page.waitForFunction(() => /Portal operations team/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 10000 });
});

// ---- 2. metamodel ------------------------------------------------------------------------------------------------
await step('metamodel shows 55 object types, 130 relationship types, 67 viewpoints, 45 components', async () => {
  await theeb.page.goto(`${base}/metamodel`);
  await theeb.page.waitForFunction(() => /55/.test(document.querySelector('main')?.innerText ?? ''));
  const t = await text(theeb.page);
  for (const n of ['55', '130', '67', '45']) expect(t.includes(n), `${n} is shown`);
  await theeb.page.waitForFunction(() => document.querySelectorAll('tbody tr').length >= 55, null, { timeout: 15000 });
  await theeb.page.getByRole('tab', { name: 'Viewpoint catalogue' }).click();
  await theeb.page.waitForFunction(() => document.querySelectorAll('tbody tr').length >= 67);
  await theeb.page.getByRole('tab', { name: 'Relationship types' }).click();
  await theeb.page.waitForFunction(() => document.querySelectorAll('tbody tr').length >= 130);
});

// ---- 3. diagram: a connection is validated by the metamodel ------------------------------------------------------
await step('diagram canvas: a connection offers only the relations the metamodel allows', async () => {
  await theeb.page.goto(`${base}/diagrams`);
  await theeb.page.getByRole('link', { name: 'Billing landscape' }).click();
  await theeb.page.waitForSelector('.react-flow__node');
  const result = await theeb.page.evaluate(async () => {
    const nodes = [...document.querySelectorAll('.react-flow__node')];
    const find = (t) => nodes.find((n) => n.textContent.includes(t));
    const a = find('Fraud engine') ?? find('Orders gateway');
    const b = find('Beneficiary portal');
    const ha = a.querySelector('.react-flow__handle[data-handlepos=bottom]');
    const hb = b.querySelector('.react-flow__handle[data-handlepos=top]');
    const ra = ha.getBoundingClientRect(), rb = hb.getBoundingClientRect();
    const fire = (t, el, r) => el.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2, button: 0, view: window }));
    fire('mousedown', ha, ra);
    for (let i = 1; i <= 5; i++) {
      document.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: ra.x + ((rb.x - ra.x) * i) / 5, clientY: ra.y + ((rb.y - ra.y) * i) / 5, view: window }));
      await new Promise((r) => setTimeout(r, 40));
    }
    fire('mousemove', hb, rb);
    await new Promise((r) => setTimeout(r, 80));
    fire('mouseup', hb, rb);
    await new Promise((r) => setTimeout(r, 600));
    const d = document.querySelector('[role=dialog]');
    return d ? { text: d.innerText, options: [...d.querySelectorAll('select option')].map((o) => o.textContent) } : null;
  });
  expect(result && result.options.length > 1, 'the connection dialog opened');
  expect(result.options.includes('Flow') && !result.options.includes('Serving'), `only allowed relations are offered (${result.options.join(', ')})`);
  await theeb.page.getByRole('button', { name: 'Cancel' }).click();
});

// ---- 4. audit log ------------------------------------------------------------------------------------------------
await step('audit log: chain is intact, a signed checkpoint can be taken, filters work, the CSV link is present', async () => {
  await theeb.page.goto(`${base}/admin/audit`);
  await theeb.page.waitForFunction(() => /Chain intact/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 20000 });
  await theeb.page.getByRole('button', { name: 'Take a checkpoint' }).click();
  await theeb.page.waitForFunction(() => /Last checkpoint/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 15000 });
  await theeb.page.getByLabel('Action').selectOption('change_set.apply');
  await theeb.page.getByRole('button', { name: 'Apply filters' }).click();
  await theeb.page.waitForFunction(() => document.querySelectorAll('.audit-table tbody tr').length >= 1);
  expect((await theeb.page.locator('a:has-text("CSV")').getAttribute('href')).includes('/admin/audit/export'), 'CSV link');
});

// ---- 5. isolation page ---------------------------------------------------------------------------------------------
await step('data isolation page: row-level security enforced and the live check passes', async () => {
  await theeb.page.goto(`${base}/admin/isolation`);
  await theeb.page.waitForFunction(() => /Enforced/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 15000 });
  await theeb.page.getByRole('button', { name: 'Run isolation check' }).click();
  await theeb.page.waitForFunction(() => /All checks passed/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 15000 });
});

// ---- 6. language switch is saved --------------------------------------------------------------------------------
await step('language switch to Arabic is applied (right to left) and remembered after reload', async () => {
  await theeb.page.goto(`${base}/`);
  await theeb.page.getByRole('link', { name: /Switch language to/ }).click();
  await theeb.page.waitForFunction(() => document.documentElement.dir === 'rtl');
  await theeb.page.reload();
  await theeb.page.waitForFunction(() => document.documentElement.lang === 'ar' && /مركز القيادة/.test(document.body.innerText));
  const me = await theeb.page.evaluate(async () => (await fetch('/api/proxy/auth/me')).json());
  expect(me.locale === 'ar', 'the choice is saved on the account');
  await theeb.page.getByRole('link', { name: /غيّر اللغة إلى/ }).click();
  await theeb.page.waitForFunction(() => document.documentElement.lang === 'en');
});
// ---- 7. two-step verification --------------------------------------------------------------------------------------
await step('two-step verification: set up with a one-time code, then sign in with it', async () => {
  // start from a clean state: an administrator resets the factor if an earlier run left it on
  await theeb.page.evaluate(async () => {
    const users = await (await fetch('/api/proxy/admin/users')).json();
    const u = users.find((x) => x.username === 'dawood');
    if (u?.mfaEnabled) await fetch(`/api/proxy/admin/users/${u.id}/reset-mfa`, { method: 'POST', headers: { 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() }, body: '{}' });
  });
  const yousef = await session('dawood');
  use(yousef.page);
  await yousef.page.goto(`${base}/security`);
  await yousef.page.getByRole('button', { name: 'Set up two-step verification' }).click();
  await yousef.page.waitForSelector('img[alt*="QR"]');
  const secret = (await yousef.page.locator('.code-box').first().innerText()).trim();
  await yousef.page.getByLabel('6-digit code').fill(totp(secret));
  await yousef.page.getByRole('button', { name: 'Turn on' }).click();
  await yousef.page.waitForFunction(() => /Recovery codes/.test(document.querySelector('main')?.innerText ?? ''), null, { timeout: 15000 });
  await yousef.context.close();

  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(`${base}/login`);
  await page.fill('#username', 'dawood');
  await page.fill('#password', users['dawood']);
  for (let attempt = 0; attempt < 3; attempt++) {
    const [res] = await Promise.all([page.waitForResponse((r) => r.url().includes('/api/auth/login')), page.click('button[type=submit]')]);
    if (res.status() !== 429) break;
    await page.waitForTimeout((Number(res.headers()['retry-after'] ?? 60) + 1) * 1000);
  }
  await page.waitForSelector('#code');
  await page.fill('#code', totp(secret, Date.now() + 30000)); // next time step, as the previous code may be spent
  await Promise.all([page.waitForURL(`${base}/`, { timeout: 15000 }), page.click('button[type=submit]')]);
  // clean up: turn it off again through the interface
  await page.goto(`${base}/security`);
  await page.getByRole('button', { name: 'Turn off two-step verification' }).click();
  const d = page.getByRole('dialog');
  await d.getByLabel('Password').fill(users['dawood']);
  await d.getByLabel('6-digit code').fill(totp(secret, Date.now() + 30000));
  await d.getByRole('button', { name: 'Turn off two-step verification' }).click();
  await page.waitForFunction(() => /Two-step verification is off/.test(document.body.innerText), null, { timeout: 15000 });
  await context.close();
});

await theeb.context.close();
await browser.close();
console.log(failed ? `\n${failed} journey step(s) failed` : '\nAll journeys passed');
process.exit(failed ? 1 : 0);
