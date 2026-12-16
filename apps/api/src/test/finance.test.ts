import * as http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { LicensesService } from '../licenses/licenses.service';
import { Client, Harness, startHarness } from './harness';

/** Fake language model: rejects texts that contain REJECTME and remembers the last prompt. */
let ai: http.Server;
let lastUser = '';
let h: Harness;
let admin: Client;
let advisor: Client;
let manager: Client; // huda: manager of the seeded departments
let other: Client; // yousef: no department
let viewer: Client;
let apps: any;
const Y = new Date().getFullYear();
const PROFILE = { scope: 'Software and application tasks', directions: 'Digital services', characteristics: 'Software projects only' };
const iso = (days: number) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
let seq = 0;
/** Each default request is different, because a repeat of a live request is refused as a duplicate. */
const submit = (c: Client, dept: string, over: Record<string, unknown> = {}) => {
  const n = ++seq;
  return c.post(`/departments/${dept}/requests`, { title: `Citizen app ${n}`, description: `Build a mobile application for citizens, part ${n}.`, amount: 1000, ...over });
};
const newDept = async (budget: number, name = 'Unit') => (await admin.post('/departments', { nameAr: 'إدارة', nameEn: `${name} ${Math.random().toString(36).slice(2, 7)}`, managerId: manager.user.id, advisorId: advisor.user.id, budget, ...PROFILE })).body.id as string;

beforeAll(async () => {
  ai = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw);
      lastUser = body.messages[1].content;
      const content = lastUser.includes('REJECTME') ? JSON.stringify({ verdict: 'reject', reason: 'No match.' }) : JSON.stringify({ verdict: 'approve', reason: 'Matches the department.' });
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ message: { role: 'assistant', content } }));
    });
  });
  await new Promise<void>((r) => ai.listen(0, '127.0.0.1', r));
  h = await startHarness({ aiEnabled: true, aiUrl: `http://127.0.0.1:${(ai.address() as any).port}`, aiModel: 'test-model', aiKey: 'k' });
  admin = await h.login('theeb.alqahtani');
  advisor = await h.login('sara.almutairi');
  manager = await h.login('huda.alghamdi');
  other = await h.login('yousef.alshehri');
  viewer = await h.login('lina.alqasim');
  apps = (await manager.get('/departments')).body.rows.find((d: any) => d.nameEn === 'Applications Department');
});
afterAll(async () => {
  await h?.close();
  await new Promise((r) => ai?.close(r));
});

