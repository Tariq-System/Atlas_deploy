import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client; // Theeb
let sara: Client; // architect
let noura: Client; // architect
let huda: Client; // contributor
let lina: Client; // viewer
let majed: Client; // auditor

const find = async (c: Client, q: string) => (await c.get(`/repository/objects?q=${encodeURIComponent(q)}`)).body.rows[0];

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  sara = await h.login('sara.almutairi');
  noura = await h.login('noura.alshammari');
  huda = await h.login('huda.alghamdi');
  lina = await h.login('lina.alqasim');
  majed = await h.login('majed.aldosari');
});
afterAll(async () => {
  await h?.close();
});

describe('governance policy', () => {
  it('seeded policy governs application, service and data types', async () => {
    const p = (await admin.get('/governance/policy')).body;
    expect(p.governedTypes).toContain('application_component');
    expect(p.allowSelfApproval).toBe(false);
    expect(p.workflowKey).toBe('standard_change');
    expect(p.workflows.map((w: any) => w.key).sort()).toEqual(['fast_track', 'retirement', 'standard_change', 'two_stage']);
  });

  it('only the administrator can change the policy, and invalid values are rejected', async () => {
    expect((await sara.put('/governance/policy', { allowSelfApproval: true })).status).toBe(403);
    expect((await admin.put('/governance/policy', { governedTypes: ['nope'] })).status).toBe(400);
    expect((await admin.put('/governance/policy', { approverRoles: ['viewer'] })).status).toBe(400);
    expect((await admin.put('/governance/policy', { workflowKey: 'missing' })).status).toBe(400);
  });
});

