import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;
let architect: Client;
let author: Client;

beforeAll(async () => {
  h = await startHarness({ structureEditors: null });
  admin = await h.login('theeb.alqahtani');
  architect = await h.login('sara.almutairi');
  author = await h.login('noura.alshammari');
});
afterAll(async () => {
  await h?.close();
});

const find = (list: any[], key: string) => list.find((w) => w.key === key);

describe('the workflow editor', () => {
  it('lists the ready-made workflows as published version 1', async () => {
    const list = (await admin.get('/governance/workflows')).body;
    const std = find(list, 'standard_change');
    expect(std.version).toBe(1);
    expect(std.status).toBe('published');
    expect(std.draft).toBeNull();
  });

  it('makes a new workflow as a draft copy, which nobody runs until it is published', async () => {
    const res = await admin.post('/governance/workflows', { key: 'board_review', en: 'Board review', ar: 'مراجعة المجلس', from: 'two_stage' });
    expect(res.status).toBe(201);
    expect(res.body.published).toBeNull();
    expect(res.body.draft.version).toBe(1);
    expect(res.body.draft.definition.states.length).toBeGreaterThan(5);
    expect(res.body.draft.findings.filter((f: any) => f.level === 'error')).toEqual([]);
    // a draft cannot be chosen as the default workflow
    expect((await admin.put('/governance/policy', { workflowKey: 'board_review' })).status).toBe(400);
    // the key is not reused, and must be well formed
    expect((await admin.post('/governance/workflows', { key: 'board_review' })).status).toBe(409);
    expect((await admin.post('/governance/workflows', { key: 'Bad Key' })).status).toBe(400);
  });

  it('refuses to publish a draft that cannot run, and says what is wrong', async () => {
    const d = (await admin.get('/governance/workflows/board_review')).body.draft.definition;
    d.states.push({ key: 'island', en: 'Island', ar: 'جزيرة' });
    d.transitions.push({ key: 'shortcut', from: ['review_1'], to: 'applied', action: 'apply', en: 'Shortcut', ar: 'اختصار', roles: ['administrator'] });
    const saved = await admin.put('/governance/workflows/board_review/draft', { definition: d });
    expect(saved.status).toBe(200);
    const codes = saved.body.draft.findings.map((f: any) => f.code);
    expect(codes).toContain('state_unreachable');
    expect(codes).toContain('approval_bypass');
    const pub = await admin.post('/governance/workflows/board_review/publish');
    expect(pub.status).toBe(400);
    expect(pub.body.code).toBe('workflow_invalid');
    expect(pub.body.params.errors).toBeGreaterThan(0);
  });

  it('publishes a valid draft, then the workflow can be the default and runs a change set', async () => {
    const d = (await admin.get('/governance/workflows/board_review')).body.draft.definition;
    d.states = d.states.filter((s: any) => s.key !== 'island');
    d.transitions = d.transitions.filter((t: any) => t.key !== 'shortcut');
    d.states.find((s: any) => s.key === 'review_1').ar = 'مراجعة اللجنة';
    expect((await admin.put('/governance/workflows/board_review/draft', { definition: d })).status).toBe(200);
    const pub = await admin.post('/governance/workflows/board_review/publish');
    expect(pub.status).toBe(200);
    expect(pub.body.published.version).toBe(1);
    expect(pub.body.draft).toBeNull();
    expect(pub.body.enabled).toBe(true);
    expect((await admin.put('/governance/policy', { workflowKey: 'board_review' })).status).toBe(200);
    const made = (await author.post('/governance/change-sets', { title: 'A change on the board workflow', description: 'A change set that runs on the new workflow.' })).body;
    const cs = (await admin.get(`/governance/change-sets/${made.id}`)).body;
    expect(cs.workflowKey).toBe('board_review');
    // restore the standard one for the tests that follow
    expect((await admin.put('/governance/policy', { workflowKey: 'standard_change' })).status).toBe(200);
  });

  it('never edits a published workflow in place: a new draft version is made, and running change sets keep their version', async () => {
    const send = async (title: string) => {
      const cs = (await author.post('/governance/change-sets', { title, description: `The change set ${title}, for the version test.` })).body;
      expect((await author.post(`/governance/change-sets/${cs.id}/items`, { op: 'create_object', payload: { typeKey: 'application_component', name: title, nameAr: `${title} ع`, description: `The element ${title}.` } })).status).toBe(201);
      expect((await author.post(`/governance/change-sets/${cs.id}/transition`, { transition: 'submit' })).status).toBe(200);
      return cs.id as string;
    };
    // one change set is sent for review while version 1 is published
    const oldId = await send('Began on version one');
    const v = await admin.post('/governance/workflows/standard_change/versions');
    expect(v.status).toBe(201);
    expect(v.body.draft.version).toBe(2);
    expect(v.body.published.version).toBe(1);
    // only one draft at a time
    expect((await admin.post('/governance/workflows/standard_change/versions')).status).toBe(409);
    // version 2 asks for a comment on every approval
    const d = v.body.draft.definition;
    d.transitions.find((t: any) => t.action === 'approve').needsComment = true;
    expect((await admin.put('/governance/workflows/standard_change/draft', { definition: d })).status).toBe(200);
    const pub = await admin.post('/governance/workflows/standard_change/publish');
    expect(pub.body.published.version).toBe(2);
    expect(pub.body.versions.map((x: any) => [x.version, x.status])).toEqual([[2, 'published'], [1, 'superseded']]);
    // a change set sent after that follows version 2: approving it without a comment is refused
    const newId = await send('Began on version two');
    expect((await architect.post(`/governance/change-sets/${newId}/transition`, { transition: 'approve' })).status).toBe(400);
    expect((await architect.post(`/governance/change-sets/${newId}/transition`, { transition: 'approve', comment: 'Reviewed.' })).status).toBe(200);
    // the one that began on version 1 is not held to the new rule
    expect((await architect.post(`/governance/change-sets/${oldId}/transition`, { transition: 'approve' })).status).toBe(200);
  });

  it('discards a draft, and leaves the published workflow alone', async () => {
    const v = await admin.post('/governance/workflows/fast_track/versions');
    expect(v.body.draft.version).toBe(2);
    expect((await admin.del('/governance/workflows/fast_track/draft')).status).toBe(200);
    const after = (await admin.get('/governance/workflows/fast_track')).body;
    expect(after.draft).toBeNull();
    expect(after.published.version).toBe(1);
    expect((await admin.del('/governance/workflows/fast_track/draft')).status).toBe(404);
  });

  it('is for the people who manage workflows only', async () => {
    expect((await architect.post('/governance/workflows', { key: 'nope_flow' })).status).toBe(403);
    expect((await architect.post('/governance/workflows/standard_change/versions')).status).toBe(403);
    expect((await architect.get('/governance/workflows/standard_change')).status).toBe(200);
  });

  it('keeps the audit trail of every step', async () => {
    const log = (await admin.get('/admin/audit?limit=200')).body;
    const actions = (log.rows as any[]).map((r) => r.action);
    for (const a of ['workflow.created', 'workflow.draft_saved', 'workflow.published', 'workflow.version_created', 'workflow.draft_discarded']) expect(actions).toContain(a);
  });
});