describe('budget by fiscal year (1 January to 31 December)', () => {
  it('the annual budget repeats every year, and one year can have its own amount', async () => {
    const before = (await admin.get(`/departments/${apps.id}/budgets`)).body;
    expect(before.currentYear).toBe(Y);
    expect(before.rows.map((r: any) => r.year)).toEqual([Y - 1, Y, Y + 1, Y + 2, Y + 3, Y + 4, Y + 5]);
    expect(before.rows.every((r: any) => r.budget === 500000 && r.isOverride === false)).toBe(true);
    expect((await manager.put(`/departments/${apps.id}/budgets/${Y + 1}`, { amount: 800000 })).status).toBe(403);
    expect((await admin.put(`/departments/${apps.id}/budgets/${Y + 1}`, { amount: 800000 })).status).toBe(200);
    const after = (await admin.get(`/departments/${apps.id}/budgets`)).body.rows;
    expect(after.find((r: any) => r.year === Y + 1)).toMatchObject({ budget: 800000, isOverride: true });
    expect(after.find((r: any) => r.year === Y)).toMatchObject({ budget: 500000, isOverride: false });
    expect((await admin.put(`/departments/${apps.id}/budgets/1999`, { amount: 1 })).body.code).toBe('invalid_year');
    expect((await admin.put(`/departments/${apps.id}/budgets/${Y}`, { amount: -1 })).body.code).toBe('invalid_amount');
    expect((await admin.del(`/departments/${apps.id}/budgets/${Y + 1}`)).status).toBe(200);
    expect((await admin.get(`/departments/${apps.id}/budgets`)).body.rows.find((r: any) => r.year === Y + 1).budget).toBe(500000);
    expect((await admin.get('/admin/audit?action=department.year_budget_set')).body.total).toBeGreaterThan(0);
  });

  it('a project of 5 million over 3 years fits a department with 2 million a year', async () => {
    const d = await newDept(2_000_000);
    const r = await submit(manager, d, { title: 'Big platform', amount: 5_000_000, years: 3 });
    expect(r.body.status).toBe('approved');
    expect(r.body.schedule.map((s: any) => s.year)).toEqual([Y, Y + 1, Y + 2]);
    expect(lastUser).toContain('<payment_schedule>');
    expect(lastUser).toContain(`${Y + 2}: pays 1666666.66`);
    const detail = (await manager.get(`/requests/${r.body.id}`)).body;
    expect(detail.years).toBe(3);
    expect(detail.allocations.map((a: any) => a.amount)).toEqual([1666666.67, 1666666.67, 1666666.66]);
    expect(detail.allocations.reduce((s: number, a: any) => s + a.amount, 0)).toBeCloseTo(5_000_000, 2);
    expect((await manager.get(`/departments/${d}`)).body.remaining).toBeCloseTo(333333.33, 2);
  });

  it('the same project in one year is refused by the budget check, and the year that fails is named', async () => {
    const d = await newDept(2_000_000);
    const single = await submit(manager, d, { amount: 5_000_000 });
    expect(single.body).toMatchObject({ status: 'rejected', decidedBy: 'budget', reasonCode: 'over_budget' });
    await submit(manager, d, { amount: 3_000_000, years: 3 }); // 1 million a year
    const second = await submit(manager, d, { amount: 3_300_000, years: 3 }); // 1.1 million a year: 2.1 million in each year
    expect(second.body.reasonCode).toBe('over_budget');
    const detail = (await manager.get(`/requests/${second.body.id}`)).body;
    expect(detail.reasonParams).toMatchObject({ year: Y, amount: 1_100_000, remaining: 1_000_000 });
  });

  it('a lower budget set for a later year is respected, and years are validated', async () => {
    const d = await newDept(1_000_000);
    await admin.put(`/departments/${d}/budgets/${Y + 1}`, { amount: 100_000 });
    const r = await submit(manager, d, { amount: 1_000_000, years: 2 }); // 500 thousand a year
    expect(r.body.status).toBe('rejected');
    expect((await manager.get(`/requests/${r.body.id}`)).body.reasonParams).toMatchObject({ year: Y + 1, remaining: 100_000 });
    expect((await submit(manager, d, { years: 0 })).body.code).toBe('invalid_years');
    expect((await submit(manager, d, { years: 11 })).body.code).toBe('invalid_years');
    expect((await submit(manager, d, { startYear: Y - 1 })).body.code).toBe('invalid_start_year');
    const later = await submit(manager, d, { amount: 50_000, startYear: Y + 1 });
    expect(later.body.status).toBe('approved');
    expect((await manager.get(`/requests/${later.body.id}`)).body.allocations[0].year).toBe(Y + 1);
  });
});

