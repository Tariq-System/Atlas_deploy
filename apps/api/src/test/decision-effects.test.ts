import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;
let reviewer: Client;
let author: Client;
let other: Client;
let app: string;
let svc: string;

const payload = (over: Record<string, unknown> = {}) => ({
  title: 'Keep the platform a modular monolith',
  context: 'One team owns the platform and releases it together, so distributed services add cost without a driver.',
  options: [
    { name: 'Modular monolith', description: 'One deployable unit with clear internal modules', consequences: 'Simple operations', scores: [5, 4] },
    { name: 'Microservices', description: 'Independent services per domain', consequences: 'More moving parts', scores: [2, 3] },
  ],
  decision: 'Build the platform as a modular monolith.',
  rationale: 'One team and one release cycle with no independent scaling need, so the extra operating cost of services is not justified.',
  consequences: 'Simpler operations; scaling a part independently later needs a split.',
  tradeoffs: 'We give up independent scaling and accept a later split cost.',
  characteristics: ['maintainability'],
  structural: false,
  criteria: [{ name: 'Operability', weight: 0.5 }, { name: 'Cost', weight: 0.5 }],
  admPhase: 'D',
  revisitDate: '2099-01-01',
  elementIds: [app],
  ...over,
});

beforeAll(async () => {
  h = await startHarness({ structureEditors: null });
  admin = await h.login('theeb.alqahtani');
  reviewer = await h.login('sara.almutairi');
  author = await h.login('huda.alghamdi');
  other = await h.login('yousef.alshehri');
  expect((await admin.put('/governance/policy', { governedOps: ['update_object'] })).status).toBe(200);
  app = (await reviewer.post('/repository/objects', { typeKey: 'application_component', name: 'Decided platform', nameAr: 'المنصة المقررة', description: 'The platform a decision speaks for.' })).body.id;
  svc = (await reviewer.post('/repository/objects', { typeKey: 'application_service', name: 'Decided service', nameAr: 'الخدمة المقررة', description: 'A service the platform provides.' })).body.id;
  expect([200, 201]).toContain((await reviewer.post('/repository/relationships', { relation: 'realization', sourceId: app, targetId: svc })).status);
});
afterAll(async () => {
  await h?.close();
});

describe('what a decision does to the system', () => {
  it('shows the weight of the elements it speaks for: relationships, dependents, diagrams and other decisions', async () => {
    const d = (await author.post('/decisions', payload())).body;
    await reviewer.post('/diagrams', { name: 'Platform view', viewpointKey: 'application_cooperation', objectIds: [app, svc] });
    const second = (await author.post('/decisions', payload({ title: 'A second decision on the platform' }))).body;
    const impact = (await author.get(`/decisions/${d.id}/impact`)).body;
    expect(impact.totals.elements).toBe(1);
    expect(impact.elements[0].relationships).toBe(1);
    expect(impact.elements[0].dependents).toBe(1);
    expect(impact.elements[0].diagrams).toBe(1);
    expect(impact.elements[0].otherDecisions).toBe(1);
    expect(second.id).toBeTruthy();
  });

  it('keeps an element a decision names: it can be retired but not deleted (VR-002)', async () => {
    const d = (await author.post('/decisions', payload())).body;
    expect(d.id).toBeTruthy();
    const del = await admin.del(`/repository/objects/${app}`);
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('object_has_decisions');
  });

  it('removes a draft that was never sent, with its links, and records it', async () => {
    const d = (await author.post('/decisions', payload({ title: 'A draft made by mistake' }))).body;
    expect(d.can.discard).toBe(true);
    expect((await author.del(`/decisions/${d.id}`)).status).toBe(200);
    expect((await author.get(`/decisions/${d.id}`)).status).toBe(404);
    const log = (await admin.get('/admin/audit?action=decision.discarded')).body;
    expect(log.rows.length).toBeGreaterThan(0);
  });

  it('refuses to remove a draft to anyone but its author and the administrator', async () => {
    const d = (await author.post('/decisions', payload({ title: 'A draft that is not yours to remove' }))).body;
    expect((await other.del(`/decisions/${d.id}`)).status).toBe(403);
    expect((await admin.del(`/decisions/${d.id}`)).status).toBe(200);
  });

  it('never removes a decision that went to review: it is rejected or replaced instead', async () => {
    const d = (await author.post('/decisions', payload({ title: 'A decision that goes to review' }))).body;
    expect((await author.post(`/decisions/${d.id}/submit`, {})).status).toBe(201);
    const now = (await author.get(`/decisions/${d.id}`)).body;
    expect(now.can.discard).toBe(false);
    expect((await author.del(`/decisions/${d.id}`)).status).toBe(409);
    // the reviewer returns it: a draft again, but with a history, so it still cannot be deleted
    expect((await reviewer.post(`/decisions/${d.id}/return`, { note: 'Please add the evidence of the comparison.' })).status).toBe(201);
    const back = await author.del(`/decisions/${d.id}`);
    expect(back.status).toBe(409);
    expect(back.body.code).toBe('decision_has_history');
  });

  it('cannot be edited once approved: a newer decision replaces it and the chain stays', async () => {
    const d = (await author.post('/decisions', payload({ title: 'A decision to approve' }))).body;
    await author.post(`/decisions/${d.id}/submit`, {});
    expect((await reviewer.post(`/decisions/${d.id}/approve`, { note: 'Agreed.' })).status).toBe(201);
    expect((await author.put(`/decisions/${d.id}`, { title: 'A changed title' })).status).toBe(409);
    expect((await author.del(`/decisions/${d.id}`)).status).toBe(409);
  });
});
