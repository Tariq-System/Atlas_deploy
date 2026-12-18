import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;
let architect: Client;
let viewer: Client;

beforeAll(async () => {
  h = await startHarness({ structureEditors: null });
  admin = await h.login('theeb.alqahtani');
  architect = await h.login('sara.almutairi');
  viewer = await h.login('lina.alqasim');
});
afterAll(async () => {
  await h?.close();
});

describe('the relationship map', () => {
  it('lists every relationship with its two ends, their layer and owning department', async () => {
    const res = await architect.get('/relationship-map');
    expect(res.status).toBe(200);
    expect(res.body.total).toBeGreaterThan(0);
    expect(res.body.relationships.length).toBe(res.body.total);
    const r = res.body.relationships[0];
    expect(r.source.id && r.target.id).toBeTruthy();
    expect(r.source.typeKey).toBeTruthy();
    expect(r.source).toHaveProperty('layer');
    expect(r.source).toHaveProperty('unitId');
    expect(res.body.types.length).toBeGreaterThan(10);
  });

  it('is open to a read only account', async () => {
    expect((await viewer.get('/relationship-map')).status).toBe(200);
    expect((await viewer.get('/relationship-map/unconnected')).status).toBe(200);
  });

  it('shows an element with no relationship, who made it and why it may stand alone, until it is linked', async () => {
    // the policy lets creation through, so the elements exist at once
    expect((await admin.put('/governance/policy', { governedOps: ['update_object', 'delete_object'] })).status).toBe(200);
    const lone = (await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Lone application', nameAr: 'تطبيق منفرد', description: 'An application nobody has linked yet, made to test the list.' })).body;
    expect(lone.id).toBeTruthy();
    const before = (await architect.get('/relationship-map/unconnected')).body;
    const row = before.rows.find((x: any) => x.id === lone.id);
    expect(row).toBeTruthy();
    expect(row.createdByName).toBeTruthy();
    expect(row.origin).toBe('direct');
    expect(row.layer).toBe('application');
    // newly made and nobody answers for it: both are said
    expect(row.reasons).toContain('recent');
    expect(row.reasons).toContain('no_owner');
    expect(before.count).toBe(before.rows.length);

    const svc = (await architect.post('/repository/objects', { typeKey: 'application_service', name: 'Lone service', nameAr: 'خدمة منفردة', description: 'A service the lone application provides, for the test.' })).body;
    const link = await architect.post('/repository/relationships', { relation: 'realization', sourceId: lone.id, targetId: svc.id });
    expect([200, 201]).toContain(link.status);
    const after = (await architect.get('/relationship-map/unconnected')).body;
    expect(after.rows.find((x: any) => x.id === lone.id)).toBeUndefined();
    expect(after.rows.find((x: any) => x.id === svc.id)).toBeUndefined();
    // the new relationship appears in the map with both ends
    const map = (await architect.get('/relationship-map')).body;
    const made = map.relationships.find((x: any) => x.source.id === lone.id && x.target.id === svc.id);
    expect(made.relation).toBe('realization');
    expect(made.source.layer).toBe('application');
  });
});