describe('execution and spending of approved projects', () => {
  let dept: string;
  let project: string;
  beforeAll(async () => {
    dept = await newDept(1_000_000, 'Spending');
    project = (await submit(manager, dept, { title: 'Spending project', amount: 600_000, years: 2 })).body.id; // 300 thousand a year
  });

  it('only the manager of the department and the administrator record payments, inside the years of the project', async () => {
    const pay = { spentOn: `${Y}-03-10`, amount: 100_000, note: 'First invoice' };
    expect((await other.post(`/requests/${project}/expenses`, pay)).status).toBe(404);
    expect((await advisor.post(`/requests/${project}/expenses`, pay)).status).toBe(403);
    expect((await viewer.post(`/requests/${project}/expenses`, pay)).status).toBe(403); // sees everything, may change nothing
    expect((await manager.post(`/requests/${project}/expenses`, { ...pay, spentOn: `${Y + 2}-01-01` })).body.code).toBe('date_outside_project');
    expect((await manager.post(`/requests/${project}/expenses`, { ...pay, amount: 0 })).body.code).toBe('invalid_amount');
    expect((await manager.post(`/requests/${project}/expenses`, { ...pay, spentOn: 'yesterday' })).body.code).toBe('invalid_date');
    expect((await manager.post(`/requests/${project}/expenses`, pay)).status).toBe(201);
    expect((await admin.post(`/requests/${project}/expenses`, { spentOn: `${Y}-05-02`, amount: 50_000 })).status).toBe(201);
    const d = (await manager.get(`/requests/${project}`)).body;
    expect(d.executionStatus).toBe('in_progress');
    expect(d.expenses.map((e: any) => e.amount)).toEqual([100_000, 50_000]);
    expect(d.allocations[0]).toMatchObject({ year: Y, amount: 300_000, spent: 150_000 });
    expect(d.canTrack).toBe(true);
    expect((await viewer.get(`/requests/${project}`)).body.canTrack).toBe(false);
  });

  it('shows the budget, the committed amount and the spending of the year, and the spending by month', async () => {
    const ov = (await admin.get(`/budget/overview?year=${Y}`)).body;
    const row = ov.rows.find((r: any) => r.id === dept);
    expect(row).toMatchObject({ budget: 1_000_000, committed: 300_000, spent: 150_000, remaining: 700_000, projects: 1, running: 1 });
    expect(ov.totals.spent).toBeGreaterThanOrEqual(150_000);
    const tl = (await admin.get(`/budget/timeline?year=${Y}&department=${dept}`)).body;
    expect(tl.months).toHaveLength(12);
    expect(tl.months[2]).toMatchObject({ month: 3, spent: 100_000, cumulative: 100_000 });
    expect(tl.months[4]).toMatchObject({ month: 5, spent: 50_000, cumulative: 150_000 });
    expect(tl.months[11].cumulative).toBe(150_000);
    expect(tl).toMatchObject({ budget: 1_000_000, committed: 300_000, spent: 150_000 });
    expect((await other.get(`/budget/overview?year=${Y}`)).body.rows).toHaveLength(0);
    expect((await other.get(`/budget/timeline?year=${Y}&department=${dept}`)).status).toBe(404);
    expect((await viewer.get(`/budget/overview?year=${Y}`)).body.rows.length).toBeGreaterThan(2);
    expect((await admin.get('/budget/overview?year=abc')).body.code).toBe('invalid_year');
  });

  it('spending above the allocation takes more of the budget instead of being hidden', async () => {
    await manager.post(`/requests/${project}/expenses`, { spentOn: `${Y}-06-01`, amount: 250_000 }); // 400 thousand against 300 thousand
    const row = (await admin.get(`/budget/overview?year=${Y}`)).body.rows.find((r: any) => r.id === dept);
    expect(row).toMatchObject({ committed: 400_000, spent: 400_000, remaining: 600_000 });
  });

  it('a completed project releases what it did not spend, and is closed to new payments', async () => {
    expect((await other.post(`/requests/${project}/execution`, { status: 'completed' })).status).toBe(404);
    expect((await manager.post(`/requests/${project}/execution`, { status: 'paused' })).body.code).toBe('invalid_status');
    expect((await manager.post(`/requests/${project}/execution`, { status: 'completed' })).body.status).toBe('completed');
    const next = (await admin.get(`/budget/overview?year=${Y + 1}`)).body.rows.find((r: any) => r.id === dept);
    expect(next).toMatchObject({ committed: 0, remaining: 1_000_000 }); // the second year was not spent: released
    expect((await manager.post(`/requests/${project}/expenses`, { spentOn: `${Y}-07-01`, amount: 10 })).body.code).toBe('project_closed');
    expect((await manager.post(`/requests/${project}/execution`, { status: 'in_progress' })).status).toBe(409);
    expect((await admin.get('/admin/audit?action=project.completed')).body.total).toBeGreaterThan(0);
  });

  it('a payment can be removed while the project runs, and only approved projects are tracked', async () => {
    const d = await newDept(500_000, 'Removal');
    const p = (await submit(manager, d, { amount: 10_000 })).body.id;
    const e = (await manager.post(`/requests/${p}/expenses`, { spentOn: `${Y}-02-01`, amount: 1000 })).body.id;
    expect((await manager.del(`/requests/${p}/expenses/${e}`)).status).toBe(200);
    expect((await manager.get(`/requests/${p}`)).body.expenses).toHaveLength(0);
    const rejected = (await submit(manager, d, { title: 'REJECTME', amount: 100 })).body.id;
    expect((await manager.post(`/requests/${rejected}/expenses`, { spentOn: `${Y}-02-01`, amount: 5 })).status).toBe(409);
  });
});

