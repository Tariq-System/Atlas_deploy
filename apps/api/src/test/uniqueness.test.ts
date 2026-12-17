import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as path from 'node:path';
import { TOP_VIEWPOINT_KEYS, VIEWPOINTS, OBJECT_TYPES } from '@bunyan/metamodel';
import { compareNames, normName } from '../common/names';
import { rollups } from '../departments/rollup';
import { currentFiscalYear } from '../departments/fiscal';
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

describe('names are compared the way a person reads them', () => {
  it('ignores case, spaces, punctuation and the usual spellings of Arabic letters', () => {
    expect(normName('  Rayat  System! ')).toBe('rayat system');
    expect(compareNames('Rayat System', 'rayat   system')).toBe('exact');
    expect(compareNames('إدارة الأمن', 'ادارة الامن')).toBe('exact');
    expect(compareNames('نظام الموارد البشرية', 'نظام الموارد البشرية الجديد')).toBe('similar');
    expect(compareNames('Rayat', 'Banner')).toBeNull();
    expect(compareNames('', 'x')).toBeNull();
  });
});

describe('the branch totals of the budget tree', () => {
  it('gives the top of the tree the total of everything below it, and leaves the units as they are', () => {
    const m = (id: string, parentId: string | null, budget: number, committed = 0) => ({ id, parentId, budget, committed, spent: 0, remaining: budget - committed });
    const r = rollups([m('corp', null, 0), m('a', 'corp', 100, 30), m('b', 'corp', 200), m('a1', 'a', 50, 10)]);
    expect(r.get('corp')).toMatchObject({ hasChildren: true, branchUnits: 3, rollupBudget: 350, rollupCommitted: 40, rollupRemaining: 310 });
    expect(r.get('a')).toMatchObject({ rollupBudget: 150, rollupRemaining: 110 });
    expect(r.get('b')).toMatchObject({ hasChildren: false, rollupBudget: 200 });
  });

  it('shows in the API: the corporation holds the sum of all the departments, for the budget and for what remains', async () => {
    const year = currentFiscalYear();
    const ov = (await admin.get(`/budget/overview?year=${year}`)).body;
    const roots = ov.rows.filter((r: any) => !r.parentId);
    expect(roots.length).toBeGreaterThan(0);
    const top = roots[0];
    expect(top.hasChildren).toBe(true);
    const own = ov.rows.reduce((s: number, r: any) => s + r.budget, 0);
    const total = (k: string) => Math.round(ov.rows.reduce((s: number, r: any) => s + r[k], 0) * 100) / 100;
    expect(Math.round(top.rollupBudget * 100) / 100).toBe(Math.round(own * 100) / 100);
    expect(Math.round(top.rollupRemaining * 100) / 100).toBe(total('remaining'));
    expect(ov.totals.budget).toBe(top.rollupBudget);
    const list = (await admin.get('/departments')).body.rows.find((r: any) => r.id === top.id);
    expect(list.rollupBudget).toBe(top.rollupBudget);
    expect((await admin.get(`/departments/${top.id}`)).body.rollupBudget).toBe(top.rollupBudget);
  });
});

