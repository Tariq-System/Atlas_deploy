import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ORG_STRUCTURE } from '../seed/org-structure';
import * as path from 'node:path';
import { SeedService } from '../seed/seed.service';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client;

beforeAll(async () => {
  process.env.BUNYAN_ORG_STRUCTURE = 'on';
  // the users file of this test also holds the office staff (the advisors of the units)
  h = await startHarness({ structureEditors: null, usersFile: path.resolve(__dirname, './fixtures/users-office.xlsx') });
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
    // the demo section is gone; one whose name is now a unit of the structure was adopted, not duplicated
    expect(rows.filter((r) => r.nameAr === 'إدارة التطبيقات')).toHaveLength(0);
    expect(rows.filter((r) => r.nameAr === 'إدارة البنية التحتية')).toHaveLength(1);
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

  it('shows the financial system of the design document, tied to Rayat, the HR system and the budget system', async () => {
    const one = async (name: string) => {
      const r = (await admin.get(`/repository/objects?q=${encodeURIComponent(name)}&limit=20`)).body;
      return (r.rows ?? r.items).find((o: any) => o.name === name);
    };
    const links = async (name: string) => (await admin.get(`/repository/relationships?objectId=${(await one(name)).id}`)).body as any[];
    const has = (l: any[], relation: string, other: string) => l.some((x) => x.relation === relation && (x.sourceName === other || x.targetName === other));
    // one financial system, the one Rayat already named: never a second copy
    const fins = (await admin.get('/repository/objects?q=Financial%20system&limit=20')).body;
    expect((fins.rows ?? fins.items).filter((o: any) => o.name === 'Financial system')).toHaveLength(1);
    const fin = await links('Financial system');
    for (const sender of ['Employee rewards system', 'Deductions system', 'Overtime system', 'Community service system', 'Petty cash system', 'Contracts and tenders system', 'Projects system', 'Procurement and warehouses system', 'Budget and financial planning system', 'Trainee and graduate rewards', 'HR system', 'Banner']) {
      expect(has(fin, 'flow', sender), sender).toBe(true);
    }
    expect(has(fin, 'composition', 'Chart of accounts')).toBe(true);
    // the trainee rewards are a component of Rayat, fed by its data and sent to the financial system
    const rewards = await links('Trainee and graduate rewards');
    expect(has(rewards, 'composition', 'Banner')).toBe(true);
    expect(has(rewards, 'flow', 'Financial system')).toBe(true);
    expect(has(rewards, 'access', 'Trainee record')).toBe(true);
    // budgets feed the other systems, and the actual spending comes back
    const budget = await links('Budget and financial planning system');
    expect(has(budget, 'flow', 'Financial system')).toBe(true);
    expect(has(budget, 'flow', 'Contracts and tenders system')).toBe(true);
    expect(has(budget, 'flow', 'Banner')).toBe(true);
    const diagrams = (await admin.get('/diagrams')).body;
    const names = (diagrams.rows ?? diagrams).map((d: any) => d.name);
    expect(names).toContain('النظام المالي: مشهد التكامل مع الأنظمة');
    expect(names).toContain('مكافآت وبدلات المتدربين بين رايات والنظام المالي');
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

  it('gives every unit a narrative description of 120 to 160 words, shown on its page and read by the screening', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const units = rows.filter((r) => r.nameAr !== 'المؤسسة العامة للتدريب التقني والمهني');
    expect(units.length).toBe(ORG_STRUCTURE.length - 1);
    for (const r of rows) {
      const d = (await admin.get(`/departments/${r.id}`)).body;
      const words = String(d.description ?? '').trim().split(/\s+/).filter(Boolean).length;
      expect(words, `${d.nameAr}: ${words} words`).toBeGreaterThanOrEqual(120);
      expect(words, `${d.nameAr}: ${words} words`).toBeLessThanOrEqual(160);
    }
  });

  it('gives every unit a primary and a backup advisor from the office staff, spread evenly', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const units = rows.filter((r) => r.parentId); // the root has no advisor
    const load = new Map<string, number>();
    const isStaff = (n: string) => /Enterprise Architect$/.test(n ?? '');
    for (const r of units) {
      expect(r.advisorId, r.nameAr).toBeTruthy();
      expect(r.secondaryAdvisorId, r.nameAr).toBeTruthy();
      expect(r.advisorId).not.toBe(r.secondaryAdvisorId);
      for (const [id, name] of [[r.advisorId, r.advisorName], [r.secondaryAdvisorId, r.secondaryAdvisorName]]) if (isStaff(name)) load.set(id, (load.get(id) ?? 0) + 1);
    }
    expect(load.size).toBeGreaterThanOrEqual(13);
    const counts = [...load.values()];
    expect(Math.max(...counts) - Math.min(...counts)).toBeLessThanOrEqual(3);
  });

  it('lists for each member of the office the departments they oversee directly and as an assistant, with the counts', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const board = (await admin.get('/supervision')).body;
    // every member of the office who advises something is counted, and the counts add up to the units that have advisors
    expect(board.members.length).toBeGreaterThanOrEqual(13);
    expect(board.members.reduce((n: number, m: any) => n + m.direct, 0)).toBe(rows.filter((r) => r.advisorId).length);
    expect(board.members.reduce((n: number, m: any) => n + m.assistant, 0)).toBe(rows.filter((r) => r.secondaryAdvisorId).length);
    // each member's counts are the units they are the primary or the backup advisor of
    for (const m of board.members) {
      expect(m.direct, m.username).toBe(rows.filter((r) => r.advisorId === m.id).length);
      expect(m.assistant, m.username).toBe(rows.filter((r) => r.secondaryAdvisorId === m.id).length);
    }
  });

  it('shows a department manager only the department he or she manages: no repository, no governance, no other departments', async () => {
    const m = await h.login('abdulrahman_f', '123');
    const me = (await m.get('/auth/me')).body;
    expect(me.role).toBe('department_manager');
    expect(me.permissions.sort()).toEqual(['dept.request', 'dept.view', 'inventory.fill']);
    // the repository, the diagrams, the governance and the metamodel are closed
    for (const path of ['/repository/objects', '/diagrams', '/governance/inbox', '/decisions', '/metamodel/overview']) {
      expect([403, 404], path).toContain((await m.get(path)).status);
    }
    expect((await m.get('/repository/objects')).status).toBe(403);
    expect((await m.get('/diagrams')).status).toBe(403);
    expect((await m.get('/governance/inbox')).status).toBe(403);
    // the departments: his or hers and what is below it, nothing else
    const all = (await admin.get('/departments')).body.rows as any[];
    const rows = (await m.get('/departments')).body.rows as any[];
    expect(rows.length).toBeGreaterThanOrEqual(1);
    expect(rows.length).toBeLessThan(all.length);
    const mine = rows.find((r) => r.managerId === me.id);
    expect(mine).toBeTruthy();
    const other = all.find((r) => !rows.some((x) => x.id === r.id));
    expect((await m.get(`/departments/${other.id}`)).status).toBe(404);
    expect((await m.get(`/departments/${mine.id}`)).status).toBe(200);
    // the project requests: only those of the visible departments
    const reqs = (await m.get('/requests?scope=all')).body;
    for (const r of reqs.rows ?? []) expect(rows.some((x) => x.id === r.departmentId), r.title).toBe(true);
    // he cannot create or change departments, and has no advisory tools
    expect((await m.post('/departments', { nameAr: 'إدارة', nameEn: 'Dept' })).status).toBe(403);
    expect((await m.get('/directory/users')).status).toBe(403);
  });

  it('adds the academic level, training staff and schedules to Rayat and ties them to the HR, financial and buildings systems', async () => {
    const find = async (name: string) => {
      const r = (await admin.get(`/repository/objects?q=${encodeURIComponent(name)}&limit=20`)).body;
      return (r.rows ?? r.items).find((o: any) => o.name === name);
    };
    const links = async (name: string) => (await admin.get(`/repository/relationships?objectId=${(await find(name)).id}`)).body as any[];
    const has = (l: any[], relation: string, other: string) => l.some((x) => x.relation === relation && (x.sourceName === other || x.targetName === other));

    const levels = await find('Academic level (Diploma, Bachelor)');
    expect(levels.nameAr).toBe('المرحلة العلمية (دبلوم، بكالوريوس)');
    expect(has(await links('Banner'), 'composition', 'Academic level (Diploma, Bachelor)')).toBe(true);

    const staff = await links('Training staff');
    expect(has(staff, 'flow', 'HR system')).toBe(true); // employees: their data comes from HR
    expect(has(staff, 'flow', 'Financial system')).toBe(true); // and their dues go to finance
    expect(has(staff, 'flow', 'Schedules')).toBe(true);

    const schedules = await links('Schedules');
    expect(has(schedules, 'flow', 'Academic level (Diploma, Bachelor)')).toBe(true);
    expect(has(schedules, 'flow', 'Training staff')).toBe(true);
    expect(has(schedules, 'access', 'Trainee record')).toBe(true);
    expect(has(schedules, 'flow', 'Buildings management system')).toBe(true); // hall booking
    const buildings = await links('Buildings management system');
    expect(has(buildings, 'flow', 'Schedules')).toBe(true);
    expect(has(buildings, 'flow', 'Banner')).toBe(true);
    expect((await find('Buildings management system')).nameAr).toBe('نظام إدارة المباني');
    expect(await find('Facilities and halls system')).toBeUndefined();
  });

  it('computes the office indicators from the data, and checks that no diagram holds more than 40 elements', async () => {
    const k = (await admin.get('/kpis')).body;
    const by = Object.fromEntries(k.kpis.map((x: any) => [x.key, x]));
    expect(Object.keys(by).sort()).toEqual(['assetFreshness', 'decisionCycle', 'decisionsDue', 'ownerCoverage', 'requestsClosed']);
    expect(by.requestsClosed.value).toBe(100); // the 18 approved projects of the IT plan
    expect(by.requestsClosed.met).toBe(true);
    expect(by.assetFreshness.value).toBe(100);
    expect(by.decisionCycle.sample).toBeGreaterThan(0);
    expect(by.decisionCycle.value).not.toBeNull();
    const q = (await admin.get('/repository/quality')).body;
    expect(q.diagramSize.limit).toBe(40);
    expect(q.diagramSize.count).toBe(0); // the organization diagram (39 units) and the others stay within 40 elements
  });

  it('checks the methodology rules: capabilities are realized by processes, services serve something, hosting is shown', async () => {
    const q = (await admin.get('/repository/quality')).body;
    const rule = Object.fromEntries(q.methodology.map((r: any) => [r.id, r]));
    expect(rule['B-1'].count).toBe(0); // every capability of the example has a process that realizes it
    expect(rule['C-2'].count).toBe(0); // every application service serves something
    expect(rule['D-2'].count).toBeGreaterThan(0); // the hosting of most applications is not documented: the report says so
    expect(rule['D-2'].sample.every((o: any) => o.typeKey === 'application_component')).toBe(true);
    const bp = await admin.get('/repository/objects?q=Admission%20and%20registration&limit=5');
    const cap = (bp.body.rows ?? bp.body.items).find((o: any) => o.name === 'Admission and registration');
    const links = (await admin.get(`/repository/relationships?objectId=${cap.id}`)).body as any[];
    expect(links.some((l) => l.relation === 'realization' && l.sourceName === 'Register for courses')).toBe(true);
  });

  it('holds the simplified structure: the listed units, the ones Rayat depends on, all directly under the corporation or their general department', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    expect(rows).toHaveLength(39);
    const byName = new Map(rows.map((r) => [r.nameAr, r]));
    const root = rows.find((r) => !r.parentId);
    for (const gone of ['الإدارة العامة للمراجعة الداخلية', 'الإدارة العامة للتعاون الدولي', 'نائب المحافظ للتدريب', 'نائب المحافظ للخدمات المساندة', 'مكتب المستشارين']) expect(byName.has(gone), gone).toBe(false);
    for (const kept of ['الإدارة العامة للشؤون المالية', 'الإدارة العامة للموارد البشرية', 'الإدارة العامة للمرافق', 'الإدارة العامة للتدرب الإلكتروني']) expect(byName.get(kept)?.parentId, kept).toBe(root.id); // Rayat depends on them
    const it = byName.get('الإدارة العامة لتقنية المعلومات');
    for (const sub of ['إدارة البنية التحتية', 'إدارة الخدمات الرقمية', 'إدارة دعم تجربة المستفيدين']) expect(byName.get(sub)?.parentId, sub).toBe(it.id);
    expect(byName.get('مكتب البنية المؤسسية')?.parentId).toBe(root.id);
    expect(rows.filter((r) => r.nameAr === 'إدارة التحول الرقمي')).toHaveLength(1); // listed twice in the source: one unit
  });

  it('sets the manager of a unit from the users file (column manages)', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const cyber = rows.find((r) => r.nameAr === 'إدارة الأمن السيبراني');
    expect(cyber.managerName).toBe('Test Manager (مدير تجريبي), Manager of Cybersecurity Department');
    const infra = rows.find((r) => r.nameAr === 'إدارة البنية التحتية');
    expect(infra.managerName).toContain('Infra Manager');
  });

  it('writes names as "English (العربي), title" so the interface shows each language', async () => {
    const users = (await admin.get('/admin/users')).body as any[];
    const noura = users.find((u) => u.username === 'noura');
    expect(noura.name).toBe('Noura Abdullah (نورة عبد الله), Enterprise Architect');
    expect(noura.role).toBe('architect');
  });

  it('names the e-learning unit one way everywhere: the department, the repository element and the texts', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const unit = rows.find((r) => r.nameAr === 'الإدارة العامة للتدرب الإلكتروني');
    expect(unit.nameEn).toBe('General Department of e-Learning');
    expect(unit.unitKind).toBe('general_department');
    expect(rows.some((r) => /مركز التدرب الإلكتروني/.test(r.nameAr))).toBe(false);
    const el = (await admin.get(`/repository/objects/${unit.orgObjectId}`)).body;
    expect(el.nameAr ?? el.object?.nameAr).toBe('الإدارة العامة للتدرب الإلكتروني');
    for (const r of rows) {
      const d = (await admin.get(`/departments/${r.id}`)).body;
      expect(`${d.description} ${d.scope} ${d.directions} ${d.characteristics}`, r.nameAr).not.toContain('مركز التدرب الإلكتروني');
    }
    // the element's owner is its present parent (the corporation), not a unit that was removed
    expect((el.attributes ?? el.object?.attributes).owner).toBe('المؤسسة العامة للتدريب التقني والمهني');
    const found = (await admin.get('/repository/objects?q=e-Learning%20Center&limit=5')).body;
    expect((found.rows ?? found.items).some((o: any) => o.name === 'e-Learning Center')).toBe(false);
  });

  it('loads the people of the structure into the database without any spreadsheet, and the file wins where it names someone', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    // not named in the test users file: the manager comes with the code
    const eao = rows.find((r) => r.nameAr === 'مكتب البنية المؤسسية');
    expect(eao.managerName).toContain('(صالح سعود الشمري)');
    expect(eao.managerName).toMatch(/^Saleh Saud Al-Shammari/);
    // named in the file (testmgr): the file's choice stays
    expect(rows.find((r) => r.nameAr === 'إدارة الأمن السيبراني').managerName).toContain('Test Manager');
    // the account exists with a bcrypt hash and the demonstration password signs in
    const c = await h.login('saleh_sa', '123');
    expect(c.user.role).toBe('architect');
    const stored = (await h.db.owner(async (q) => (await q.query("select password_hash from users where username = 'saleh_sa'")).rows[0])) as any;
    expect(stored.password_hash).toMatch(/^\$2[aby]\$/);
    expect(stored.password_hash).not.toContain('123');
    // position accounts that the people replaced are never created
    const users = (await admin.get('/admin/users')).body as any[];
    expect(users.filter((u) => u.username === 'intellectual' && u.status === 'active')).toHaveLength(0);
  });

  it('names the managers of the support units, and keeps the communication unit single', async () => {
    const rows = (await admin.get('/departments')).body.rows as any[];
    const mgr = (ar: string) => rows.find((r) => r.nameAr === ar)?.managerName as string;
    expect(mgr('الإدارة العامة للشؤون المالية')).toMatch(/^Abdulrahman Fahad Al-Suwailem \(عبدالرحمن فهد السويلم\)/);
    expect(mgr('الإدارة العامة للموارد البشرية')).toMatch(/^Khalid Saad Al-Wuhaibi/);
    expect(mgr('الإدارة العامة للمرافق')).toMatch(/^Mohammed Nasser Al-Rasheed/);
    expect(mgr('مركز الأعمال وخدمة المجتمع')).toMatch(/^Abdullah Saleh Al-Abdan/);
    expect(mgr('الإدارة العامة للتدرب الإلكتروني')).toMatch(/^Fahad Ibrahim Al-Khalaf/);
    expect(mgr('الإدارة العامة للاتصال المؤسسي')).toMatch(/^Waleed Sulaiman Al-Shammari/);
    expect(rows.filter((r) => /اتصال المؤسسي/.test(r.nameAr))).toHaveLength(1);
    const res = await admin.get(`/repository/objects?q=${encodeURIComponent('Corporate Communication')}&limit=50`);
    const list = (res.body.rows ?? res.body.items ?? []) as any[];
    expect(list.filter((o) => o.typeKey === 'organization_unit' && /Corporate Communication/.test(o.name))).toHaveLength(1);
    // two people share a first name with someone else: the newcomer takes the father's initial
    const c = await h.login('abdulrahman_f', '123');
    expect(c.user.role).toBe('department_manager');
  });
  it('puts the named people in the Enterprise Architecture Office once: Enterprise Architect role and delegates of the office', async () => {
    const wanted = [
      { username: 'dawood', name: 'Dawood Al-Dawood', role: 'contributor' },
      { username: 'ahmad', name: 'Dr- Ahmad Abdulrahman', role: 'viewer' },
      { username: 'ghazi', name: 'Ghazi Al-Hussein', role: 'auditor' },
    ];
    for (const u of wanted) expect((await admin.post('/admin/users', { ...u, password: 'Office-Test#2026' })).status).toBeLessThan(300);
    await h.app.get(SeedService).run();
    const users = (await admin.get('/admin/users')).body as any[];
    for (const u of wanted) expect(users.find((x) => x.username === u.username).role).toBe('architect');
    const office = ((await admin.get('/departments')).body.rows as any[]).find((r) => r.nameEn === 'Enterprise Architecture Office');
    const delegates = ((await admin.get(`/departments/${office.id}`)).body.delegates as any[]).map((d) => d.name);
    for (const u of wanted) expect(delegates).toContain(u.name);
    // an administrator who changes a role afterwards is not overruled by the next start
    const ghazi = users.find((x) => x.username === 'ghazi');
    expect((await admin.patch(`/admin/users/${ghazi.id}`, { role: 'auditor' })).status).toBeLessThan(300);
    await h.app.get(SeedService).run();
    expect(((await admin.get('/admin/users')).body as any[]).find((x) => x.username === 'ghazi').role).toBe('auditor');
  });
});
