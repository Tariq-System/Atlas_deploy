import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;
let viewer: Client;

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  viewer = await h.login('lina.alqasim');
});
afterAll(async () => {
  await h?.close();
});

describe('impact analysis (S8-a)', () => {
  it('lists what is connected to an element, by distance, and is readable by a viewer', async () => {
    const rels = (await admin.get('/repository/relationships?limit=50')).body;
    expect(rels.length).toBeGreaterThan(0);
    const r = rels[0];
    const res = await viewer.get(`/repository/objects/${r.sourceId}/impact?depth=2`);
    expect(res.status).toBe(200);
    expect(res.body.root.id).toBe(r.sourceId);
    const direct = res.body.nodes.find((n: any) => n.id === r.targetId);
    expect(direct).toBeTruthy();
    expect(direct.distance).toBe(1);
    expect(direct.relation).toBe(r.relation);
    expect(res.body.nodes.every((n: any) => n.id !== r.sourceId)).toBe(true);
    expect(res.body.total).toBe(res.body.nodes.length);
    expect(Object.values(res.body.byDistance).reduce((a: number, b: any) => a + Number(b), 0)).toBe(res.body.total);
  });

  it('a deeper walk never returns fewer elements, and the depth is clamped', async () => {
    const rels = (await admin.get('/repository/relationships?limit=50')).body;
    const id = rels[0].sourceId;
    const one = (await admin.get(`/repository/objects/${id}/impact?depth=1`)).body;
    const three = (await admin.get(`/repository/objects/${id}/impact?depth=3`)).body;
    expect(three.total).toBeGreaterThanOrEqual(one.total);
    expect(one.nodes.every((n: any) => n.distance === 1)).toBe(true);
    const huge = (await admin.get(`/repository/objects/${id}/impact?depth=99`)).body;
    expect(huge.depth).toBe(5);
  });

  it('an element with no connections has an empty result, and unknown ids are 404', async () => {
    const created = (await admin.post('/repository/objects', { typeKey: 'goal', name: 'Lonely goal' })).body;
    const res = await admin.get(`/repository/objects/${created.id}/impact`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(0);
    expect((await admin.get('/repository/objects/00000000-0000-0000-0000-000000000000/impact')).status).toBe(404);
    expect((await admin.get('/repository/objects/not-an-id/impact')).status).toBe(404);
  });
});

describe('repository quality', () => {
  it('reports completeness with counts that agree with the statistics', async () => {
    const q = (await viewer.get('/repository/quality')).body;
    const stats = (await admin.get('/repository/stats')).body;
    expect(q.total).toBeGreaterThan(0);
    expect(q.score).toBeGreaterThanOrEqual(0);
    expect(q.score).toBeLessThanOrEqual(100);
    for (const k of ['isolated', 'noOwner', 'noDescription', 'stale']) {
      expect(q.checks[k].count).toBeGreaterThanOrEqual(0);
      expect(q.checks[k].sample.length).toBeLessThanOrEqual(50);
    }
    expect(q.checks.noOwner.count).toBeLessThanOrEqual(stats.withoutOwner);
  });

  it('computes the score over every element, so unfilled attributes lower it', async () => {
    const q = (await admin.get('/repository/quality')).body;
    expect(q.elements.length).toBe(q.total);
    // every element carries when it was added, so the page can sort by the date of addition
    expect(q.elements.every((e: any) => !Number.isNaN(Date.parse(e.createdAt)))).toBe(true);
    const mean = q.elements.reduce((s: number, e: any) => s + e.score, 0) / q.elements.length;
    expect(Math.abs(q.score - mean)).toBeLessThan(0.06); // the repository score is the mean of the element scores
    expect(Object.values(q.bands).reduce((s: number, n: any) => s + n, 0)).toBe(q.total);
    expect(q.elements.map((e: any) => e.score)).toEqual([...q.elements.map((e: any) => e.score)].sort((a: number, b: number) => a - b)); // worst first
    const attrs = q.dimensions.find((d: any) => d.key === 'attributes');
    expect(attrs.percent).toBeLessThan(100); // the example leaves attributes empty: the score must say so
    expect(q.score).toBeLessThan(100);
    const typeWithGaps = q.types.find((t: any) => t.percent < 100);
    expect(typeWithGaps.missing.length).toBeGreaterThan(0);
    expect(q.attributes[0].percent).toBeGreaterThanOrEqual(q.attributes[q.attributes.length - 1].percent);
  });

  it('a new element without an owner, description or links shows up in the list', async () => {
    const created = (await admin.post('/repository/objects', { typeKey: 'goal', name: 'Unowned goal' })).body;
    const q = (await admin.get('/repository/quality')).body;
    for (const k of ['isolated', 'noOwner', 'noDescription']) {
      expect(q.checks[k].count).toBeGreaterThan(0);
    }
    expect(q.checks.isolated.sample.some((o: any) => o.id === created.id) || q.checks.isolated.count > 50).toBe(true);
  });
});