describe('duplicates of objects', () => {
  it('finds the same name in English or Arabic, and refuses a second element of the same type with that name', async () => {
    const type = 'location';
    const name = `Probe site ${Math.random().toString(36).slice(2, 6)}`;
    const made = await admin.post('/repository/objects', { typeKey: type, name, nameAr: 'موقع اختبار التكرار', description: 'A site used by the duplicate test.' });
    expect([201, 202]).toContain(made.status);
    if (made.status === 202) return; // routed to a change set: nothing is stored yet, so there is nothing to repeat
    const check = (await admin.post('/repository/objects/check', { typeKey: type, name: name.toUpperCase() })).body;
    expect(check.matches[0]).toMatchObject({ match: 'exact', sameType: true });
    const byArabic = (await admin.post('/repository/objects/check', { typeKey: type, name: 'x', nameAr: 'موقع  اختبار التكرار' })).body;
    expect(byArabic.matches.some((m: any) => m.match === 'exact')).toBe(true);
    const again = await admin.post('/repository/objects', { typeKey: type, name, description: 'Second copy.' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('duplicate_object');
    const other = await admin.post('/repository/objects', { typeKey: 'facility', name, description: 'Same name, another type.' });
    expect(other.status).not.toBe(409);
    expect((await admin.post('/repository/objects/check', { typeKey: type, name: 'A name nobody used' })).body.matches).toHaveLength(0);
  });

  it('is for people who may write; the read-only roles are refused', async () => {
    const viewer = await h.login('lina.alqasim');
    expect((await viewer.post('/repository/objects/check', { name: 'x' })).status).toBe(403);
  });
});

describe('duplicates of diagrams and user names', () => {
  it('refuses a second diagram with the same name and lists the similar ones', async () => {
    const name = `Probe diagram ${Math.random().toString(36).slice(2, 6)}`;
    expect((await admin.post('/diagrams', { name })).status).toBe(201);
    const again = await admin.post('/diagrams', { name: name.toLowerCase() });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('duplicate_diagram');
    const check = (await admin.get(`/diagrams/check-name?name=${encodeURIComponent(name)}`)).body;
    expect(check.matches[0]).toMatchObject({ match: 'exact' });
    expect((await admin.get('/diagrams/check-name?name=Nothing%20like%20it')).body.matches).toHaveLength(0);
  });

  it('says whether a user name is free, malformed or taken, and warns about the same full name', async () => {
    const free = (await admin.get('/admin/users/check-username?username=brand.new.person')).body;
    expect(free).toMatchObject({ valid: true, available: true, taken: false });
    const taken = (await admin.get('/admin/users/check-username?username=THEEB.ALQAHTANI')).body;
    expect(taken).toMatchObject({ available: false, taken: true });
    expect((await admin.get('/admin/users/check-username?username=a')).body).toMatchObject({ valid: false, available: false });
    const same = (await admin.get('/admin/users/check-username?username=another.one&name=Theeb%20Al-Qahtani')).body;
    expect(Array.isArray(same.sameName)).toBe(true);
    const viewer = await h.login('lina.alqasim');
    expect((await viewer.get('/admin/users/check-username?username=x')).status).toBe(403);
  });
});

describe('the 12 viewpoints offered for a new diagram', () => {
  it('are exactly twelve, all known, with no repeat', () => {
    expect(TOP_VIEWPOINT_KEYS).toHaveLength(12);
    expect(new Set(TOP_VIEWPOINT_KEYS).size).toBe(12);
    for (const k of TOP_VIEWPOINT_KEYS) expect(VIEWPOINTS.some((v) => v.key === k)).toBe(true);
  });
});

describe('how an element is supplied', () => {
  it('is a choice of six, on applications, system software and data, and reaches the types stored in the database', async () => {
    const app = OBJECT_TYPES.find((t) => t.key === 'application_component')!;
    const src = app.attributes.find((a) => a.key === 'sourcing')!;
    expect(src.type).toBe('enum');
    expect(src.options!.map((o) => o.value)).toEqual(['local_application', 'local_database', 'external_database', 'external_integration', 'user_entry', 'file_import']);
    // the stored copy of the type carries the same options (an added option reaches types that were stored earlier)
    const stored = (await admin.get('/metamodel/object-types')).body;
    const rows = Array.isArray(stored) ? stored : stored.rows ?? stored.types;
    const t = rows.find((x: any) => x.key === 'application_component');
    expect(t.attributes.some((a: any) => a.key === 'sourcing')).toBe(true);
    expect(t.attributes.find((a: any) => a.key === 'sourcing').options.map((o: any) => o.value)).toContain('external_database');
  });
});
