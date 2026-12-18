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

describe('the governance policy says which kinds of change need review', () => {
  it('reviews the creation of an element of a governed type by default, and reports the kinds in the policy', async () => {
    const policy = (await architect.get('/governance/policy')).body;
    expect(policy.governedTypes).toContain('application_component');
    expect(policy.governedOps).toContain('create_object');
    const res = await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Reviewed app one', nameAr: 'تطبيق خاضع للمراجعة', description: 'Created while creation is reviewed.' });
    expect(res.status).toBe(202);
    expect(res.body.routed).toBe(true);
    expect(res.body.changeSetId).toBeTruthy();
  });

  it('refuses a policy with no kind of change or an unknown one', async () => {
    expect((await admin.put('/governance/policy', { governedOps: [] })).body.code).toBe('invalid_governed_ops');
    expect((await admin.put('/governance/policy', { governedOps: ['teleport'] })).body.code).toBe('invalid_governed_ops');
  });

  it('lets creation through directly when the policy no longer reviews it, while edits are still reviewed', async () => {
    expect((await admin.put('/governance/policy', { governedOps: ['update_object', 'delete_object'] })).status).toBe(200);
    const made = await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Direct app two', nameAr: 'تطبيق مباشر', description: 'Created while creation is not reviewed.' });
    expect(made.status).toBe(201);
    const edit = await architect.put(`/repository/objects/${made.body.id}`, { description: 'Edited while edits are reviewed.' });
    expect(edit.status).toBe(202);
    // back to the default so the next test starts from the usual policy
    expect((await admin.put('/governance/policy', { governedOps: ['create_object', 'update_object', 'delete_object', 'create_relationship', 'delete_relationship'] })).status).toBe(200);
  });

  it('only a policy manager changes the policy', async () => {
    expect((await architect.put('/governance/policy', { governedOps: ['create_object'] })).status).toBe(403);
  });
});
