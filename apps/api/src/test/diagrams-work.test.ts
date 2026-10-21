import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;
let sara: Client;
let noura: Client;
let huda: Client;
let lina: Client;
let ids: Record<string, string> = {};

const find = async (c: Client, q: string) => (await c.get(`/repository/objects?q=${encodeURIComponent(q)}`)).body.rows[0];

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  sara = await h.login('sara.almutairi');
  noura = await h.login('noura.alshammari');
  huda = await h.login('huda.alghamdi');
  lina = await h.login('lina.alqasim');
  for (const n of ['Billing core system', 'Payment hub', 'Fraud engine', 'Beneficiary portal', 'Orders gateway']) ids[n] = (await find(admin, n)).id;
});
afterAll(async () => {
  await h?.close();
});

describe('diagrams', () => {
  let id: string;

  it('lists the seeded diagrams', async () => {
    const list = (await lina.get('/diagrams')).body;
    expect(list.map((d: any) => d.name)).toEqual(expect.arrayContaining(['Billing landscape', 'Invoice to technology']));
  });

  it('creates a diagram from objects: nodes are laid out automatically and existing relationships are drawn', async () => {
    const res = await noura.post('/diagrams', { name: 'Payments view', viewpointKey: 'application_cooperation', objectIds: [ids['Billing core system'], ids['Payment hub'], ids['Beneficiary portal'], ids['Orders gateway']] });
    expect(res.status).toBe(201);
    id = res.body.id;
    const d = (await noura.get(`/diagrams/${id}`)).body;
    expect(d.nodes).toHaveLength(4);
    expect(d.edges.length).toBeGreaterThanOrEqual(2);
    expect(d.edges.every((e: any) => e.state === 'saved' && e.relationshipId)).toBe(true);
    const positions = new Set(d.nodes.map((n: any) => `${n.x},${n.y}`));
    expect(positions.size).toBe(4); // no two nodes on the same spot
  });

  it('a viewer can open but not change diagrams', async () => {
    expect((await lina.get(`/diagrams/${id}`)).status).toBe(200);
    expect((await lina.put(`/diagrams/${id}`, { name: 'x' })).status).toBe(403);
    expect((await lina.post('/diagrams', { name: 'x' })).status).toBe(403);
  });

  it('auto-layout returns positions top to bottom for connected nodes', async () => {
    const r = (await noura.post(`/diagrams/${id}/layout`, {})).body.positions;
    expect(Object.keys(r)).toHaveLength(4);
    expect(r[ids['Orders gateway']].y).toBeLessThan(r[ids['Billing core system']].y);
    const lr = (await noura.post(`/diagrams/${id}/layout`, { direction: 'LR' })).body.positions;
    expect(lr[ids['Orders gateway']].x).toBeLessThan(lr[ids['Billing core system']].x);
  });

  it('saving creates a new version; history lists versions; restore makes a new version', async () => {
    const d = (await noura.get(`/diagrams/${id}`)).body;
    const moved = d.nodes.map((n: any) => ({ objectId: n.objectId, x: n.x + 40, y: n.y + 40 }));
    const edges = d.edges.map((e: any) => ({ relation: e.relation, sourceId: e.sourceId, targetId: e.targetId }));
    const save = await noura.put(`/diagrams/${id}`, { content: { nodes: moved, edges }, expectedVersion: d.version, note: 'moved' });
    expect(save.status).toBe(200);
    expect(save.body.version).toBe(2);
    // a stale save is refused
    expect((await noura.put(`/diagrams/${id}`, { content: { nodes: moved, edges }, expectedVersion: 1 })).status).toBe(409);
    const versions = (await noura.get(`/diagrams/${id}/versions`)).body;
    expect(versions.map((v: any) => v.version)).toEqual([2, 1]);
    expect(versions[0].note).toBe('moved');
    const restored = await noura.post(`/diagrams/${id}/restore/1`);
    expect(restored.body.version).toBe(3);
    const now = (await noura.get(`/diagrams/${id}`)).body;
    expect(now.nodes[0].x).toBe(d.nodes[0].x);
    expect((await noura.get(`/diagrams/${id}/versions`)).body).toHaveLength(3);
  });

  it('a relationship drawn on the canvas is validated before it is created', async () => {
    const check = await noura.post('/metamodel/validate-relationship', { relation: 'serving', sourceId: ids['Payment hub'], targetId: ids['Fraud engine'] });
    expect(check.body.ok).toBe(false); // application component -> application component is not "serving" in the metamodel
    expect(check.body.suggestions ?? []).toContain('flow');
    const ok = await noura.post('/metamodel/validate-relationship', { relation: 'flow', sourceId: ids['Orders gateway'], targetId: ids['Fraud engine'] });
    expect(ok.body.ok).toBe(true);
  });

  it('a governed connection drawn on the canvas appears as a pending (dashed) edge until approved', async () => {
    const d0 = (await noura.get(`/diagrams/${id}`)).body;
    const nodes = [...d0.nodes.map((n: any) => ({ objectId: n.objectId, x: n.x, y: n.y })), { objectId: ids['Fraud engine'], x: 400, y: 300 }];
    const rel = await noura.post('/repository/relationships', { relation: 'flow', sourceId: ids['Orders gateway'], targetId: ids['Fraud engine'] });
    expect(rel.status).toBe(202);
    const edges = [...d0.edges.map((e: any) => ({ relation: e.relation, sourceId: e.sourceId, targetId: e.targetId })), { relation: 'flow', sourceId: ids['Orders gateway'], targetId: ids['Fraud engine'] }];
    expect((await noura.put(`/diagrams/${id}`, { content: { nodes, edges } })).status).toBe(200);
    let d = (await noura.get(`/diagrams/${id}`)).body;
    const pending = d.edges.find((e: any) => e.targetId === ids['Fraud engine']);
    expect(pending).toMatchObject({ state: 'pending', changeSetId: rel.body.changeSetId });
    // approve and apply: the edge becomes a saved relationship
    await sara.post(`/governance/change-sets/${rel.body.changeSetId}/transition`, { transition: 'approve' });
    await admin.post(`/governance/change-sets/${rel.body.changeSetId}/transition`, { transition: 'apply' });
    d = (await noura.get(`/diagrams/${id}`)).body;
    expect(d.edges.find((e: any) => e.targetId === ids['Fraud engine'])).toMatchObject({ state: 'saved' });
  });

  it('exports SVG (English and Arabic) and JSON, and the export is audited', async () => {
    const svg = await fetch(`${h.url}/diagrams/${id}/export?format=svg&lang=en`, { headers: { authorization: `Bearer ${noura.token}` } });
    expect(svg.headers.get('content-type')).toContain('image/svg+xml');
    const text = await svg.text();
    expect(text).toContain('<svg');
    expect(text).toContain('Billing core system');
    const ar = await (await fetch(`${h.url}/diagrams/${id}/export?format=svg&lang=ar`, { headers: { authorization: `Bearer ${noura.token}` } })).text();
    expect(ar).toContain('نظام الفوترة الأساسي');
    expect(ar).toContain('direction="rtl"');
    const json: any = await (await fetch(`${h.url}/diagrams/${id}/export?format=json`, { headers: { authorization: `Bearer ${noura.token}` } })).json();
    expect(json.nodes.length).toBe(5);
    expect((await admin.get('/admin/audit?action=diagram.exported')).body.total).toBeGreaterThanOrEqual(3);
  });

  it('objects deleted from the repository disappear from diagrams; deleting a diagram works', async () => {
    const o = await noura.post('/repository/objects', { typeKey: 'goal', name: 'Temp goal' });
    const d = (await noura.get(`/diagrams/${id}`)).body;
    const nodes = [...d.nodes.map((n: any) => ({ objectId: n.objectId, x: n.x, y: n.y })), { objectId: o.body.id, x: 0, y: 500 }];
    await noura.put(`/diagrams/${id}`, { content: { nodes, edges: [] } });
    expect((await noura.get(`/diagrams/${id}`)).body.nodes).toHaveLength(6);
    await noura.del(`/repository/objects/${o.body.id}`);
    expect((await noura.get(`/diagrams/${id}`)).body.nodes).toHaveLength(5);
    // unknown objects cannot be placed
    expect((await noura.put(`/diagrams/${id}`, { content: { nodes: [{ objectId: '00000000-0000-0000-0000-000000000000', x: 0, y: 0 }], edges: [] } })).status).toBe(404);
    expect((await noura.del(`/diagrams/${id}`)).status).toBe(200);
    expect((await noura.get(`/diagrams/${id}`)).status).toBe(404);
  });
});