describe('governed edits are routed to the approval path', () => {
  let csId: string;
  it('a contributor editing a governed type creates a submitted change set instead of changing the repository', async () => {
    const app = await find(huda, 'Beneficiary portal');
    const res = await huda.put(`/repository/objects/${app.id}`, { attributes: { owner: 'Portal team' }, baseVersion: app.version });
    expect(res.status).toBe(202);
    expect(res.body).toMatchObject({ routed: true, status: 'in_review' });
    csId = res.body.changeSetId;
    const after = await find(huda, 'Beneficiary portal');
    expect(after.attributes.owner).not.toBe('Portal team');
    expect(after.version).toBe(app.version);
    const cs = (await huda.get(`/governance/change-sets/${csId}`)).body;
    expect(cs.source).toBe('user');
    expect(cs.items).toHaveLength(1);
    expect(cs.events.map((e: any) => e.transition)).toEqual(['submit']);
  });

  it('the author cannot approve their own change set (segregation of duties)', async () => {
    const cs = (await huda.get(`/governance/change-sets/${csId}`)).body;
    expect(cs.transitions.find((t: any) => t.key === 'approve')).toMatchObject({ allowed: false });
    const res = await huda.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve' });
    expect(res.status).toBe(403);
    expect(['role_not_allowed', 'segregation_of_duties']).toContain(res.body.code);
  });

  it('the denied attempt is recorded in the audit log', async () => {
    const log = await majed.get('/admin/audit?action=change_set.approve&result=denied');
    expect(log.body.total).toBeGreaterThanOrEqual(1);
  });

  it('a viewer and the auditor cannot decide', async () => {
    expect((await lina.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve' })).status).toBe(403);
    expect((await majed.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve' })).status).toBe(403);
  });

  it('eligible reviewers get a notification and see it in their review inbox', async () => {
    const n = await sara.get('/notifications?unread=true');
    expect(n.body.rows.some((x: any) => x.kind === 'approval_requested' && x.link.endsWith(csId))).toBe(true);
    const inbox = (await sara.get('/governance/inbox')).body;
    expect(inbox.awaitingMe.some((c: any) => c.id === csId)).toBe(true);
    expect((await huda.get('/governance/inbox')).body.awaitingMe.some((c: any) => c.id === csId)).toBe(false);
    const unread = (await sara.get('/notifications/unread-count')).body.unread;
    expect(unread).toBeGreaterThan(0);
    const one = n.body.rows.find((x: any) => x.link.endsWith(csId));
    expect((await sara.post(`/notifications/${one.id}/read`)).status).toBe(200);
    expect((await sara.get('/notifications/unread-count')).body.unread).toBe(unread - 1);
    expect((await sara.post('/notifications/read-all')).status).toBe(200);
    expect((await sara.get('/notifications/unread-count')).body.unread).toBe(0);
  });

  it('another reviewer approves and applies; the author is notified; the object changes with a version', async () => {
    expect((await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve', comment: 'ok' })).status).toBe(200);
    expect((await huda.get('/notifications?unread=true')).body.rows.some((x: any) => x.kind === 'change_set_approved')).toBe(true);
    const applied = await noura.post(`/governance/change-sets/${csId}/transition`, { transition: 'apply' });
    expect(applied.status).toBe(200);
    expect(applied.body.status).toBe('applied');
    const obj = await find(huda, 'Beneficiary portal');
    expect(obj.attributes.owner).toBe('Portal team');
    const detail = (await huda.get(`/repository/objects/${obj.id}`)).body;
    expect(detail.versions[0]).toMatchObject({ action: 'update', changeSetId: csId });
    expect(detail.versions.length).toBeGreaterThanOrEqual(2);
    const events = (await huda.get(`/governance/change-sets/${csId}`)).body.events;
    expect(events.map((e: any) => e.transition)).toEqual(['submit', 'approve', 'apply']);
    expect(events.every((e: any) => e.actorName)).toBe(true);
  });

  it('a final change set cannot be transitioned again', async () => {
    const res = await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('wrong_state');
  });
});

describe('change sets as one unit', () => {
  it('builds a draft with several items and references, submits and applies atomically', async () => {
    const cs = await noura.post('/governance/change-sets', { title: 'Add records system', description: 'Plan for the records system.' });
    const id = cs.body.id;
    const portal = await find(noura, 'Document registry');
    const i1 = await noura.post(`/governance/change-sets/${id}/items`, { op: 'create_object', payload: { typeKey: 'application_component', name: 'Case management', nameAr: 'إدارة القضايا', attributes: { owner: 'Legal', lifecycle: 'planned' } } });
    expect(i1.status).toBe(201);
    expect(i1.body.seq).toBe(1);
    const i2 = await noura.post(`/governance/change-sets/${id}/items`, { op: 'create_relationship', payload: { relation: 'flow', sourceId: portal.id, targetRef: 1 } });
    expect(i2.status).toBe(201);
    // invalid items are rejected when added
    const bad = await noura.post(`/governance/change-sets/${id}/items`, { op: 'create_relationship', payload: { relation: 'serving', sourceId: portal.id, targetRef: 1 } });
    expect(bad.status).toBe(400);
    expect((await noura.post(`/governance/change-sets/${id}/items`, { op: 'create_relationship', payload: { relation: 'flow', sourceId: portal.id, targetRef: 9 } })).status).toBe(400);
    // an item with dependents cannot be removed
    expect((await noura.del(`/governance/change-sets/${id}/items/${i1.body.id}`)).status).toBe(409);
    // others cannot edit my draft
    expect((await sara.post(`/governance/change-sets/${id}/items`, { op: 'delete_relationship', targetId: i2.body.id })).status).toBe(403);
    expect((await noura.post(`/governance/change-sets/${id}/transition`, { transition: 'submit' })).status).toBe(200);
    // no new items after submit
    expect((await noura.post(`/governance/change-sets/${id}/items`, { op: 'create_object', payload: { typeKey: 'goal', name: 'x' } })).status).toBe(409);
    expect((await sara.post(`/governance/change-sets/${id}/transition`, { transition: 'approve' })).status).toBe(200);
    expect((await admin.post(`/governance/change-sets/${id}/transition`, { transition: 'apply' })).status).toBe(200);
    const created = await find(admin, 'Case management');
    expect(created.attributes.owner).toBe('Legal');
    const rels = (await admin.get(`/repository/relationships?objectId=${created.id}`)).body;
    expect(rels).toHaveLength(1);
    expect(rels[0]).toMatchObject({ relation: 'flow', sourceName: 'Document registry', targetName: 'Case management' });
  });

  it('cannot submit an empty change set', async () => {
    const cs = await noura.post('/governance/change-sets', { title: 'Empty', description: 'Made by a test to check the flow.' });
    const res = await noura.post(`/governance/change-sets/${cs.body.id}/transition`, { transition: 'submit' });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('empty_change_set');
  });

  it('applying fails as a whole when an item no longer fits (version conflict) and nothing changes', async () => {
    const o = await find(admin, 'Fraud engine');
    const cs = await noura.post('/governance/change-sets', { title: 'Conflict', description: 'Made by a test to check the flow.' });
    const id = cs.body.id;
    await noura.post(`/governance/change-sets/${id}/items`, { op: 'create_object', payload: { typeKey: 'goal', name: 'Should not appear' } });
    await noura.post(`/governance/change-sets/${id}/items`, { op: 'update_object', targetId: o.id, payload: { attributes: { owner: 'Conflict owner' } } });
    await noura.post(`/governance/change-sets/${id}/transition`, { transition: 'submit' });
    await sara.post(`/governance/change-sets/${id}/transition`, { transition: 'approve' });
    // somebody else changes the same object first (the fraud engine is governed, so use the direct change path via a second change set)
    const cs2 = await noura.post('/governance/change-sets', { title: 'Earlier change', description: 'Made by a test to check the flow.' });
    await noura.post(`/governance/change-sets/${cs2.body.id}/items`, { op: 'update_object', targetId: o.id, payload: { attributes: { owner: 'First owner' } } });
    await noura.post(`/governance/change-sets/${cs2.body.id}/transition`, { transition: 'submit' });
    await sara.post(`/governance/change-sets/${cs2.body.id}/transition`, { transition: 'approve' });
    expect((await admin.post(`/governance/change-sets/${cs2.body.id}/transition`, { transition: 'apply' })).status).toBe(200);
    const res = await admin.post(`/governance/change-sets/${id}/transition`, { transition: 'apply' });
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('apply_failed');
    expect(res.body.params).toMatchObject({ seq: 2, reason: 'version_conflict' });
    expect((await admin.get('/repository/objects?q=Should%20not%20appear')).body.total).toBe(0);
    expect((await admin.get(`/governance/change-sets/${id}`)).body.status).toBe('approved');
  });

  it('rejecting needs a comment; returning sends it back to the author', async () => {
    const o = await find(admin, 'Orders gateway');
    const r = await huda.put(`/repository/objects/${o.id}`, { name: 'Orders gateway v2' });
    const id = r.body.changeSetId;
    expect((await sara.post(`/governance/change-sets/${id}/transition`, { transition: 'reject' })).body.code).toBe('comment_required');
    expect((await sara.post(`/governance/change-sets/${id}/transition`, { transition: 'return', comment: 'Please add a reason' })).status).toBe(200);
    const cs = (await huda.get(`/governance/change-sets/${id}`)).body;
    expect(cs.status).toBe('draft');
    expect((await huda.get('/notifications')).body.rows.some((x: any) => x.kind === 'change_set_returned')).toBe(true);
    expect((await huda.post(`/governance/change-sets/${id}/transition`, { transition: 'withdraw' })).status).toBe(200);
    expect((await huda.get(`/governance/change-sets/${id}`)).body.status).toBe('withdrawn');
  });

  it('lists and filters change sets with their source', async () => {
    const all = await admin.get('/governance/change-sets');
    expect(all.body.total).toBeGreaterThan(5);
    const applied = await admin.get('/governance/change-sets?status=applied');
    expect(applied.body.rows.every((c: any) => c.status === 'applied')).toBe(true);
    const mine = await huda.get('/governance/change-sets?mine=true');
    expect(mine.body.rows.every((c: any) => c.authorUsername === 'huda.alghamdi')).toBe(true);
    expect((await admin.get('/governance/change-sets?source=questionnaire')).status).toBe(200);
  });
});

describe('workflow engine', () => {
  it('lists the ready-made templates as auditable state machines', async () => {
    const w = (await admin.get('/governance/workflows')).body;
    expect(w).toHaveLength(4);
    const two = w.find((x: any) => x.key === 'two_stage');
    expect(two.states.map((s: any) => s.key)).toEqual(['draft', 'review_1', 'review_2', 'approved', 'applied', 'rejected', 'withdrawn']);
    expect(w.find((x: any) => x.key === 'standard_change').isDefault).toBe(true);
  });

  it('two-stage approval needs two different reviewers, then apply', async () => {
    expect((await admin.put('/governance/policy', { workflowKey: 'two_stage' })).status).toBe(200);
    try {
      const o = await find(admin, 'Payment hub');
      const r = await huda.put(`/repository/objects/${o.id}`, { attributes: { version: '3.2' } });
      const id = r.body.changeSetId;
      expect((await huda.get(`/governance/change-sets/${id}`)).body.status).toBe('review_1');
      expect((await sara.post(`/governance/change-sets/${id}/transition`, { transition: 'approve_1' })).status).toBe(200);
      expect((await huda.get(`/governance/change-sets/${id}`)).body.status).toBe('review_2');
      const same = await sara.post(`/governance/change-sets/${id}/transition`, { transition: 'approve_2' });
      expect(same.status).toBe(403);
      expect(same.body.code).toBe('segregation_of_duties');
      expect((await noura.post(`/governance/change-sets/${id}/transition`, { transition: 'approve_2' })).status).toBe(200);
      expect((await admin.post(`/governance/change-sets/${id}/transition`, { transition: 'apply' })).status).toBe(200);
      expect((await find(admin, 'Payment hub')).attributes.version).toBe('3.2');
    } finally {
      await admin.put('/governance/policy', { workflowKey: 'standard_change' });
    }
  });

  it('fast-track applies on approval', async () => {
    await admin.put('/governance/policy', { workflowKey: 'fast_track' });
    try {
      const o = await find(admin, 'Document registry');
      const r = await huda.put(`/repository/objects/${o.id}`, { attributes: { criticality: 'medium' } });
      const id = r.body.changeSetId;
      expect((await sara.post(`/governance/change-sets/${id}/transition`, { transition: 'approve' })).body.status).toBe('applied');
      expect((await find(admin, 'Document registry')).attributes.criticality).toBe('medium');
    } finally {
      await admin.put('/governance/policy', { workflowKey: 'standard_change' });
    }
  });

  it('the default workflow cannot be disabled; another can', async () => {
    expect((await admin.put('/governance/workflows/standard_change', { enabled: false })).status).toBe(409);
    expect((await admin.put('/governance/workflows/retirement', { enabled: false })).status).toBe(200);
    expect((await admin.put('/governance/policy', { workflowKey: 'retirement' })).status).toBe(400);
    expect((await admin.put('/governance/workflows/retirement', { enabled: true })).status).toBe(200);
  });

  it('with self approval allowed by policy an author may approve (and it is recorded)', async () => {
    await admin.put('/governance/policy', { allowSelfApproval: true });
    try {
      const o = await find(admin, 'Orders gateway');
      const r = await sara.put(`/repository/objects/${o.id}`, { attributes: { criticality: 'high' } });
      expect((await sara.post(`/governance/change-sets/${r.body.changeSetId}/transition`, { transition: 'approve' })).status).toBe(200);
    } finally {
      await admin.put('/governance/policy', { allowSelfApproval: false });
    }
  });

  it('ungoverned types change directly, with a version and an audit entry', async () => {
    const r = await huda.post('/repository/objects', { typeKey: 'goal', name: 'Direct goal' });
    expect(r.status).toBe(201);
    expect(r.body.routed).toBe(false);
    const u = await huda.put(`/repository/objects/${r.body.id}`, { description: 'changed' });
    expect(u.status).toBe(200);
    const d = (await huda.get(`/repository/objects/${r.body.id}`)).body;
    expect(d.version).toBe(2);
    expect(d.versions).toHaveLength(2);
    expect((await majed.get(`/admin/audit?q=${r.body.id}`)).body.total).toBeGreaterThanOrEqual(2);
    const del = await huda.del(`/repository/objects/${r.body.id}`);
    expect(del.status).toBe(200);
    expect((await huda.get(`/repository/objects/${r.body.id}`)).status).toBe(404);
  });

  it('when the policy governs everything, even goals are routed', async () => {
    await admin.put('/governance/policy', { governedTypes: ['*'] });
    try {
      const r = await huda.post('/repository/objects', { typeKey: 'goal', name: 'Routed goal' });
      expect(r.status).toBe(202);
      expect((await admin.get('/repository/objects?q=Routed%20goal')).body.total).toBe(0);
    } finally {
      await admin.put('/governance/policy', { governedTypes: ['application_component'] });
    }
  });

  it('an edit can be added to a chosen draft change set instead of being routed alone', async () => {
    const cs = await huda.post('/governance/change-sets', { title: 'My batch', description: 'Made by a test to check the flow.' });
    const o = await find(admin, 'Fraud engine');
    const r = await huda.put(`/repository/objects/${o.id}`, { attributes: { criticality: 'low' }, changeSetId: cs.body.id });
    expect(r.status).toBe(202);
    expect(r.body).toMatchObject({ routed: true, changeSetId: cs.body.id, seq: 1 });
    expect((await huda.get(`/governance/change-sets/${cs.body.id}`)).body.status).toBe('draft');
  });
});

describe('deleting a change set', () => {
  it('lets its author delete it for good, takes its items and events with it, and never gives its number again', async () => {
    const cs = await noura.post('/governance/change-sets', { title: 'Not needed any more', description: 'Made by a test and deleted by its author.' });
    expect(cs.status).toBe(201);
    const number = (await noura.get(`/governance/change-sets/${cs.body.id}`)).body.number;
    expect(number).toBeGreaterThan(0);
    // somebody else cannot, a viewer cannot
    expect((await sara.del(`/governance/change-sets/${cs.body.id}`)).status).toBe(403);
    expect((await lina.del(`/governance/change-sets/${cs.body.id}`)).status).toBe(403);
    const res = await noura.del(`/governance/change-sets/${cs.body.id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ ok: true, number, deleted: 1 });
    expect((await noura.get(`/governance/change-sets/${cs.body.id}`)).status).toBe(404);
    expect((await noura.del(`/governance/change-sets/${cs.body.id}`)).status).toBe(404);
    const log = (await admin.get('/admin/audit?action=change_set.deleted')).body;
    expect(JSON.stringify(log)).toContain('Not needed any more');
    const next = await noura.post('/governance/change-sets', { title: 'The next one', description: 'Made after the deleted one.' });
    expect((await noura.get(`/governance/change-sets/${next.body.id}`)).body.number).toBeGreaterThan(number);
  });

  it('lets the administrator delete the change set of somebody else, even one waiting for review', async () => {
    const cs = await noura.post('/governance/change-sets', { title: 'Waiting for review', description: 'Made by a test and deleted by the administrator.' });
    const added = await noura.post(`/governance/change-sets/${cs.body.id}/items`, { op: 'create_object', payload: { typeKey: 'application_component', name: 'Waiting App', nameAr: 'تطبيق', description: 'An application made only to wait for review.' } });
    expect([200, 201]).toContain(added.status);
    expect((await noura.post(`/governance/change-sets/${cs.body.id}/transition`, { transition: 'submit' })).status).toBe(200);
    expect((await admin.del(`/governance/change-sets/${cs.body.id}`)).status).toBe(200);
    expect((await admin.get(`/governance/change-sets/${cs.body.id}`)).status).toBe(404);
    // nothing of it reached the repository
    expect(await find(admin, 'Waiting App')).toBeUndefined();
  });
});