describe('licences, subscriptions and serial keys', () => {
  let general: string;
  let own: string;

  it('the administrator registers a licence with its serial key, which is stored encrypted and shown masked', async () => {
    const made = await admin.post('/licenses', { name: 'Database server licence', vendor: 'Vendor', kind: 'license', assetType: 'database', licenseKey: 'AAAA-BBBB-CCCC-WXYZ', seats: 8, cost: 12000, billingCycle: 'yearly', expiryDate: iso(200), nextPaymentDate: iso(150) });
    expect(made.status).toBe(201);
    general = made.body.id;
    const row = (await admin.get('/licenses')).body.rows.find((r: any) => r.id === general);
    expect(row).toMatchObject({ hasKey: true, keyHint: '••••WXYZ', seats: 8, cost: 12000, expiryStatus: 'ok', assetType: 'database' });
    expect(JSON.stringify(row)).not.toContain('AAAA-BBBB');
    const stored = (await h.db.owner((q) => q.query('select key_encrypted from licenses where id = $1', [general]))).rows[0].key_encrypted;
    expect(stored).not.toContain('AAAA-BBBB');
  });

  it('the key is revealed only to the people who manage the licence, and every viewing is audited', async () => {
    expect((await viewer.get(`/licenses/${general}/key`)).status).toBe(403);
    expect((await manager.get(`/licenses/${general}/key`)).status).toBe(403);
    expect((await admin.get(`/licenses/${general}/key`)).body.key).toBe('AAAA-BBBB-CCCC-WXYZ');
    expect((await admin.get('/admin/audit?action=license.key_viewed')).body.total).toBe(1);
  });

  it('the manager of a department handles the licences of that department only', async () => {
    const mine = await manager.post('/licenses', { name: 'Web app subscription', kind: 'subscription', assetType: 'application', departmentId: apps.id, cost: 500, billingCycle: 'monthly', expiryDate: iso(10), nextPaymentDate: iso(3), licenseKey: 'KEY-123456' });
    expect(mine.status).toBe(201);
    own = mine.body.id;
    expect((await manager.post('/licenses', { name: 'Organization wide', cost: 1 })).status).toBe(403);
    const otherDept = await newDept(1000, 'Other');
    await admin.put(`/departments/${otherDept}`, { managerId: viewer.user.id });
    expect((await manager.post('/licenses', { name: 'Foreign', departmentId: otherDept })).status).toBe(403);
    expect((await manager.get(`/licenses/${own}/key`)).body.key).toBe('KEY-123456');
    expect((await manager.put(`/licenses/${general}`, { name: 'x' })).status).toBe(403);
    expect((await other.get('/licenses')).body.rows).toHaveLength(0);
    expect((await manager.get('/licenses')).body.rows.map((r: any) => r.id)).toEqual([own]);
    expect((await viewer.post('/licenses', { name: 'Nope' })).status).toBe(403);
    expect((await admin.post('/licenses', { name: 'Bad', kind: 'magic' })).body.code).toBe('invalid_license_kind');
    expect((await admin.post('/licenses', { name: 'Bad', expiryDate: '2020-01-01', startDate: '2021-01-01' })).body.code).toBe('expiry_before_start');
    expect((await admin.post('/licenses', { name: '' })).body.code).toBe('name_required');
  });

  it('classifies licences by days to expiry and counts the ones that need attention', async () => {
    const expired = (await admin.post('/licenses', { name: 'Old certificate', kind: 'certificate', assetType: 'server', expiryDate: iso(-5) })).body.id;
    const list = (await admin.get('/licenses')).body;
    const status = (id: string) => list.rows.find((r: any) => r.id === id).expiryStatus;
    expect(status(expired)).toBe('expired');
    expect(status(own)).toBe('critical');
    expect(status(general)).toBe('ok');
    expect(list.summary).toMatchObject({ expired: 1, within30: 1 });
    const attention = (await admin.get('/licenses?filter=attention')).body.rows.map((r: any) => r.id);
    expect(attention).toEqual(expect.arrayContaining([expired, own]));
    expect(attention).not.toContain(general);
    expect(list.rows[0].id).toBe(expired); // the most urgent first
  });

  it('forecasts the payments of a year from the billing cycle and the expiry date', async () => {
    const monthly = (await admin.post('/licenses', { name: 'Monthly service', cost: 100, billingCycle: 'monthly', nextPaymentDate: `${Y}-01-15` })).body.id;
    const f = (await admin.get(`/licenses/forecast?year=${Y}`)).body;
    expect(f.months).toHaveLength(12);
    const fromMonthly = f.months.flatMap((m: any) => m.payments).filter((p: any) => p.id === monthly);
    expect(fromMonthly).toHaveLength(12);
    expect(f.total).toBeGreaterThanOrEqual(1200);
    const stopped = (await admin.post('/licenses', { name: 'Ends in March', cost: 10, billingCycle: 'monthly', nextPaymentDate: `${Y}-01-01`, expiryDate: `${Y}-03-15` })).body.id;
    expect((await admin.get(`/licenses/forecast?year=${Y}`)).body.months.flatMap((m: any) => m.payments).filter((p: any) => p.id === stopped)).toHaveLength(3);
    expect((await admin.get('/licenses/forecast?year=1800')).body.code).toBe('invalid_year');
  });

  it('warns once per step about expiring licences and due payments, and starts again after a renewal', async () => {
    const orgId = (await admin.get('/auth/me')).body.orgId;
    const svc = h.app.get(LicensesService);
    const id = (await admin.post('/licenses', { name: 'Alert test', departmentId: apps.id, expiryDate: iso(5), nextPaymentDate: iso(-4) })).body.id;
    const count = async (kind: string) => (await admin.get('/notifications?limit=100')).body.rows.filter((n: any) => n.kind === kind && n.params.name === 'Alert test').length;
    expect(await svc.runAlerts(orgId)).toBeGreaterThanOrEqual(2);
    expect(await count('license_expiring')).toBe(1);
    expect(await count('license_payment_overdue')).toBe(1);
    expect((await manager.get('/notifications?limit=100')).body.rows.some((n: any) => n.kind === 'license_expiring' && n.params.name === 'Alert test')).toBe(true);
    const again = await svc.runAlerts(orgId);
    expect(await count('license_expiring')).toBe(1); // not repeated
    expect(again).toBeLessThan(5);
    await admin.put(`/licenses/${id}`, { expiryDate: iso(2) }); // renewed, but expires soon again: the next step warns again
    await svc.runAlerts(orgId);
    expect(await count('license_expiring')).toBe(2);
    expect((await admin.del(`/licenses/${id}`)).status).toBe(200);
  });
});

