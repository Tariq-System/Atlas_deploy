import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EXTENSION_TEMPLATES } from '@bunyan/metamodel';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;
let architect: Client;
let contributor: Client;
let viewer: Client;

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  architect = await h.login('sara.almutairi');
  contributor = await h.login('huda.alghamdi');
  viewer = await h.login('lina.alqasim');
});
afterAll(async () => {
  await h?.close();
});

describe('metamodel (61 object types, 147 relationship types, 67 viewpoints, 48 components)', () => {
  it('stores the full standard catalogue for the organization', async () => {
    const o = await viewer.get('/metamodel/overview');
    expect(o.body).toMatchObject({ objectTypes: 61, relationshipTypes: 147, viewpoints: 67, definitionComponents: 48 });
    expect((await viewer.get('/metamodel/object-types')).body).toHaveLength(61);
    expect((await viewer.get('/metamodel/relationship-types')).body).toHaveLength(147);
    expect((await viewer.get('/metamodel/viewpoints')).body).toHaveLength(67);
    expect((await viewer.get('/metamodel/definition-model')).body).toHaveLength(48);
  });

  it('shows how many objects exist per type and per viewpoint (coverage)', async () => {
    const vps = (await viewer.get('/metamodel/viewpoints')).body;
    const apps = vps.find((v: any) => v.key === 'application_portfolio');
    expect(apps.instanceCount).toBeGreaterThan(0);
    const comps = (await viewer.get('/metamodel/definition-model')).body;
    expect(comps.find((c: any) => c.key === 'application_component').instanceCount).toBeGreaterThan(5);
  });

  it('filters relationship types by relation and by type', async () => {
    const serving = (await viewer.get('/metamodel/relationship-types?relation=serving')).body;
    expect(serving.length).toBeGreaterThan(10);
    expect(serving.every((r: any) => r.relation === 'serving')).toBe(true);
    const forNode = (await viewer.get('/metamodel/relationship-types?type=node')).body;
    expect(forNode.every((r: any) => r.sourceType === 'node' || r.targetType === 'node')).toBe(true);
  });

  it('extends the metamodel of one organization with a template', async () => {
    expect((await contributor.post('/metamodel/templates/government-services/apply')).status).toBe(403);
    const before = (await viewer.get('/metamodel/overview')).body;
    const res = await architect.post('/metamodel/templates/government-services/apply');
    expect(res.status).toBe(201);
    const after = (await viewer.get('/metamodel/overview')).body;
    expect(after.objectTypes).toBe(before.objectTypes + 3);
    expect(after.relationshipTypes).toBe(before.relationshipTypes + EXTENSION_TEMPLATES.find((x) => x.key === 'government-services')!.relationshipTypes.length);
    expect(after.standardObjectTypes).toBe(61);
    const types = (await viewer.get('/metamodel/object-types')).body;
    const gs = types.find((t: any) => t.key === 'government_service');
    expect(gs.isStandard).toBe(false);
    expect(gs.source).toBe('government-services');
    const bs = types.find((t: any) => t.key === 'business_service');
    expect(bs.attributes.some((a: any) => a.key === 'service_code')).toBe(true);
    expect((await architect.post('/metamodel/templates/government-services/apply')).status).toBe(409);
    const templates = (await viewer.get('/metamodel/templates')).body;
    expect(templates.find((t: any) => t.key === 'government-services').appliedAt).toBeTruthy();
    // the new type can be used right away
    const obj = await architect.post('/repository/objects', { typeKey: 'government_service', name: 'Licence renewal', nameAr: 'تجديد الرخصة', attributes: { service_code: 'LR-1', sla_days: 3 } });
    expect(obj.status).toBe(201);
  });

  it('adds custom types, attributes and relationship types', async () => {
    const t = await architect.post('/metamodel/object-types', { key: 'tender', nameEn: 'Tender', nameAr: 'مناقصة', layer: 'business' });
    expect(t.status).toBe(201);
    expect((await architect.post('/metamodel/object-types', { key: 'tender', nameEn: 'Tender', nameAr: 'مناقصة', layer: 'business' })).status).toBe(409);
    expect((await architect.post('/metamodel/object-types', { key: 'Bad Key', nameEn: 'x', nameAr: 'س', layer: 'business' })).status).toBe(400);
    const a = await architect.post('/metamodel/object-types/tender/attributes', { key: 'budget', en: 'Budget', ar: 'الميزانية', type: 'number' });
    expect(a.status).toBe(201);
    const o = await architect.post('/repository/objects', { typeKey: 'tender', name: 'T-1', attributes: { budget: 500 } });
    expect(o.status).toBe(201);
    const bad = await architect.post('/repository/objects', { typeKey: 'tender', name: 'T-2', attributes: { budget: 'lots' } });
    expect(bad.status).toBe(400);
    expect(bad.body.code).toBe('invalid_attributes');
    const rt = await architect.post('/metamodel/relationship-types', { relation: 'association', source: 'tender', target: 'contract' });
    expect(rt.status).toBe(201);
    const goal = await architect.post('/repository/objects', { typeKey: 'contract', name: 'C-1' });
    const link = await architect.post('/repository/relationships', { relation: 'association', sourceId: o.body.id, targetId: goal.body.id });
    expect(link.status).toBe(201);
  });
});

describe('validated relationships', () => {
  let app: string;
  let svc: string;
  let node: string;
  beforeAll(async () => {
    const find = async (q: string) => (await viewer.get(`/repository/objects?q=${encodeURIComponent(q)}`)).body.rows[0].id;
    app = await find('Billing core system');
    svc = await find('Invoice issuing service');
    node = await find('web-billing-01');
  });

  it('rejects a relationship that the metamodel does not allow and explains why', async () => {
    const res = await architect.post('/repository/relationships', { relation: 'composition', sourceId: svc, targetId: node });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('relationship_not_allowed');
    const ok = await architect.post('/metamodel/validate-relationship', { relation: 'composition', sourceId: svc, targetId: node });
    expect(ok.body).toMatchObject({ ok: false, code: 'not_allowed' });
  });

  it('lists the relation kinds allowed between two objects', async () => {
    const r = await viewer.post('/metamodel/allowed-relations', { sourceId: app, targetId: svc });
    expect(r.body.relations.length).toBeGreaterThanOrEqual(0);
    const a2 = await viewer.post('/metamodel/allowed-relations', { sourceId: svc, targetId: app });
    expect(a2.body.relations.map((x: any) => x.relation)).toContain('serving');
  });

  it('rejects self relationships, unknown relations and unknown objects', async () => {
    expect((await architect.post('/repository/relationships', { relation: 'flow', sourceId: app, targetId: app })).body.code).toBe('relationship_self_relationship');
    expect((await architect.post('/repository/relationships', { relation: 'teleport', sourceId: app, targetId: svc })).body.code).toBe('relationship_unknown_relation');
    expect((await architect.post('/repository/relationships', { relation: 'flow', sourceId: app, targetId: '00000000-0000-0000-0000-000000000000' })).status).toBe(404);
    expect((await architect.post('/repository/relationships', { relation: 'flow', sourceId: 'not-a-uuid', targetId: app })).status).toBe(400);
  });
});