describe('tasks', () => {
  let taskId: string;
  it('creates, assigns, notifies and completes a task', async () => {
    const users = (await sara.get('/directory/users')).body;
    const hudaId = users.find((u: any) => u.username === 'huda.alghamdi').id;
    const t = await sara.post('/tasks', { title: 'Confirm costs', description: 'Check annual cost values', assigneeId: hudaId, dueDate: '2026-12-01' });
    expect(t.status).toBe(201);
    taskId = t.body.id;
    expect((await huda.get('/notifications?unread=true')).body.rows.some((n: any) => n.kind === 'task_assigned')).toBe(true);
    const mine = (await huda.get('/tasks')).body;
    expect(mine.rows.some((x: any) => x.id === taskId && x.status === 'open')).toBe(true);
    expect((await huda.patch(`/tasks/${taskId}`, { status: 'done' })).status).toBe(200);
    expect((await huda.get('/tasks?status=done')).body.rows.some((x: any) => x.id === taskId && x.completedAt)).toBe(true);
  });

  it('the assignee cannot reassign or retitle; others cannot see or touch it', async () => {
    const users = (await sara.get('/directory/users')).body;
    const t = await sara.post('/tasks', { title: 'Another', assigneeId: users.find((u: any) => u.username === 'huda.alghamdi').id });
    expect((await huda.patch(`/tasks/${t.body.id}`, { title: 'Renamed' })).status).toBe(403);
    expect((await noura.patch(`/tasks/${t.body.id}`, { status: 'done' })).status).toBe(200); // architects may manage tasks
    expect((await lina.patch(`/tasks/${t.body.id}`, { status: 'open' })).status).toBe(403);
    expect((await lina.post('/tasks', { title: 'viewer task' })).status).toBe(403);
    expect((await huda.get('/tasks?scope=all')).status).toBe(403);
    expect((await sara.get('/tasks?scope=all')).status).toBe(200);
  });

  it('a contributor cannot assign tasks to others', async () => {
    const users = (await sara.get('/directory/users')).body;
    const res = await huda.post('/tasks', { title: 'x', assigneeId: users.find((u: any) => u.username === 'sara.almutairi').id });
    expect(res.status).toBe(403);
  });
});

