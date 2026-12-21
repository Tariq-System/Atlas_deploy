import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { describeChange } from '../audit/change-record';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
});
afterAll(async () => {
  await h?.close();
});

describe('what counts as a change', () => {
  it('records creations and edits, and ignores reading, signing in and exporting', () => {
    expect(describeChange({ action: 'object.created', details: { name: 'Billing' } }, true)).toMatchObject({ status: 'applied', source: 'user', titleEn: 'Created element: Billing' });
    expect(describeChange({ action: 'smart_create.submitted' }, true)).toMatchObject({ status: 'pending', source: 'ai' });
    expect(describeChange({ action: 'object.created', result: 'failure' }, true)?.status).toBe('failed');
    expect(describeChange({ action: 'auth.login' }, true)).toBeNull();
    expect(describeChange({ action: 'audit.exported' }, true)).toBeNull();
    expect(describeChange({ action: 'license.key_viewed' }, true)).toBeNull();
    expect(describeChange({ action: 'backup.created' }, false)?.source).toBe('system');
  });
});

describe('the change log', () => {
  it('gives every change a unique number, a writer and a date, newest first', async () => {
    const made = await admin.post('/repository/objects', { typeKey: 'goal', name: 'Change log goal', nameAr: 'هدف سجل التغييرات', attributes: { owner: 'x' } });
    expect([200, 201, 202]).toContain(made.status);
    const log = (await admin.get('/governance/change-log?limit=100')).body;
    expect(log.total).toBeGreaterThan(0);
    const numbers = log.rows.map((r: any) => r.number);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect([...numbers].sort((a, b) => b - a)).toEqual(numbers);
    const row = log.rows[0];
    expect(row.code).toMatch(/^CR-\d{6}$/);
    expect(row.authorName).toBeTruthy();
    expect(row.createdAt).toBeTruthy();
    expect(row.changes).toBeTypeOf('object');
  });

  it('filters by status, source and text', async () => {
    const none = (await admin.get('/governance/change-log?status=failed&source=import')).body;
    expect(none.rows.every((r: any) => r.status === 'failed' && r.source === 'import')).toBe(true);
    const found = (await admin.get('/governance/change-log?q=CR-0000')).body;
    expect(found.total).toBeGreaterThan(0);
  });
});

describe('viewpoint gaps', () => {
  it('lists the types the viewpoints need and the repository lacks', async () => {
    const gaps = (await admin.get('/metamodel/viewpoint-gaps')).body;
    expect(Array.isArray(gaps)).toBe(true);
    for (const g of gaps) expect(g.viewpoints.length).toBeGreaterThan(0);
  });

  it('turns accepted drafts into ONE change set that waits for approval', async () => {
    const gaps = (await admin.get('/metamodel/viewpoint-gaps')).body;
    expect(gaps.length).toBeGreaterThan(0);
    const g = gaps[0];
    const r = await admin.post('/metamodel/viewpoint-gaps/apply', { items: [{ typeKey: g.typeKey, name: `Gap fix ${g.typeKey}`, nameAr: 'سد فجوة', reason: 'test' }] });
    expect(r.status).toBe(200);
    expect(r.body.count).toBe(1);
    const cs = (await admin.get(`/governance/change-sets/${r.body.changeSetId}`)).body;
    expect(cs.source).toBe('ai');
    expect((await admin.post('/metamodel/viewpoint-gaps/apply', { items: [] })).status).toBe(400);
  });

  it('says plainly when the model is not connected', async () => {
    expect((await admin.post('/metamodel/viewpoint-gaps/suggest', {})).status).toBe(503);
  });
});
