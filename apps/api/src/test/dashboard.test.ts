import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as path from 'node:path';
import { currentFiscalYear } from '../departments/fiscal';
import { DbService } from '../db/db.service';
import { RULES, classify } from '../dashboard/dashboard.service';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;

beforeAll(async () => {
  process.env.BUNYAN_ORG_STRUCTURE = 'on';
  h = await startHarness({ structureEditors: null, usersFile: path.resolve(__dirname, './fixtures/users-office.xlsx') });
  admin = await h.login('theeb.alqahtani');
});
afterAll(async () => {
  delete process.env.BUNYAN_ORG_STRUCTURE;
  await h?.close();
});

const year = currentFiscalYear();
const base = { amount: 100, spent: 0, startYear: year, years: 1, idleDays: 0, executionStatus: 'in_progress' as const };

describe('how a project is sorted', () => {
  it('puts each state in its bucket, with the reason', () => {
    expect(classify({ ...base, status: 'consult', idleDays: RULES.adviceLateDays + 1 }, year)).toEqual({ bucket: 'overdue', reason: 'advice_late' });
    expect(classify({ ...base, status: 'consult', idleDays: 1 }, year)).toEqual({ bucket: 'attention', reason: 'awaiting_advice' });
    expect(classify({ ...base, status: 'clarification', idleDays: RULES.clarificationStaleDays + 1 }, year)).toEqual({ bucket: 'overdue', reason: 'clarification_stale' });
    expect(classify({ ...base, status: 'clarification', idleDays: 2 }, year)).toEqual({ bucket: 'onTrack', reason: 'clarification_waiting' });
    expect(classify({ ...base, status: 'approved', executionStatus: 'not_started', startYear: year - 1 }, year).reason).toBe('start_year_passed');
    expect(classify({ ...base, status: 'approved', executionStatus: 'not_started', idleDays: RULES.notStartedLateDays + 1 }, year).reason).toBe('not_started_late');
    expect(classify({ ...base, status: 'approved', executionStatus: 'not_started' }, year)).toEqual({ bucket: 'onTrack', reason: 'approved_waiting' });
    expect(classify({ ...base, status: 'approved', startYear: year - 2, years: 1 }, year).reason).toBe('past_end_year');
    expect(classify({ ...base, status: 'approved', spent: 150 }, year)).toEqual({ bucket: 'attention', reason: 'over_budget' });
    expect(classify({ ...base, status: 'approved', spent: 100 }, year)).toEqual({ bucket: 'onTrack', reason: 'running' });
    expect(classify({ ...base, status: 'approved', executionStatus: 'completed' }, year).bucket).toBe('done');
    expect(classify({ ...base, status: 'approved', executionStatus: 'cancelled' }, year).bucket).toBe('done');
  });
});