describe('questionnaires (data quality checks)', () => {
  let qid: string;
  it('the seeded questionnaire lists applications with missing values and its completeness', async () => {
    const list = (await huda.get('/questionnaires')).body;
    const seeded = list.find((q: any) => q.title === 'Application ownership check');
    expect(seeded.total).toBeGreaterThan(0);
    const d = (await huda.get(`/questionnaires/${seeded.id}`)).body;
    expect(d.quality.percent).toBeLessThan(100);
    expect(d.mine).toBeGreaterThan(0);
  });

  it('an architect creates a questionnaire; the assignee answers; answers become a change set for review', async () => {
    const users = (await sara.get('/directory/users')).body;
    const hudaId = users.find((u: any) => u.username === 'huda.alghamdi').id;
    const created = await sara.post('/questionnaires', { title: 'Vendor check', targetType: 'application_component', attributeKeys: ['vendor'], assigneeId: hudaId });
    expect(created.status).toBe(201);
    qid = created.body.id;
    expect(created.body.assignments).toBeGreaterThan(0);
    expect((await huda.post('/questionnaires', { title: 'x', targetType: 'application_component', attributeKeys: ['vendor'], assigneeId: hudaId })).status).toBe(403);
    expect((await sara.post('/questionnaires', { title: 'x', targetType: 'application_component', attributeKeys: ['nope'], assigneeId: hudaId })).status).toBe(400);

    const d = (await huda.get(`/questionnaires/${qid}`)).body;
    const before = d.quality.percent;
    const answers = d.assignments.map((a: any) => ({ assignmentId: a.id, values: { vendor: 'Acme' } }));
    expect((await lina.post(`/questionnaires/${qid}/respond`, { answers })).status).toBe(403);
    const res = await huda.post(`/questionnaires/${qid}/respond`, { answers });
    expect(res.status).toBe(200);
    expect(res.body.changes).toBe(answers.length);
    expect(res.body.changeSet.status).toBe('in_review');
    const cs = (await huda.get(`/governance/change-sets/${res.body.changeSet.id}`)).body;
    expect(cs.source).toBe('questionnaire');
    expect(cs.items).toHaveLength(answers.length);
    // nothing was written directly
    expect((await huda.get(`/questionnaires/${qid}`)).body.quality.percent).toBe(before);
    // answering twice is refused
    expect((await huda.post(`/questionnaires/${qid}/respond`, { answers: [answers[0]] })).status).toBe(400);
    // the reviewer approves and applies: data quality improves
    await sara.post(`/governance/change-sets/${cs.id}/transition`, { transition: 'approve' });
    await admin.post(`/governance/change-sets/${cs.id}/transition`, { transition: 'apply' });
    const after = (await huda.get(`/questionnaires/${qid}`)).body;
    expect(after.quality.percent).toBe(100);
    expect(after.status).toBe('closed');
    expect((await sara.get('/notifications')).body.rows.some((n: any) => n.kind === 'questionnaire_answered')).toBe(true);
    // the matching task is done
    expect((await huda.get('/tasks?status=done')).body.rows.some((t: any) => t.relatedId === qid)).toBe(true);
  });

  it('only the assignee can answer', async () => {
    const users = (await sara.get('/directory/users')).body;
    const yousefId = users.find((u: any) => u.username === 'yousef.alshehri').id;
    const c = await sara.post('/questionnaires', { title: 'Cost check', targetType: 'node', attributeKeys: ['environment'], assigneeId: yousefId, onlyIncomplete: false });
    expect(c.status).toBe(400); // "environment" is not an attribute of node until a template adds it
    const c2 = await sara.post('/questionnaires', { title: 'Cost check', targetType: 'node', attributeKeys: ['annual_cost'], assigneeId: yousefId, onlyIncomplete: false });
    expect(c2.status).toBe(201);
    const d = (await sara.get(`/questionnaires/${c2.body.id}`)).body;
    const res = await huda.post(`/questionnaires/${c2.body.id}/respond`, { answers: [{ assignmentId: d.assignments[0].id, values: { annual_cost: 1 } }] });
    expect(res.status).toBe(403);
  });
});
