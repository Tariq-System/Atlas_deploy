import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client; // theeb: administrator, reviews
let reviewer: Client; // sara: architect, reviews
let author: Client; // huda: contributor, writes decisions
let other: Client; // yousef: contributor
let viewer: Client;
let elementId: string;

const payload = (over: Record<string, unknown> = {}) => ({
  title: 'Keep the platform a modular monolith',
  context: 'One team owns the platform and releases it together, so distributed services add cost without a driver.',
  options: [
    { name: 'Modular monolith', description: 'One deployable unit with clear internal modules', consequences: 'Simple operations', scores: [5, 4, 3] },
    { name: 'Microservices', description: 'Independent services per domain', consequences: 'More moving parts', scores: [2, 3, 5] },
  ],
  decision: 'Build the platform as a modular monolith.',
  rationale: 'One team and one release cycle with no independent scaling need, so the extra operating cost of services is not justified.',
  consequences: 'Simpler operations; scaling a part independently later needs a split.',
  tradeoffs: 'We give up independent scaling and accept a later split cost.',
  characteristics: ['maintainability', 'cost'],
  structural: true,
  criteria: [
    { name: 'Operability', weight: 0.4 },
    { name: 'Cost', weight: 0.3 },
    { name: 'Scalability', weight: 0.3 },
  ],
  admPhase: 'D',
  revisitDate: '2099-01-01',
  elementIds: [elementId],
  ...over,
});

/** Create a decision as the author and take it to the review stage. */
async function submitted(over: Record<string, unknown> = {}) {
  const c = await author.post('/decisions', payload(over));
  expect(c.status).toBe(201);
  const s = await author.post(`/decisions/${c.body.id}/submit`, {});
  expect(s.status, JSON.stringify(s.body)).toBe(201);
  return c.body.id as string;
}

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  reviewer = await h.login('sara.almutairi');
  author = await h.login('huda.alghamdi');
  other = await h.login('yousef.alshehri');
  viewer = await h.login('lina.alqasim');
  const objs = (await admin.get('/repository/objects?limit=5')).body;
  elementId = (objs.rows ?? objs.items)[0].id;
});
afterAll(async () => {
  await h?.close();
});

