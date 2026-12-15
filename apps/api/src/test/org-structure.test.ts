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
    const root = rows.find((r) => r.nameAr === 'المؤسسة العامة للتدريب التقني والمهني');
    expect(root.parentId).toBeNull();
    expect(it.parentId).toBe(root.id);
    const order = ORG_STRUCTURE.map((u) => u.ar);
    const seen = rows.map((r) => r.nameAr).filter((n) => order.includes(n));
    expect(seen).toEqual(order);
  });

  it('adopts the demo department instead of duplicating it, and links each unit to the repository', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    // the demo sections are gone: only general departments and units at the same level remain
    expect(rows.filter((r) => ['إدارة التطبيقات', 'إدارة البنية التحتية'].includes(r.nameAr))).toHaveLength(0);
    expect(rows).toHaveLength(ORG_STRUCTURE.length);
    expect(rows.every((r) => r.orgObjectId)).toBe(true);
    const units = (await admin.get('/repository/objects?type=organization_unit&limit=500')).body;
    expect(units.total).toBeGreaterThanOrEqual(ORG_STRUCTURE.length);
    const it = rows.find((r) => r.nameAr === 'الإدارة العامة لتقنية المعلومات');
    const impact = (await admin.get(`/repository/objects/${it.orgObjectId}/impact?depth=1`)).body;
    expect(impact.total).toBeGreaterThanOrEqual(1); // at least its parent unit
  });

  it('gives each unit a profile, an Arabic and an English name, and a manager account of its own', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const real = rows.filter((r) => r.nameAr !== 'المؤسسة العامة للتدريب التقني والمهني');
    expect(real.every((r) => r.nameAr && r.nameEn && r.hasProfile)).toBe(true);
  });

  it('loads the plan of the IT department over this and the next two years, within its budget', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const it = rows.find((r) => r.nameAr === 'الإدارة العامة لتقنية المعلومات');
    const list = (await admin.get(`/requests?department=${it.id}&limit=100`)).body;
    const items = list.rows ?? list;
    expect(items.length).toBe(18);
    expect(items.reduce((a: number, r: any) => a + Number(r.amount), 0)).toBe(56_700_000);
    expect(items.every((r: any) => r.status === 'approved')).toBe(true);
  });

  it('loads the Rayat example with its diagrams', async () => {
    const apps = (await admin.get('/repository/objects?q=Banner&limit=20')).body;
    expect(apps.total).toBe(1); // Rayat and Banner are one element, never two
    expect((apps.rows ?? apps.items)[0].nameAr).toBe('رايات');
    const ell = (await admin.get('/repository/objects?q=Ellucian&limit=10')).body;
    expect((ell.rows ?? ell.items).some((o: any) => o.name === 'Ellucian Banner')).toBe(false);
    const diagrams = (await admin.get('/diagrams')).body;
    const list = diagrams.rows ?? diagrams;
    expect(list.some((d: any) => d.name === 'مشهد تكامل رايات')).toBe(true);
    expect(list.some((d: any) => d.name === 'الهيكل التنظيمي للمؤسسة')).toBe(true);
  });

  it('keeps only the units and the Rayat, HR, finance, cybersecurity and data office elements', async () => {
    const find = async (q: string) => (await admin.get(`/repository/objects?q=${encodeURIComponent(q)}&limit=20`)).body.total as number;
    expect(await find('Billing core system')).toBe(0);
    expect(await find('Fraud engine')).toBe(0);
    expect(await find('HR system')).toBeGreaterThanOrEqual(1);
    expect(await find('Financial system')).toBeGreaterThanOrEqual(1);
    expect(await find('Identity and access management')).toBeGreaterThanOrEqual(1);
    expect(await find('Data catalogue')).toBeGreaterThanOrEqual(1);
    const list = (await admin.get('/diagrams')).body;
    const names = (list.rows ?? list).map((d: any) => d.name);
    expect(names).toContain('الأمن السيبراني وإدارة البيانات');
    expect(names).not.toContain('Billing landscape');
  });

  it('leaves no element without a link', async () => {
    const quality = (await admin.get('/repository/quality')).body;
    expect(quality.total).toBeGreaterThan(0);
    expect(quality.checks.isolated.count).toBe(0);
  });

  it('ties the trainee data to Rayat, to its database and to the functions that use it', async () => {
    const one = async (name: string) => {
      const r = (await admin.get(`/repository/objects?q=${encodeURIComponent(name)}&limit=20`)).body;
      return (r.rows ?? r.items).find((o: any) => o.name === name);
    };
    const links = async (name: string) => (await admin.get(`/repository/relationships?objectId=${(await one(name)).id}`)).body as any[];
    const has = (l: any[], relation: string, other: string) => l.some((x) => x.relation === relation && (x.sourceName === other || x.targetName === other));

    const record = await links('Trainee record');
    expect(has(record, 'access', 'Banner')).toBe(true); // the system uses the record
    expect(has(record, 'realization', 'Rayat database schema')).toBe(true); // stored in the database
    expect(has(record, 'association', 'Course registration')).toBe(true);
    expect(has(record, 'realization', 'Trainee file')).toBe(true);

    const registration = await links('Course registration');
    expect(has(registration, 'association', 'Trainee record')).toBe(true);
    expect(has(registration, 'access', 'Banner')).toBe(true);
    expect(has(registration, 'realization', 'Rayat database schema')).toBe(true);

    const affairs = await links('Trainee affairs');
    expect(has(affairs, 'serving', 'Registration service')).toBe(true); // Rayat serves the function
    expect(has(affairs, 'access', 'Trainee file')).toBe(true);
    expect(has(affairs, 'realization', 'Course registration service')).toBe(true);

    const database = await links('Database service');
    expect(has(database, 'serving', 'Banner')).toBe(true);
    expect(has(database, 'realization', 'Store and serve Rayat data')).toBe(true);
    expect(has(await links('Rayat database schema'), 'access', 'Store and serve Rayat data')).toBe(true);

    const finance = await links('Financial system');
    expect(has(finance, 'access', 'Trainee financial account')).toBe(true);
    expect(has(finance, 'flow', 'Banner')).toBe(true);
    const posting = await links('Financial posting service');
    expect(has(posting, 'serving', 'Collect fees')).toBe(true); // collecting fees posts to the financial system
    expect(has(await links('Collect fees'), 'access', 'Trainee fee account')).toBe(true);
    expect(has(await links('Trainee financial account'), 'association', 'Trainee record')).toBe(true);
  });

  it('draws in every sample diagram the links that exist between its elements, and leaves no element without an owner', async () => {
    const quality = (await admin.get('/repository/quality')).body;
    expect(quality.checks.isolated.count).toBe(0);
    expect(quality.checks.noOwner.count).toBe(0);
    const list = (await admin.get('/diagrams')).body;
    const rows = (list.rows ?? list) as any[];
    expect(rows.some((d) => d.name === 'بيانات المتدرب والرسوم في رايات')).toBe(true);
    for (const d of rows.filter((x) => /رايات|الأمن السيبراني/.test(x.name))) {
      const full = (await admin.get(`/diagrams/${d.id}`)).body;
      const c = full.content ?? full.diagram?.content ?? full;
      const linked = new Set<string>();
      for (const e of c.edges) {
        linked.add(e.sourceId);
        linked.add(e.targetId);
      }
      for (const n of c.nodes) expect(linked.has(n.objectId), `${d.name}: ${n.objectId}`).toBe(true);
    }
  });

  it('loads sample architecture decisions at each stage of the lifecycle, linked to the Rayat elements', async () => {
    const list = (await admin.get('/decisions?limit=50')).body.rows as any[];
    expect(list.map((d) => d.status).sort()).toEqual(['approved', 'draft', 'in_review', 'verified']);
    const structuralPending = list.find((d) => d.structural && d.status === 'in_review');
    expect(structuralPending).toBeTruthy(); // one approval of the two it needs
    const banner = (await admin.get('/repository/objects?q=Banner&limit=10')).body;
    const id = (banner.rows ?? banner.items).find((o: any) => o.name === 'Banner').id;
    const ofBanner = (await admin.get(`/decisions?element=${id}`)).body;
    expect(ofBanner.total).toBeGreaterThanOrEqual(3);
  });
});