describe('periods of years and reports', () => {
  const raw = async (c: Client, path: string) => {
    const res = await fetch(h.url + path, { headers: { authorization: `Bearer ${c.token}` } });
    const bytes = new Uint8Array(await res.clone().arrayBuffer());
    return { status: res.status, type: res.headers.get('content-type') ?? '', disposition: res.headers.get('content-disposition') ?? '', text: await res.text(), bom: bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf };
  };

  it('shows a period of years: two years before and after today by default, by year and by department', async () => {
    const d = await newDept(100_000, 'Period');
    await submit(manager, d, { title: 'Period project', amount: 60_000, years: 2, startYear: Y + 1 });
    const p = (await admin.get('/budget/period')).body;
    expect(p).toMatchObject({ from: Y - 2, to: Y + 2 });
    expect(p.years.map((y: any) => y.year)).toEqual([Y - 2, Y - 1, Y, Y + 1, Y + 2]);
    expect(p.years.find((y: any) => y.year === Y + 1).committed).toBeGreaterThanOrEqual(30_000);
    const row = p.departments.find((r: any) => r.id === d);
    expect(row).toMatchObject({ budget: 500_000, committed: 60_000, remaining: 440_000 }); // 5 years of 100 thousand; 60 thousand taken
    expect(p.totals.budget).toBe(p.years.reduce((s: number, y: any) => s + y.budget, 0));
    const wide = (await admin.get(`/budget/period?from=${Y}&to=2090`)).status;
    expect(wide).toBe(400); // more than 31 years
    expect((await admin.get('/budget/period?from=2090&to=2050')).body.code).toBe('invalid_range');
    expect((await admin.get(`/budget/period?from=${Y}&to=${Y + 30}`)).status).toBe(200);
    expect((await other.get('/budget/period')).body.departments).toHaveLength(0);
  });

  it('keeps the amount that was typed and the arithmetic of one year consistent (budget, committed, spent, remaining)', async () => {
    const d = await newDept(1_500_000, 'Typed amount');
    const one = async () => (await admin.get(`/budget/overview?year=${Y}`)).body;
    let ov = await one();
    let row = ov.rows.find((r: any) => r.id === d);
    expect(row).toMatchObject({ budget: 1_500_000, committed: 0, spent: 0, remaining: 1_500_000 }); // not 150 million: one year is not five
    expect((await admin.get(`/departments/${d}`)).body.budget).toBe(1_500_000);
    // a project reserves its plan; a payment inside the plan changes spent only; the remaining is budget - committed
    const project = (await submit(manager, d, { title: 'Typed amount project', amount: 400_000, years: 1, startYear: Y })).body.id;
    await manager.post(`/requests/${project}/expenses`, { spentOn: `${Y}-03-01`, amount: 125_000 });
    ov = await one();
    row = ov.rows.find((r: any) => r.id === d);
    expect(row).toMatchObject({ budget: 1_500_000, committed: 400_000, spent: 125_000, remaining: 1_100_000 });
    for (const r of ov.rows) expect(Math.round((r.budget - r.committed) * 100)).toBe(Math.round(r.remaining * 100));
    for (const k of ['budget', 'committed', 'spent', 'remaining']) expect(Math.round(ov.rows.reduce((s: number, r: any) => s + r[k], 0) * 100)).toBe(Math.round(ov.totals[k] * 100));
    // the period is the sum of its years; it is never shown as one year
    const p = (await admin.get(`/budget/period?from=${Y}&to=${Y + 1}`)).body;
    const pr = p.departments.find((r: any) => r.id === d);
    expect(pr.budget).toBe(3_000_000);
    expect(p.years.find((y: any) => y.year === Y).budget).toBe(ov.totals.budget);
    // a change of the budget is seen at once by the next read
    expect((await admin.put(`/departments/${d}`, { budget: 2_000_000 })).status).toBe(200);
    row = (await one()).rows.find((r: any) => r.id === d);
    expect(row).toMatchObject({ budget: 2_000_000, committed: 400_000, remaining: 1_600_000 });
  });

  it('creates CSV reports that open in Excel, follow the permissions and are audited', async () => {
    const r = await raw(admin, `/budget/report?type=budget&from=${Y}&to=${Y + 1}`);
    expect(r.status).toBe(200);
    expect(r.type).toContain('text/csv');
    expect(r.disposition).toContain(`bunyan-budget-${Y}-${Y + 1}.csv`);
    expect(r.bom).toBe(true); // UTF-8 byte order mark, so Excel reads the Arabic names
    const lines = r.text.trim().split('\r\n');
    expect(lines[0]).toBe('Department,Department (Arabic),Year,Budget,Committed,Spent,Remaining,Committed %');
    expect(lines.length).toBeGreaterThan(5);
    expect(lines.some((l) => l.includes('Applications Department') && l.includes(`,${Y},`))).toBe(true);
    const projects = await raw(admin, `/budget/report?type=projects&from=${Y}&to=${Y + 2}`);
    expect(projects.text).toContain('Big platform');
    expect(projects.text.split('\r\n')[0]).toContain('Planned,Spent,Left');
    expect((await raw(other, `/budget/report?type=budget`)).text.trim().split('\r\n')).toHaveLength(1); // only the header: nothing is visible
    expect((await admin.get('/budget/report?from=2090&to=2000')).body.code).toBe('invalid_range');
    expect((await admin.get('/admin/audit?action=budget.exported')).body.total).toBeGreaterThanOrEqual(2);
  });

  it('the same period and reports exist for the payments of licenses', async () => {
    const id = (await admin.post('/licenses', { name: '=HYPERLINK("x")', cost: 100, billingCycle: 'yearly', nextPaymentDate: `${Y + 1}-04-10`, licenseKey: 'SECRET-KEY-VALUE' })).body.id;
    const p = (await admin.get(`/licenses/forecast?to=${Y + 2}`)).body; // the start defaults to two years before today
    expect(p).toMatchObject({ from: Y - 2, to: Y + 2 });
    expect(p.years.map((y: any) => y.year)).toEqual([Y - 2, Y - 1, Y, Y + 1, Y + 2]);
    const hits = p.years.flatMap((y: any) => y.months.flatMap((m: any) => m.payments)).filter((x: any) => x.id === id);
    expect(hits.map((x: any) => x.date)).toEqual([`${Y + 1}-04-10`, `${Y + 2}-04-10`]);
    expect((await admin.get('/licenses/forecast?year=' + (Y + 1))).body.months[3].amount).toBeGreaterThanOrEqual(100); // the single year shape still works
    expect((await admin.get('/licenses/forecast?from=2090&to=2000')).body.code).toBe('invalid_range');
    const list = await raw(admin, '/licenses/report');
    expect(list.type).toContain('text/csv');
    expect(list.text).toContain("'=HYPERLINK"); // a formula in a name is written as text
    expect(list.text).not.toContain('SECRET-KEY-VALUE'); // keys are never exported
    const fc = await raw(admin, `/licenses/report?type=forecast&from=${Y}&to=${Y + 2}`);
    expect(fc.text.split('\r\n')[0]).toBe('Year,Month,License,Department,Payment date,Amount');
    expect(fc.text).toContain(`${Y + 1}-04-10`);
    expect((await admin.get('/admin/audit?action=license.exported')).body.total).toBeGreaterThanOrEqual(2);
    await admin.del(`/licenses/${id}`);
  });
});