describe('architecture decisions', () => {
  it('lets a contributor draft a decision but not a viewer', async () => {
    const c = await author.post('/decisions', payload());
    expect(c.status).toBe(201);
    expect(c.body.code).toBe('ADR-0001');
    expect(c.body.status).toBe('draft');
    expect(c.body.elements).toHaveLength(1);
    expect((await viewer.post('/decisions', payload())).status).toBe(403);
    expect((await viewer.get('/decisions')).status).toBe(200); // everyone can read
  });

  it('refuses to submit an incomplete decision, naming the rules (VR-003, VR-005, VR-012)', async () => {
    const one = await author.post('/decisions', payload({ options: [{ name: 'Only one', description: 'The only option here', scores: [3, 3, 3] }], tradeoffs: '' }));
    const r = await author.post(`/decisions/${one.body.id}/submit`, {});
    expect(r.status).toBe(400);
    expect(r.body.code).toBe('decision_incomplete');
    const codes = r.body.params.violations.map((v: any) => v.code);
    expect(codes).toContain('decision_options_missing');
    expect(codes).toContain('decision_tradeoffs_missing');

    const bare = await author.post('/decisions', payload({ criteria: [], options: payload().options.map((o) => ({ ...o, scores: [] })) }));
    const r2 = await author.post(`/decisions/${bare.body.id}/submit`, {});
    expect(r2.body.params.violations.map((v: any) => v.code)).toContain('decision_structural_needs_analysis');

    const bad = await author.post('/decisions', payload({ criteria: [{ name: 'A', weight: 0.5 }, { name: 'B', weight: 0.2 }, { name: 'C', weight: 0.2 }] }));
    const r3 = await author.post(`/decisions/${bad.body.id}/submit`, {});
    expect(r3.body.params.violations.map((v: any) => v.code)).toContain('decision_weights_invalid');
  });

  it('needs two approvals for a structural decision, and never from its author (VR-007, VR-015)', async () => {
    const id = await submitted();
    expect((await author.post(`/decisions/${id}/approve`, {})).status).toBe(403); // a contributor is not a reviewer
    const first = await reviewer.post(`/decisions/${id}/approve`, { note: 'Fits the target architecture.' });
    expect(first.status).toBe(201);
    expect(first.body.pending).toBe(true);
    expect(first.body.status).toBe('in_review');
    expect((await reviewer.post(`/decisions/${id}/approve`, {})).status).toBe(409); // the same person twice
    const second = await admin.post(`/decisions/${id}/approve`, {});
    expect(second.body.pending).toBe(false);
    expect(second.body.status).toBe('approved');
    expect(second.body.approvals).toHaveLength(2);
  });

  it('stops an author who is also a reviewer from approving their own decision', async () => {
    const c = await admin.post('/decisions', payload({ structural: false, criteria: [], options: payload().options.map((o) => ({ ...o, scores: undefined })) }));
    expect(c.status).toBe(201);
    expect((await admin.post(`/decisions/${c.body.id}/submit`, {})).status).toBe(201);
    const self = await admin.post(`/decisions/${c.body.id}/approve`, {});
    expect(self.status).toBe(403);
    expect(self.body.code).toBe('decision_self_approval');
    const ok = await reviewer.post(`/decisions/${c.body.id}/approve`, {});
    expect(ok.body.status).toBe('approved'); // a non-structural decision needs one approval
  });

  it('returns and rejects only with a written reason, and a return clears the approvals', async () => {
    const id = await submitted();
    await reviewer.post(`/decisions/${id}/approve`, {});
    expect((await admin.post(`/decisions/${id}/return`, { note: 'short' })).status).toBe(400);
    const back = await admin.post(`/decisions/${id}/return`, { note: 'Please compare a third option as well.' });
    expect(back.body.status).toBe('draft');
    expect(back.body.approvals).toHaveLength(0);
    await author.post(`/decisions/${id}/submit`, {});
    expect((await admin.post(`/decisions/${id}/reject`, {})).status).toBe(400);
    const rej = await admin.post(`/decisions/${id}/reject`, { note: 'The driver for the change is not established.' });
    expect(rej.body.status).toBe('rejected');
    expect((await admin.post(`/decisions/${id}/approve`, {})).status).toBe(409); // final
  });

  it('takes an approved decision to implemented and verified with evidence', async () => {
    const id = await submitted({ structural: false });
    await reviewer.post(`/decisions/${id}/approve`, {});
    expect((await author.post(`/decisions/${id}/implement`, {})).status).toBe(400);
    const done = await author.post(`/decisions/${id}/implement`, { note: 'Merged in release 1.4, change set 12.' });
    expect(done.body.status).toBe('implemented');
    expect((await author.post(`/decisions/${id}/verify`, { note: 'Reviewed the deployed result.' })).status).toBe(403); // verification is a review step
    const ver = await admin.post(`/decisions/${id}/verify`, { note: 'Deployment checked against the decision.' });
    expect(ver.body.status).toBe('verified');
    expect(ver.body.events.map((e: any) => e.action)).toEqual(['create', 'submit', 'approve', 'implement', 'verify']);
  });

  it('supersedes in both directions without deleting anything, and refuses a loop', async () => {
    const a = await submitted({ structural: false });
    await reviewer.post(`/decisions/${a}/approve`, {});
    const b = await submitted({ structural: false, title: 'Split the reporting service' });
    await reviewer.post(`/decisions/${b}/approve`, {});
    const old = await author.post(`/decisions/${a}/supersede`, { by: b });
    expect(old.status).toBe(201);
    expect(old.body.status).toBe('superseded');
    expect(old.body.replacedBy.id).toBe(b);
    const newer = (await author.get(`/decisions/${b}`)).body;
    expect(newer.supersedes.map((x: any) => x.id)).toEqual([a]);
    expect((await author.post(`/decisions/${b}/supersede`, { by: a })).status).toBe(409); // a is superseded, cannot replace b
    expect((await author.post(`/decisions/${a}/supersede`, { by: b })).status).toBe(409); // already superseded
  });

  it('keeps an element that has a decision from being deleted (VR-002)', async () => {
    const del = await admin.del(`/repository/objects/${elementId}`);
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('object_has_decisions');
  });

  it('only edits a draft, and only by its author or an administrator', async () => {
    const c = await author.post('/decisions', payload());
    expect((await other.put(`/decisions/${c.body.id}`, { title: 'Changed by someone else' })).status).toBe(403);
    const ok = await author.put(`/decisions/${c.body.id}`, { title: 'Changed by the author' });
    expect(ok.body.title).toBe('Changed by the author');
    await author.post(`/decisions/${c.body.id}/submit`, {});
    expect((await author.put(`/decisions/${c.body.id}`, { title: 'Too late' })).status).toBe(409);
  });

  it('shows the sensitivity of the ranking and exports the ADR as Markdown', async () => {
    const id = await submitted({ structural: false });
    const d = (await author.get(`/decisions/${id}`)).body;
    expect(d.sensitivity.winner).toBe(0);
    expect(typeof d.sensitivity.margin).toBe('number');
    const md = await author.get(`/decisions/${id}/export`);
    expect(md.status).toBe(200);
    expect(String(md.body)).toContain('## Trade-offs');
    expect(String(md.body)).toContain(d.code);
  });

  it('lists the decisions whose review date has passed (REQ-AD-008)', async () => {
    const id = await submitted({ structural: false, revisitDate: '2020-01-01' });
    await reviewer.post(`/decisions/${id}/approve`, {});
    const due = (await author.get('/decisions?filter=due')).body;
    expect(due.rows.some((r: any) => r.id === id && r.revisitDue)).toBe(true);
    expect((await author.get('/decisions/stats')).body.due).toBeGreaterThanOrEqual(1);
  });
});
