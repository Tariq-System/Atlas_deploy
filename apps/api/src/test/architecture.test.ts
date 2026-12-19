import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as path from 'node:path';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;

beforeAll(async () => {
  process.env.BUNYAN_ORG_STRUCTURE = 'on';
  h = await startHarness({ structureEditors: null, usersFile: path.resolve(__dirname, './fixtures/users-office.xlsx') });
  admin = await h.login('theeb.alqahtani');
  // nothing is routed to a change set here, so the writes of these tests apply at once
  await admin.put('/governance/policy', { governedTypes: [] });
});
afterAll(async () => {
  delete process.env.BUNYAN_ORG_STRUCTURE;
  await h?.close();
});

/** Create a small chain of elements: a database serves an application that serves a process. */
async function chain(tag: string) {
  const mk = async (typeKey: string, name: string) => (await admin.post('/repository/objects', { typeKey, name: `${name}_${tag}`, nameAr: `${name} ${tag}` })).body;
  const app = await mk('application_component', 'ImpactApp');
  const node = await mk('system_software', 'ImpactSoftware');
  const proc = await mk('application_component', 'ImpactPart');
  expect((await admin.post('/repository/relationships', { relation: 'serving', sourceId: node.id, targetId: app.id })).status).toBe(201);
  expect((await admin.post('/repository/relationships', { relation: 'composition', sourceId: app.id, targetId: proc.id })).status).toBe(201);
  return { app, node, proc };
}

describe('impact analysis and the notice before deleting', () => {
  it('draws both directions with the links between the elements', async () => {
    const { app, node, proc } = await chain('a');
    const r = (await admin.get(`/repository/objects/${app.id}/impact?depth=2`)).body;
    expect(r.total).toBe(2);
    expect(r.links).toHaveLength(2);
    const ids = r.nodes.map((n: any) => n.id).sort();
    expect(ids).toEqual([node.id, proc.id].sort());
    // the software points at the application (the incoming side), the part is composed by it (the outgoing side)
    expect(r.nodes.find((n: any) => n.id === node.id).out).toBe(false);
    expect(r.nodes.find((n: any) => n.id === proc.id).out).toBe(true);
  });

  it('warns more when more depends on the element, and says nothing for a lone one', async () => {
    const { app } = await chain('b');
    const risk = (await admin.get(`/repository/objects/${app.id}/deletion-risk`)).body;
    expect(risk.facts.incoming).toBe(1);
    expect(risk.facts.outgoing).toBe(1);
    expect(risk.facts.dependsOn).toBe(1);
    expect(['low', 'medium']).toContain(risk.level);
    expect(risk.findings.map((f: any) => f.code)).toContain('relationships');
    const lone = (await admin.post('/repository/objects', { typeKey: 'application_component', name: 'LoneApp_c' })).body;
    const none = (await admin.get(`/repository/objects/${lone.id}/deletion-risk`)).body;
    expect(none.level).toBe('none');
    expect(none.findings).toHaveLength(0);
  });
});

describe('retiring an element', () => {
  it('needs a reason, keeps the element and writes the reason down', async () => {
    const o = (await admin.post('/repository/objects', { typeKey: 'application_component', name: 'RetireMe_d' })).body;
    const cur = (await admin.get(`/repository/objects/${o.id}`)).body;
    expect((await admin.put(`/repository/objects/${o.id}`, { status: 'retired', baseVersion: cur.version })).status).toBe(400);
    const ok = await admin.put(`/repository/objects/${o.id}`, { status: 'retired', baseVersion: cur.version, retireReason: 'Replaced by the new system' });
    expect(ok.status).toBe(200);
    expect((await admin.get(`/repository/objects/${o.id}`)).body.status).toBe('retired');
    const log = (await admin.get('/admin/audit?action=object.retired')).body;
    expect(JSON.stringify(log.rows)).toContain('Replaced by the new system');
  });
});

describe('architecture views and the roadmap', () => {
  it('lists the twelve views and generates one from the repository', async () => {
    await chain('e');
    const list = (await admin.get('/architecture/views')).body;
    expect(list).toHaveLength(12);
    const v = (await admin.get('/architecture/views/application_landscape')).body;
    expect(v.view.key).toBe('application_landscape');
    expect(v.nodes.length).toBeGreaterThan(0);
    expect(v.nodes.every((n: any) => v.view.types.includes(n.typeKey))).toBe(true);
    expect((await admin.get('/architecture/views/nope')).status).toBe(400);
  });

  it('places what is dated in its year, by title', async () => {
    const wp = (await admin.post('/repository/objects', { typeKey: 'work_package', name: 'RoadmapPackage_f', attributes: { target_date: '2027-05-01' } })).body;
    const r = (await admin.get('/architecture/roadmap')).body;
    const y2027 = r.years.find((y: any) => y.year === 2027);
    expect(y2027.items.some((i: any) => i.href === `/repository/${wp.id}`)).toBe(true);
    expect(r.years.map((y: any) => y.year)).toEqual(expect.arrayContaining([r.currentYear, r.currentYear + 1, r.currentYear + 2]));
  });

  it('places the review date of an architecture decision in its year, with the date, and follows the date when it moves', async () => {
    const dated = (await admin.post('/decisions', { title: 'Review the integration style', context: 'The systems exchange data in several ways today and nobody owns the rule.', revisitDate: '2031-03-15' })).body;
    const undated = (await admin.post('/decisions', { title: 'A decision without a review date', context: 'This one has no review date, so the roadmap has nothing to place.' })).body;
    expect(dated.id && undated.id).toBeTruthy();
    const find = async (year: number, id: string) => (await admin.get('/architecture/roadmap')).body.years.find((y: any) => y.year === year)?.items.find((i: any) => i.href === `/decisions/${id}`);
    const item = await find(2031, dated.id);
    expect(item.kind).toBe('decision_review');
    expect(item.date).toBe('2031-03-15');
    expect(item.title).toMatch(/^ADR-\d{4} Review the integration style$/);
    expect(item.note).toBe('draft');
    expect(item.due).toBe(false);
    const all = (await admin.get('/architecture/roadmap')).body.years.flatMap((y: any) => y.items);
    expect(all.some((i: any) => i.href === `/decisions/${undated.id}`)).toBe(false);
    // the date moves, the item moves with it
    expect((await admin.put(`/decisions/${dated.id}`, { revisitDate: '2032-01-10' })).status).toBe(200);
    expect(await find(2031, dated.id)).toBeUndefined();
    expect((await find(2032, dated.id)).date).toBe('2032-01-10');
  });
});