describe('the advisory office dashboard reads the database', () => {
  it('counts the projects of the departments an advisor oversees, and the figures match the rows', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const mine = rows.find((r) => r.advisorId && r.parentId);
    const advisorName = mine.advisorName as string;
    const members = (await admin.get('/supervision')).body.members as any[];
    const advisor = members.find((m) => m.name === advisorName);
    const me = await h.login(advisor.username, '123');
    const other = rows.find((r) => r.parentId && r.advisorId !== mine.advisorId && r.secondaryAdvisorId !== mine.advisorId);

    const before = (await me.get('/dashboard/ea')).body;
    const adminBefore = (await admin.get('/dashboard/ea')).body;
    expect(before.scope).toBe('mine');
    expect(adminBefore.scope).toBe('all');

    const db = h.app.get(DbService);
    const orgId = (await db.owner(async (q) => (await q.query('select id from orgs limit 1')).rows[0])).id;
    const user = (await db.owner(async (q) => (await q.query('select id from users limit 1')).rows[0])).id;
    const add = async (dept: string, status: string, exec: string, ageDays: number, spent = 0, startYear = year) =>
      db.owner(async (q) => {
        const r = (
          await q.query(
            `insert into project_requests(org_id, department_id, requester_id, title, description, amount, status, execution_status, start_year, created_at, updated_at)
             values ($1,$2,$3,$4,'x',100,$5,$6,$7, now() - ($8::int * interval '1 day'), now() - ($8::int * interval '1 day')) returning id`,
            [orgId, dept, user, `Dash ${status}/${exec}/${ageDays}`, status, exec, startYear, ageDays],
          )
        ).rows[0];
        if (spent) await q.query('insert into project_expenses(org_id, request_id, spent_on, amount) values ($1,$2,current_date,$3)', [orgId, r.id, spent]);
      });
    await add(mine.id, 'consult', 'not_started', RULES.adviceLateDays + 2); // overdue
    await add(mine.id, 'clarification', 'not_started', RULES.clarificationStaleDays + 6); // overdue
    await add(mine.id, 'approved', 'not_started', 1, 0, year - 1); // overdue: start year passed
    await add(mine.id, 'consult', 'not_started', 1); // needs intervention
    await add(mine.id, 'approved', 'in_progress', 2, 150); // needs intervention: over budget
    await add(mine.id, 'approved', 'in_progress', 2, 40); // on track
    await add(mine.id, 'approved', 'completed', 2); // done
    await add(other.id, 'consult', 'not_started', 9); // not his: only the administrator sees it

    const after = (await me.get('/dashboard/ea')).body;
    const delta = (a: any, b: any, k: string) => b.projects.counts[k] - a.projects.counts[k];
    expect(delta(before, after, 'overdue')).toBe(3);
    expect(delta(before, after, 'attention')).toBe(2);
    expect(delta(before, after, 'onTrack')).toBe(1);
    expect(delta(before, after, 'done')).toBe(1);
    expect(after.projects.total - before.projects.total).toBe(7);
    const adminAfter = (await admin.get('/dashboard/ea')).body;
    expect(adminAfter.projects.total - adminBefore.projects.total).toBe(8);
    expect(after.projects.items.overdue.some((p: any) => p.reason === 'advice_late')).toBe(true);
    expect(after.projects.items.attention.some((p: any) => p.reason === 'over_budget' && p.spent === 150)).toBe(true);
  });

  it('shows the licences of the whole corporation to every member of the office, not only to the one who advises the department', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const members = (await admin.get('/supervision')).body.members as any[];
    const noura = members.find((m) => m.username === 'noura');
    const me = await h.login('noura', '123');
    const foreign = rows.find((r) => r.parentId && r.advisorId !== noura.id && r.secondaryAdvisorId !== noura.id);
    const iso = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
    const before = (await me.get('/dashboard/ea')).body;
    const made = await admin.post('/licenses', { name: 'Dashboard licence', departmentId: foreign.id, cost: 2500, expiryDate: iso(-1), nextPaymentDate: iso(-3) });
    expect(made.status).toBeLessThan(300);
    const after = (await me.get('/dashboard/ea')).body;
    expect(after.licenses.paymentsOverdue - before.licenses.paymentsOverdue).toBe(1);
    expect(after.licenses.expired - before.licenses.expired).toBe(1);
    expect(after.licenses.payments.some((l: any) => l.name === 'Dashboard licence' && l.daysToPayment === -3)).toBe(true);
    // the same figures as the licences page
    const page = (await me.get('/licenses')).body;
    expect(page.rows.some((l: any) => l.name === 'Dashboard licence')).toBe(true);
    expect(after.licenses.total).toBe(page.summary.total);
    expect(after.licenses.expired).toBe(page.summary.expired);
  });

  it('lists the systems and relationships added in the window, as the repository holds them', async () => {
    const dash = (await admin.get('/dashboard/ea?days=90')).body;
    const systems = (await admin.get('/repository/objects?type=application_component&limit=500')).body;
    expect(dash.repository.newSystems).toBe(systems.total);
    const db = h.app.get(DbService);
    const rels = await db.owner(async (q) => Number((await q.query("select count(*)::int as n from relationships where created_at >= now() - interval '90 days'")).rows[0].n));
    expect(dash.repository.newRelationships).toBe(rels);
    expect(dash.repository.relationships.length).toBeGreaterThan(0);
    // a system added now appears in the shortest window, with the person who added it. (A system proposed through a change set
    // is not in the repository until it is applied, so it is not listed.)
    const proposed = await admin.post('/repository/objects', { typeKey: 'application_component', name: 'Dashboard proposed system', attributes: { owner: 'x' } });
    expect(proposed.status).toBeLessThan(300);
    const orgId = (await db.owner(async (q) => (await q.query('select id from orgs limit 1')).rows[0])).id;
    const who = (await db.owner(async (q) => (await q.query("select id from users where username = 'theeb.alqahtani'")).rows[0])).id;
    await db.owner(async (q) => q.query("insert into objects(org_id, type_key, name, attributes, created_by) values ($1,'application_component','Dashboard probe system','{}'::jsonb,$2)", [orgId, who]));
    const today = (await admin.get('/dashboard/ea?days=1')).body;
    expect(today.repository.systems.some((s: any) => s.name === 'Dashboard probe system' && s.createdByName)).toBe(true);
    expect(today.repository.systems.some((s: any) => s.name === 'Dashboard proposed system')).toBe(false);
  });

  it('is closed to people who do not follow departments', async () => {
    const manager = await h.login('abdulrahman_f', '123');
    expect((await manager.get('/dashboard/ea')).status).toBe(403);
  });
});
