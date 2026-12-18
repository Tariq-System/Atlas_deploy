import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;
let architect: Client;

beforeAll(async () => {
  h = await startHarness({ structureEditors: null });
  admin = await h.login('theeb.alqahtani');
  architect = await h.login('sara.almutairi');
});
afterAll(async () => {
  await h?.close();
});

describe('the explanation of a change for the person who decides', () => {
  it('says what will happen, why review is needed, what changes and which elements are affected', async () => {
    // two elements joined by a relationship, made directly while the policy lets it through
    expect((await admin.put('/governance/policy', { governedOps: ['update_object', 'delete_object'] })).status).toBe(200);
    const app = (await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Review app', nameAr: 'تطبيق المراجعة', description: 'The system the change touches.' })).body;
    const svc = (await architect.post('/repository/objects', { typeKey: 'application_service', name: 'Review service', nameAr: 'خدمة المراجعة', description: 'A service the application provides.' })).body;
    expect(app.id && svc.id).toBeTruthy();
    const rel = await architect.post('/repository/relationships', { relation: 'realization', sourceId: app.id, targetId: svc.id });
    expect([200, 201, 202]).toContain(rel.status);
    // an edit is reviewed: it becomes a change set
    const edit = await architect.put(`/repository/objects/${app.id}`, { description: 'A new description for the reviewed application.' });
    expect(edit.status).toBe(202);
    const review = (await admin.get(`/governance/change-sets/${edit.body.changeSetId}/review`)).body;
    expect(review.totals.items).toBe(1);
    const item = review.items[0];
    expect(item.op).toBe('update_object');
    expect(item.target.id).toBe(app.id);
    // why: the policy reviews edits of this kind of element
    expect(item.reasons).toContain('type_and_op');
    // before and after
    const change = item.changes.find((c: any) => c.field === 'description');
    expect(change.before).toBe('The system the change touches.');
    expect(change.after).toBe('A new description for the reviewed application.');
    // the service realized by the application is affected, directly
    expect(item.affected.nodes.some((n: any) => n.id === svc.id && n.distance === 1)).toBe(true);
    expect(review.totals.affected).toBeGreaterThan(0);
    // back to the usual policy
    expect((await admin.put('/governance/policy', { governedOps: ['create_object', 'update_object', 'delete_object', 'create_relationship', 'delete_relationship'] })).status).toBe(200);
  });

  it('refuses an unknown change set', async () => {
    expect((await admin.get('/governance/change-sets/not-an-id/review')).status).toBe(404);
  });
});