describe('owners and filters in the repository', () => {
  it('links the owner to its organization unit and filters by owner and by layer', async () => {
    const unit = (await admin.get('/repository/objects?type=organization_unit&limit=1')).body.rows[0];
    const ownerName = unit.nameAr || unit.name;
    const o = (await admin.post('/repository/objects', { typeKey: 'application_component', name: 'OwnedApp_g', attributes: { owner: ownerName } })).body;
    const got = (await admin.get(`/repository/objects/${o.id}`)).body;
    expect(got.ownerUnitId).toBe(unit.id);
    const byOwner = (await admin.get(`/repository/objects?owner=${encodeURIComponent(ownerName)}&limit=500`)).body;
    expect(byOwner.rows.some((r: any) => r.id === o.id)).toBe(true);
    const byLayer = (await admin.get('/repository/objects?layer=data&limit=500')).body;
    expect(byLayer.rows.every((r: any) => ['data_object', 'data_store', 'data_domain'].includes(r.typeKey))).toBe(true);
    const owners = (await admin.get('/repository/owners')).body;
    expect(owners.some((x: any) => x.owner === ownerName)).toBe(true);
  });

  it('refuses a description that repeats an existing one word for word', async () => {
    const description = 'The only system that holds the records of the repeated description test.';
    expect((await admin.post('/repository/objects', { typeKey: 'application_component', name: 'DescOne_h', description })).status).toBe(201);
    const again = await admin.post('/repository/objects', { typeKey: 'application_component', name: 'DescTwo_h', description });
    expect(again.status).toBe(409);
  });
});

describe('tasks go to enterprise architecture staff and the administrator only', () => {
  it('refuses an assignee who is not one of them', async () => {
    const users = (await admin.get('/directory/users')).body;
    const other = users.find((u: any) => u.role === 'viewer' || u.role === 'contributor');
    const staff = users.find((u: any) => u.role === 'architect');
    if (other) expect((await admin.post('/tasks', { title: 'Not for you', assigneeId: other.id })).status).toBe(400);
    if (staff) expect((await admin.post('/tasks', { title: 'For the office', assigneeId: staff.id, dueDate: '2027-01-15' })).status).toBe(201);
  });
});

describe('change sets say what they are for', () => {
  it('needs a purpose and refuses a second open one with the same title', async () => {
    expect((await admin.post('/governance/change-sets', { title: 'Purposeless' })).status).toBe(400);
    const first = await admin.post('/governance/change-sets', { title: 'Same name set', description: 'The first one with this name.' });
    expect(first.status).toBe(201);
    const second = await admin.post('/governance/change-sets', { title: 'same  NAME set', description: 'The second one with this name.' });
    expect(second.status).toBe(409);
  });
});

describe('licences show the total cost', () => {
  it('multiplies the seats by the cost of one payment', async () => {
    const made = await admin.post('/licenses', { name: 'Total cost check', kind: 'subscription', assetType: 'application', seats: 12, cost: 1500, billingCycle: 'yearly' });
    expect(made.status).toBe(201);
    const row = (await admin.get('/licenses')).body.rows.find((l: any) => l.name === 'Total cost check');
    expect(row.totalCost).toBe(18000);
  });
});

describe('the audit chain and a checkpoint whose signature no longer verifies', () => {
  it('names the checkpoint, and an auditor can retire it with a reason while the chain stays intact', async () => {
    await admin.post('/admin/audit/checkpoints');
    // an older checkpoint with a signature that does not verify (signed with something else) but that matches the chain
    await h.db.owner(async (q) => {
      const cp = (await q.query('select org_id, seq, hash from audit_checkpoints order by seq limit 1')).rows[0];
      await q.query("insert into audit_checkpoints(org_id, seq, hash, signature, key_id) values ($1,$2,$3,'AAAA','old-key')", [cp.org_id, cp.seq, cp.hash]);
    });
    await admin.post('/admin/audit/checkpoints'); // a later valid checkpoint
    const v = (await admin.get('/admin/audit/verify')).body;
    expect(v.chainOk).toBe(true);
    expect(v.ok).toBe(false);
    expect(v.reason).toBe('checkpoint_signature');
    expect(v.firstBadSeq).not.toBeNull();
    expect(v.firstBadCheckpointId).toBeTruthy();
    // a short reason is refused
    expect((await admin.post(`/admin/audit/checkpoints/${v.firstBadCheckpointId}/retire`, { reason: 'short' })).status).toBe(400);
    const done = await admin.post(`/admin/audit/checkpoints/${v.firstBadCheckpointId}/retire`, { reason: 'Signed with a key that was replaced.' });
    expect(done.status).toBe(200);
    const after = (await admin.get('/admin/audit/verify')).body;
    expect(after.ok).toBe(true);
    expect(after.checkpoints.some((c: any) => c.status === 'retired')).toBe(true);
    expect((await admin.get('/admin/audit?action=audit.checkpoint_retired')).body.total).toBeGreaterThan(0);
  });
});
