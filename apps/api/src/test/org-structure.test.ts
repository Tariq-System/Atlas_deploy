import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORG_STRUCTURE } from '../seed/org-structure';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;

beforeAll(async () => {
  process.env.BUNYAN_ORG_STRUCTURE = 'on';
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
});
afterAll(async () => {
  delete process.env.BUNYAN_ORG_STRUCTURE;
  await h?.close();
});

describe('organization structure', () => {
  it('has unique keys, unique usernames, and every parent exists', () => {
    const keys = new Set(ORG_STRUCTURE.map((u) => u.key));
    expect(keys.size).toBe(ORG_STRUCTURE.length);
    const users = ORG_STRUCTURE.map((u) => u.user).filter(Boolean) as string[];
    expect(new Set(users).size).toBe(users.length);
    for (const u of ORG_STRUCTURE) if (u.parent) expect(keys.has(u.parent)).toBe(true);
    expect(ORG_STRUCTURE.filter((u) => !u.parent)).toHaveLength(1);
  });

  it('leaves out technical colleges, excellence colleges and regional administrations', () => {
    for (const u of ORG_STRUCTURE) {
      expect(u.ar).not.toMatch(/كلية|الكلية|كليات|للتدريب التقني و ?المهني في/);
    }
  });

  it('is loaded as the department hierarchy, in the source order', async () => {
    const res = await admin.get('/departments');
    expect(res.status).toBe(200);
    const rows = res.body.rows as any[];
    expect(rows.length).toBeGreaterThanOrEqual(ORG_STRUCTURE.length);
    const byKey = new Map(rows.map((r) => [r.nameAr, r]));
    const it = byKey.get('الإدارة العامة لتقنية المعلومات');
    expect(it.nameEn).toBe('General Department of Information Technology');
    const infra = rows.find((r) => r.nameAr === 'إدارة البنية التحتية');
    expect(infra.parentId).toBe(it.id);
    const root = rows.find((r) => r.nameAr === 'المؤسسة العامة للتدريب التقني والمهني');
    expect(root.parentId).toBeNull();
    expect(it.parentId).toBe(root.id);
    const order = ORG_STRUCTURE.map((u) => u.ar);
    const seen = rows.map((r) => r.nameAr).filter((n) => order.includes(n));
    expect(seen).toEqual(order);
  });

  it('adopts the demo department instead of duplicating it, and links each unit to the repository', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    expect(rows.filter((r) => r.nameAr === 'إدارة التطبيقات')).toHaveLength(0);
    expect(rows.filter((r) => r.nameAr === 'إدارة الخدمات الرقمية')).toHaveLength(1);
    expect(rows.every((r) => r.orgObjectId)).toBe(true);
    const units = (await admin.get('/repository/objects?type=organization_unit&limit=500')).body;
    expect(units.total).toBeGreaterThanOrEqual(ORG_STRUCTURE.length);
    const it = rows.find((r) => r.nameAr === 'الإدارة العامة لتقنية المعلومات');
    const impact = (await admin.get(`/repository/objects/${it.orgObjectId}/impact?depth=1`)).body;
    expect(impact.total).toBeGreaterThanOrEqual(4); // its parent and the three departments under it
  });
});
