import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

let h: Harness;
let admin: Client; // theeb: administrator (office, reviewer)
let architect: Client; // sara: architect (office, reviewer)
let manager: Client; // huda: contributor, manager of the seeded departments
let other: Client; // yousef: contributor without a department
let viewer: Client;
let dept: any;
let unit: string; // an organization unit: technical owner
let provider: string; // an existing application

const tomorrow = () => new Date(Date.now() + 36 * 3600 * 1000).toISOString().slice(0, 10);

beforeAll(async () => {
  h = await startHarness({ structureEditors: null });
  admin = await h.login('theeb.alqahtani');
  architect = await h.login('sara.almutairi');
  manager = await h.login('huda.alghamdi');
  other = await h.login('yousef.alshehri');
  viewer = await h.login('lina.alqasim');
  expect((await admin.put('/governance/policy', { governedOps: ['update_object'] })).status).toBe(200);
  dept = (await manager.get('/departments')).body.rows.find((d: any) => d.nameEn === 'Applications Department');
  const u = await architect.post('/repository/objects', { typeKey: 'organization_unit', name: 'Inventory Ops Unit', nameAr: 'وحدة العمليات', description: 'The unit that runs the applications in the inventory test.' });
  unit = u.body.id;
  const a = await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Existing HR System', nameAr: 'نظام الموارد البشرية القائم', description: 'An application that already exists in the repository.', attributes: { owner: 'Inventory Ops Unit' } });
  provider = a.body.id;
});
afterAll(async () => {
  await h?.close();
});

async function newRequest(templateType: string, over: Record<string, unknown> = {}) {
  const rec = (await admin.get(`/inventory/recipients?departmentId=${dept.id}`)).body;
  const r = await admin.post('/inventory/requests', { templateType, departmentId: dept.id, recipientUserId: rec[0].id, dueAt: tomorrow(), instructions: 'Inventory the main ones.', ...over });
  expect(r.status).toBe(201);
  return r.body.id as string;
}
async function sent(templateType: string) {
  const id = await newRequest(templateType);
  expect((await admin.post(`/inventory/requests/${id}/send`)).status).toBe(200);
  return id;
}
const detail = async (c: Client, id: string) => (await c.get(`/inventory/requests/${id}`)).body;

describe('the templates', () => {
  it('give the definition of three templates with at most eight fields each, and the closed lists', async () => {
    const r = (await manager.get('/inventory/lookups')).body;
    expect(r.templates.map((t: any) => t.type)).toEqual(['DATA', 'EXPERIENCE', 'APPLICATION']);
    for (const t of r.templates) expect(t.fields.length).toBeLessThanOrEqual(8);
    expect(r.enums.CLASSIFICATION.map((v: any) => v.code)).toEqual(['TOP_SECRET', 'SECRET', 'RESTRICTED', 'PUBLIC']);
    expect(r.enums.LIFECYCLE).toHaveLength(5);
  });
});

describe('creating and sending a request', () => {
  it('is the work of the office; a recipient must be the manager or an authorised person of the department', async () => {
    const rec = (await admin.get(`/inventory/recipients?departmentId=${dept.id}`)).body;
    expect(rec.length).toBeGreaterThan(0);
    const body = { templateType: 'DATA', departmentId: dept.id, recipientUserId: rec[0].id, dueAt: tomorrow() };
    expect((await manager.post('/inventory/requests', body)).status).toBe(403);
    expect((await viewer.post('/inventory/requests', body)).status).toBe(403);
    expect((await admin.post('/inventory/requests', { ...body, templateType: 'OTHER' })).body.code).toBe('invalid_template_type');
    expect((await admin.post('/inventory/requests', { ...body, dueAt: '2020-01-01' })).body.code).toBe('due_date_in_past');
    expect((await admin.post('/inventory/requests', { ...body, recipientUserId: other.user.id })).body.code).toBe('recipient_not_eligible');
    const id = await newRequest('DATA');
    // a draft is the office's: the manager does not see it before it is sent
    expect((await manager.get(`/inventory/requests/${id}`)).status).toBe(404);
    expect((await admin.post(`/inventory/requests/${id}/send`)).status).toBe(200);
    expect((await admin.post(`/inventory/requests/${id}/send`)).status).toBe(409);
    const d = await detail(manager, id);
    expect(d.status).toBe('SENT');
    expect(d.actions.fill).toBe(true);
    expect((await other.get(`/inventory/requests/${id}`)).status).toBe(404);
    expect((await manager.get('/inventory/requests')).body.rows.map((r: any) => r.id)).toContain(id);
    expect((await other.get('/inventory/requests')).body.rows).toHaveLength(0);
    expect((await viewer.get('/inventory/requests')).status).toBe(403);
  });

  it('warns the office about another open request for the same department and template', async () => {
    const rec = (await admin.get(`/inventory/recipients?departmentId=${dept.id}`)).body;
    const r = await admin.post('/inventory/requests', { templateType: 'DATA', departmentId: dept.id, recipientUserId: rec[0].id, dueAt: tomorrow() });
    expect(r.body.openDuplicates.length).toBeGreaterThan(0);
  });
});

describe('data architecture: from the manager to the repository', () => {
  let id: string;
  let itemId: string;
  it('saves an incomplete draft, but never a value outside a closed list or a source of the wrong kind', async () => {
    id = await sent('DATA');
    const bad = await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { name_ar: 'الموظف', classification: 'CONFIDENTIAL' } });
    expect(bad.status).toBe(400);
    expect(bad.body.params.errors[0]).toMatchObject({ field: 'classification', code: 'invalid_choice' });
    const draft = await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { name_ar: 'الموظف إدخال', source_ref: unit } });
    expect(draft.status).toBe(201);
    itemId = draft.body.id;
    const d = await detail(manager, id);
    expect(d.status).toBe('IN_PROGRESS');
    // the source must be an application or a data store: an organization unit is refused when the request is sent
    expect(d.errors.map((e: any) => e.code)).toEqual(expect.arrayContaining(['required', 'wrong_reference_type']));
    const sub = await manager.post(`/inventory/requests/${id}/submit`);
    expect(sub.status).toBe(400);
    expect(sub.body.code).toBe('inventory_validation_failed');
  });

  it('is sent once complete, is then read only, and the office can return it with notes', async () => {
    const put = await manager.put(`/inventory/requests/${id}/items/${itemId}`, {
      operation: 'CREATE',
      payload: {
        name_ar: 'الموظف إدخال',
        description_ar: 'بيانات الموظف الأساسية في الجهة',
        classification: 'RESTRICTED',
        source_ref: provider,
        attributes: [{ attribute_name_ar: 'الرقم الوظيفي', attribute_description: 'رقم يعرف الموظف داخل الجهة', data_type: 'TEXT', attribute_classification: 'SECRET' }],
      },
    });
    expect(put.status).toBe(200);
    expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
    expect((await detail(manager, id)).status).toBe('UNDER_REVIEW');
    expect((await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: {} })).status).toBe(409);
    expect((await manager.post(`/inventory/requests/${id}/approve`)).status).toBe(403);
    expect((await architect.post(`/inventory/requests/${id}/return`, { notes: 'short' })).body.code).toBe('return_notes_required');
    expect((await architect.post(`/inventory/requests/${id}/return`, { notes: 'Please add the description of the source system.' })).status).toBe(200);
    const d = await detail(manager, id);
    expect(d.status).toBe('RETURNED');
    expect(d.returnNotes).toMatch(/source system/);
    expect(d.actions.submit).toBe(true);
    expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
  });

  it('writes the entity, its attribute and its source in the repository when approved, once and for all', async () => {
    const before = (await admin.get('/repository/objects?q=' + encodeURIComponent('الموظف إدخال'))).body.rows;
    expect(before).toHaveLength(0); // nothing reached the repository before the approval
    const res = await architect.post(`/inventory/requests/${id}/approve`);
    expect(res.status).toBe(200);
    expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(409);
    const found = (await admin.get('/repository/objects?q=' + encodeURIComponent('الموظف إدخال'))).body.rows;
    expect(found).toHaveLength(1);
    const entity = (await admin.get(`/repository/objects/${found[0].id}`)).body;
    expect(entity.typeKey).toBe('data_object');
    expect(entity.attributes.classification_level).toBe('restricted');
    expect(entity.attributes.owner).toBeTruthy();
    expect(entity.outgoing.map((r: any) => r.relation)).toContain('composition');
    expect(entity.incoming.map((r: any) => r.relation)).toContain('access'); // the application reads the entity
    const d = await detail(admin, id);
    expect(d.status).toBe('APPLIED');
    expect(d.items[0].appliedIds.length).toBe(2);
    expect(d.events.map((e: any) => e.action)).toEqual(expect.arrayContaining(['created', 'sent', 'submitted', 'returned', 'applied']));
  });

  it('refuses a data entity that already exists, here and in the same request', async () => {
    const id2 = await sent('DATA');
    const item = { operation: 'CREATE', payload: { name_ar: 'الموظف  إدخال', description_ar: 'نفس الاسم بمسافات زائدة', classification: 'PUBLIC' } };
    expect((await manager.post(`/inventory/requests/${id2}/items`, item)).status).toBe(201);
    const d = await detail(manager, id2);
    expect(d.errors.map((e: any) => e.code)).toContain('duplicate_existing');
    const id3 = await sent('DATA');
    const twin = { operation: 'CREATE', payload: { name_ar: 'كيان توأم', description_ar: 'وصف الكيان التوأم', classification: 'PUBLIC' } };
    await manager.post(`/inventory/requests/${id3}/items`, twin);
    await manager.post(`/inventory/requests/${id3}/items`, twin);
    expect((await detail(manager, id3)).errors.map((e: any) => e.code)).toContain('duplicate_in_request');
  });
});

describe('an empty request, the due date and the extension', () => {
  it('needs the declaration "nothing to inventory" with a reason, and the office can extend the date', async () => {
    const id = await sent('APPLICATION');
    expect((await manager.post(`/inventory/requests/${id}/submit`)).body.code).toBe('inventory_empty');
    expect((await manager.put(`/inventory/requests/${id}/no-items`, { reason: 'short' })).body.code).toBe('no_items_reason_required');
    expect((await manager.put(`/inventory/requests/${id}/no-items`, { reason: 'The department runs no applications of its own.' })).status).toBe(200);
    expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
    expect((await admin.post(`/inventory/requests/${id}/extend`, { dueAt: '2020-01-01' })).body.code).toBe('due_date_in_past');
    const later = new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10);
    expect((await admin.post(`/inventory/requests/${id}/extend`, { dueAt: later, note: 'More time' })).status).toBe(200);
    expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200); // closes without creating anything
    expect((await detail(admin, id)).status).toBe('APPLIED');
  });
});

describe('beneficiary experience', () => {
  it('creates the journey, the stage, the gap and the opportunity with their relationships', async () => {
    const id = await sent('EXPERIENCE');
    const base = { journey_ref: { name: 'رحلة تقديم شكوى' }, stage_ref: { name: 'المتابعة' }, gap_description: 'لا يمكن معرفة حالة الشكوى', improvement_description: 'إتاحة متابعة الحالة إلكترونيًا', expected_impact: 'HIGH' };
    // a stage cannot be an existing one when the journey is new
    const orphan = await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { ...base, stage_ref: { id: unit } } });
    expect(orphan.status).toBe(201);
    expect((await detail(manager, id)).errors.map((e: any) => e.code)).toEqual(expect.arrayContaining(['wrong_reference_type']));
    const item = (await detail(manager, id)).items[0].id;
    expect((await manager.put(`/inventory/requests/${id}/items/${item}`, { operation: 'CREATE', payload: { ...base, priority: 'URGENT' } })).body.params.errors[0].code).toBe('invalid_choice');
    expect((await manager.put(`/inventory/requests/${id}/items/${item}`, { operation: 'CREATE', payload: { ...base, priority: 'MEDIUM' } })).status).toBe(200);
    expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
    expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200);
    const journey = (await admin.get('/repository/objects?q=' + encodeURIComponent('رحلة تقديم شكوى'))).body.rows[0];
    expect(journey.typeKey).toBe('beneficiary_journey');
    const j = (await admin.get(`/repository/objects/${journey.id}`)).body;
    expect(j.outgoing.map((r: any) => r.relation)).toContain('composition');
    const gap = (await admin.get('/repository/objects?q=' + encodeURIComponent('لا يمكن معرفة حالة الشكوى'))).body.rows[0];
    const g = (await admin.get(`/repository/objects/${gap.id}`)).body;
    expect(g.incoming.map((r: any) => r.relation)).toEqual(expect.arrayContaining(['association']));
    const opp = (await admin.get('/repository/objects?q=' + encodeURIComponent('إتاحة متابعة الحالة'))).body.rows[0];
    expect(opp.typeKey).toBe('improvement_opportunity');
    expect((await admin.get(`/repository/objects/${opp.id}`)).body.attributes).toMatchObject({ expected_impact: 'high', priority: 'medium' });
  });
});

describe('application architecture', () => {
  it('creates the application with its technical owner and the direction provider to consumer, without repeating a relationship', async () => {
    const id = await sent('APPLICATION');
    const app = { name: 'نظام الحضور والانصراف', description: 'يسجل حضور الموظفين وانصرافهم', application_category: 'SUPPORT', technical_owner_id: unit, criticality: 'HIGH', lifecycle_status: 'ACTIVE', provider_refs: [provider], consumer_refs: [] };
    expect((await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { ...app, provider_refs: ['not-an-id'] } })).status).toBe(201);
    const first = (await detail(manager, id)).items[0];
    expect((await manager.put(`/inventory/requests/${id}/items/${first.id}`, { operation: 'CREATE', payload: { ...app, lifecycle_status: 'RETIRED' } })).status).toBe(200);
    expect((await detail(manager, id)).errors.map((e: any) => e.code)).toContain('retired_no_new_links');
    expect((await manager.put(`/inventory/requests/${id}/items/${first.id}`, { operation: 'CREATE', payload: app })).status).toBe(200);
    // a second record proposed in the same request, consuming from the first one
    const second = await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { ...app, name: 'نظام التقارير', description: 'يعرض تقارير الحضور', provider_refs: [`item:${first.id}`] } });
    expect(second.status).toBe(201);
    expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
    expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200);
    const att = (await admin.get('/repository/objects?q=' + encodeURIComponent('نظام الحضور'))).body.rows[0];
    const a = (await admin.get(`/repository/objects/${att.id}`)).body;
    expect(a.attributes).toMatchObject({ app_category: 'support', criticality: 'high', app_status: 'active', lifecycle: 'active' });
    expect(a.incoming.map((r: any) => `${r.relation}`)).toEqual(expect.arrayContaining(['assignment', 'flow']));
    const rep = (await admin.get('/repository/objects?q=' + encodeURIComponent('نظام التقارير'))).body.rows[0];
    const r = (await admin.get(`/repository/objects/${rep.id}`)).body;
    expect(r.incoming.filter((x: any) => x.relation === 'flow')).toHaveLength(1);
  });
});

describe('reassigning, the field help and the audit trail', () => {
  it('lets the reviewer reassign to an eligible person only, explains a field, and logs what happened', async () => {
    const id = await sent('DATA');
    expect((await architect.post(`/inventory/requests/${id}/reassign`, { recipientUserId: other.user.id })).body.code).toBe('recipient_not_eligible');
    expect((await manager.post(`/inventory/requests/${id}/reassign`, { recipientUserId: manager.user.id })).status).toBe(403);
    const help = await manager.post('/inventory/explain', { templateType: 'DATA', field: 'classification', locale: 'ar' });
    expect(help.status).toBe(200);
    expect(help.body.text.length).toBeGreaterThan(10);
    expect((await manager.post('/inventory/explain', { templateType: 'DATA', field: 'nope' })).status).toBe(404);
    const log = (await admin.get('/admin/audit?action=inventory.applied')).body;
    expect(JSON.stringify(log)).toContain('inventory.applied');
  });
});

describe('review date, the whole office, deleting a request, and dictation', () => {
  it('reflects the review date on the roadmap, in its year', async () => {
    const rec = (await admin.get(`/inventory/recipients?departmentId=${dept.id}`)).body;
    const base = { templateType: 'DATA', departmentId: dept.id, recipientUserId: rec[0].id, dueAt: tomorrow() };
    expect((await admin.post('/inventory/requests', { ...base, reviewAt: '2020-01-01' })).body.code).toBe('review_date_in_past');
    expect((await admin.post('/inventory/requests', { ...base, reviewAt: 'next year' })).body.code).toBe('invalid_review_date');
    const r = await admin.post('/inventory/requests', { ...base, reviewAt: '2028-05-01' });
    expect(r.status).toBe(201);
    const road = (await architect.get('/architecture/roadmap')).body;
    const y = road.years.find((x: any) => x.year === 2028);
    const item = y.items.find((i: any) => i.kind === 'inventory_review' && i.href === `/inventory/${r.body.id}`);
    expect(item).toBeTruthy();
    expect(item.date).toBe('2028-05-01');
    expect((await detail(admin, r.body.id)).reviewAt).toBe('2028-05-01');
  });

  it('shows every request to every member of the office, with who it waits for, and lets them filter their own', async () => {
    const id = await sent('APPLICATION');
    const asArchitect = (await architect.get('/inventory/requests?limit=200')).body.rows;
    const row = asArchitect.find((x: any) => x.id === id);
    expect(row).toBeTruthy();
    expect(row.waitingFor).toBe('recipient');
    expect((await architect.get(`/inventory/requests/${id}`)).status).toBe(200);
    expect((await architect.get(`/inventory/requests/${id}`)).body.events.length).toBeGreaterThan(1);
    const mine = (await architect.get('/inventory/requests?createdByMe=1&limit=200')).body.rows;
    expect(mine.find((x: any) => x.id === id)).toBeUndefined();
    expect((await admin.get('/inventory/requests?createdByMe=1&limit=200')).body.rows.find((x: any) => x.id === id)).toBeTruthy();
    expect((await architect.get('/inventory/requests?status=SENT&limit=200')).body.rows.every((x: any) => x.status === 'SENT')).toBe(true);
  });

  it('deletes a request with its records and events, only for the office, and never gives its number again', async () => {
    const id = await newRequest('DATA');
    const number = (await detail(admin, id)).number;
    expect((await manager.del(`/inventory/requests/${id}`)).status).toBe(403);
    expect((await admin.post(`/inventory/requests/${id}/send`)).status).toBe(200);
    await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { name_ar: 'سجل سيحذف' } });
    expect((await admin.del(`/inventory/requests/${id}?withObjects=1`)).body.code).toBe('inventory_not_applied');
    const res = await architect.del(`/inventory/requests/${id}`);
    expect(res.status).toBe(200);
    expect((await admin.get(`/inventory/requests/${id}`)).status).toBe(404);
    const again = await newRequest('DATA');
    expect((await detail(admin, again)).number).toBeGreaterThan(number);
  });

  it('deletes an applied request with what it wrote, but keeps what somebody else linked, and touches no other request', async () => {
    const make = async (name: string) => {
      const id = await sent('DATA');
      await manager.post(`/inventory/requests/${id}/items`, {
        operation: 'CREATE',
        payload: { name_ar: name, description_ar: `وصف ${name}`, classification: 'PUBLIC', source_ref: provider, attributes: [{ attribute_name_ar: `سمة ${name}`, attribute_description: 'وصف السمة هنا', data_type: 'TEXT' }] },
      });
      expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
      expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200);
      return id;
    };
    const find = async (q: string, type = 'data_object') => (await admin.get('/repository/objects?q=' + encodeURIComponent(q))).body.rows.filter((o: any) => o.typeKey === type);
    const a = await make('كيان يحذف مع طلبه');
    const b = await make('كيان يبقى مع طلبه');
    expect(await find('كيان يحذف مع طلبه')).toHaveLength(1);
    // somebody links the first entity to another element after the inventory: that link is not the request's
    const keep = (await find('كيان يحذف مع طلبه'))[0].id;
    const other = (await architect.post('/repository/objects', { typeKey: 'data_object', name: 'Outside Entity', nameAr: 'كيان خارجي', description: 'An entity made outside the inventory.' })).body.id;
    expect((await architect.post('/repository/relationships', { relation: 'association', sourceId: other, targetId: keep })).status).toBe(201);
    const imp = (await admin.get(`/inventory/requests/${a}/deletion-impact`)).body;
    expect(imp.objects.length).toBe(2);
    const risky = imp.objects.find((o: any) => o.id === keep);
    expect(risky.level).toBe('risky');
    expect(risky.dependents.relationships).toBe(1);
    expect(risky.dependents.linked.map((x: any) => x.name)).toContain('Outside Entity');
    expect(imp.objects.find((o: any) => o.id !== keep).level).toBe('safe');
    const res = await admin.del(`/inventory/requests/${a}?withObjects=1`);
    expect(res.status).toBe(200);
    expect(res.body.elementsKept.map((e: any) => e.id)).toContain(keep);
    expect((await admin.get(`/inventory/requests/${a}`)).status).toBe(404);
    // the attribute (nobody else touched it) went; the entity somebody linked stayed, and its link too
    expect(await find('سمة كيان يحذف مع طلبه', 'data_attribute')).toHaveLength(0);
    expect(await find('كيان يحذف مع طلبه')).toHaveLength(1);
    expect((await admin.get(`/repository/objects/${keep}`)).body.incoming.length).toBe(1);
    // the other request and what it wrote are untouched
    expect((await detail(admin, b)).status).toBe('APPLIED');
    expect(await find('كيان يبقى مع طلبه')).toHaveLength(1);
    expect(await find('سمة كيان يبقى مع طلبه', 'data_attribute')).toHaveLength(1);
    // and deleting the second one with its elements takes them
    expect((await admin.del(`/inventory/requests/${b}?withObjects=1`)).body.elementsKept).toEqual([]);
    expect(await find('كيان يبقى مع طلبه')).toHaveLength(0);
    expect(await find('سمة كيان يبقى مع طلبه', 'data_attribute')).toHaveLength(0);
  });

  it('lets the manager of a department use the voice button of the description, not everybody', async () => {
    const m = await manager.post('/smart-create/transcribe?language=ar', {});
    expect(m.status).not.toBe(403); // the speech service is not connected in the tests: 503, but the person is allowed
    expect((await viewer.post('/smart-create/transcribe?language=ar', {})).status).toBe(403);
    expect((await manager.get('/smart-create/status')).status).toBe(200);
  });
});

describe('unique code, what needs me, and opportunities to build relationships', () => {
  it('gives every request a unique code and finds it by the code', async () => {
    const a = await newRequest('DATA');
    const b = await newRequest('EXPERIENCE');
    const da = await detail(admin, a);
    const db = await detail(admin, b);
    expect(da.code).toMatch(/^INV-\d{4}-\d{4}$/);
    expect(db.code).not.toBe(da.code);
    const found = (await admin.get(`/inventory/requests?q=${da.code}`)).body.rows;
    expect(found.map((x: any) => x.id)).toEqual([a]);
    expect((await admin.get('/inventory/requests?q=Applications')).status).toBe(200); // the search over several columns works
  });

  it('counts what waits for the manager and for each member of the office, from the database', async () => {
    const before = (await manager.get('/inventory/attention')).body.count;
    const id = await sent('APPLICATION');
    const m = (await manager.get('/inventory/attention')).body;
    expect(m.count).toBe(before + 1);
    expect(m.items.find((x: any) => x.id === id).reason).toBe('new');
    expect((await other.get('/inventory/attention')).body.count).toBe(0);
    const reviewBefore = (await architect.get('/inventory/attention')).body.counts.review;
    await manager.put(`/inventory/requests/${id}/no-items`, { reason: 'Nothing to inventory in this department.' });
    await manager.post(`/inventory/requests/${id}/submit`);
    const a = (await architect.get('/inventory/attention')).body;
    expect(a.counts.review).toBe(reviewBefore + 1);
    expect(a.items.find((x: any) => x.id === id).reason).toBe('review');
    expect((await manager.get('/inventory/attention')).body.count).toBe(before);
    const draft = await newRequest('DATA'); // a draft I made waits for me, not for a colleague
    expect((await admin.get('/inventory/attention')).body.items.find((x: any) => x.id === draft).reason).toBe('draft');
    expect((await architect.get('/inventory/attention')).body.items.find((x: any) => x.id === draft)).toBeUndefined();
    expect((await viewer.get('/inventory/attention')).body.count).toBe(0);
  });

  it('proposes links for what an applied request wrote, only those the metamodel allows, and only for the office', async () => {
    const app = await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Employee Roster System', nameAr: 'نظام Roster Employee', description: 'Keeps the roster of employees.', attributes: { owner: 'Inventory Ops Unit' } });
    expect(app.status).toBe(201);
    const id = await sent('DATA');
    await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { name_ar: 'Employee Roster Entity', description_ar: 'The roster of employees', classification: 'PUBLIC' } });
    expect((await architect.post(`/inventory/requests/${id}/suggestions`)).body.code).toBe('inventory_not_applied_yet');
    expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
    expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200);
    expect((await manager.post(`/inventory/requests/${id}/suggestions`)).status).toBe(403);
    const res = (await architect.post(`/inventory/requests/${id}/suggestions`)).body;
    expect(res.subjects).toHaveLength(1);
    const link = res.subjects[0].links.find((l: any) => l.id === app.body.id);
    expect(link).toMatchObject({ relation: 'access', direction: 'in' }); // an application reads the entity
    expect(res.subjects[0].viewpoints.length).toBeGreaterThan(0);
    // what already exists is not proposed again
    expect((await architect.post('/repository/relationships', { relation: 'access', sourceId: app.body.id, targetId: res.subjects[0].id })).status).toBe(201);
    const again = (await architect.post(`/inventory/requests/${id}/suggestions`)).body;
    expect(again.subjects[0].links.find((l: any) => l.id === app.body.id && l.relation === 'access')).toBeUndefined();
  });
});

describe('the dashboard of the office carries the inventory requests in its five boxes', () => {
  it('puts a request under review in "needs intervention", an overdue-free open one on track and an applied one done', async () => {
    const before = (await admin.get('/dashboard/ea')).body.projects;
    const id = await sent('APPLICATION');
    const running = (await admin.get('/dashboard/ea')).body.projects;
    expect(running.counts.onTrack).toBe(before.counts.onTrack + 1);
    expect(running.counts.all).toBe(before.counts.all + 1);
    await manager.put(`/inventory/requests/${id}/no-items`, { reason: 'Nothing to inventory in this department.' });
    await manager.post(`/inventory/requests/${id}/submit`);
    const review = (await architect.get('/dashboard/ea')).body.projects;
    const item = review.items.attention.find((x: any) => x.id === id);
    expect(item).toMatchObject({ kind: 'inventory', reason: 'inv_review', href: `/inventory/${id}` });
    expect(item.code).toMatch(/^INV-/);
    expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200);
    const done = (await architect.get('/dashboard/ea')).body.projects;
    expect(done.items.done.find((x: any) => x.id === id)?.reason).toBe('inv_applied');
  });
});

describe('deleting an element leaves nothing that points at it', () => {
  it('cleans the records of inventory requests, the history of what a request wrote, and the drawings', async () => {
    const makeApp = async (name: string) => (await architect.post('/repository/objects', { typeKey: 'application_component', name, nameAr: name, description: `The ${name} for the cleaning test.`, attributes: { owner: 'Inventory Ops Unit' } })).body.id as string;
    // 1) a request that is applied and wrote an element: deleting that element removes it from the request, and the request still works
    const id = await sent('APPLICATION');
    await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { name: 'مطبّق سيحذف تطبيقه', description: 'تطبيق سيُحذف بعد الاعتماد', application_category: 'CORE', technical_owner_id: unit, criticality: 'LOW', lifecycle_status: 'ACTIVE', provider_refs: [], consumer_refs: [] } });
    expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
    expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200);
    const written = (await admin.get(`/inventory/requests/${id}`)).body.items[0].appliedIds[0];
    // a drawing that shows it
    const diagram = await architect.post('/diagrams', { name: 'Cleaning drawing', viewpointKey: 'application_cooperation', objectIds: [written, provider] });
    expect(diagram.status).toBe(201);
    expect((await admin.del(`/repository/objects/${written}`)).status).toBe(200);
    const after = (await admin.get(`/inventory/requests/${id}`)).body;
    expect(after.items[0].appliedIds).toEqual([]);
    expect(after.items[0].appliedObjectId).toBeNull();
    expect((await admin.get(`/inventory/requests/${id}/deletion-impact`)).body.objects).toEqual([]);
    const d = (await architect.get(`/diagrams/${diagram.body.id}`)).body;
    expect(JSON.stringify(d)).not.toContain(written);
    // 2) a request still being filled, that picked an application as a source and as the existing one to link: both go when the application is deleted
    const target = await makeApp('Doomed application');
    const id2 = await sent('DATA');
    const item = await manager.post(`/inventory/requests/${id2}/items`, { operation: 'CREATE', payload: { name_ar: 'كيان مرتبط بتطبيق سيحذف', description_ar: 'وصف', classification: 'PUBLIC', source_ref: target } });
    expect(item.status).toBe(201);
    const id3 = await sent('APPLICATION');
    await manager.post(`/inventory/requests/${id3}/items`, { operation: 'LINK', targetObjectId: target, payload: {} });
    expect((await admin.del(`/repository/objects/${target}`)).status).toBe(200);
    const d2 = (await manager.get(`/inventory/requests/${id2}`)).body;
    expect(d2.items[0].payload.source_ref).toBeNull();
    const d3 = (await manager.get(`/inventory/requests/${id3}`)).body;
    expect(d3.items[0].targetObjectId).toBeNull();
    expect(d3.errors.map((e: any) => e.code)).toContain('target_missing');
    expect((await manager.post(`/inventory/requests/${id3}/submit`)).status).toBe(400);
  });
});


describe('deleting a request with a core element, after the warning', () => {
  it('keeps a risky element unless the person names it, then deletes it with its links; an element a decision depends on never goes', async () => {
    const make = async (name: string) => {
      const id = await sent('DATA');
      await manager.post(`/inventory/requests/${id}/items`, { operation: 'CREATE', payload: { name_ar: name, description_ar: `وصف ${name}`, classification: 'PUBLIC' } });
      expect((await manager.post(`/inventory/requests/${id}/submit`)).status).toBe(200);
      expect((await architect.post(`/inventory/requests/${id}/approve`)).status).toBe(200);
      const ent = (await admin.get(`/inventory/requests/${id}`)).body.items[0].appliedIds[0] as string;
      return { id, ent };
    };
    const outside = (await architect.post('/repository/objects', { typeKey: 'data_object', name: 'Another Outside Entity', nameAr: 'كيان خارجي آخر', description: 'An entity outside the inventory.' })).body.id;
    // a request whose element something else depends on: kept without the person's word, deleted with it
    const a = await make('كيان أساسي واحد');
    expect((await architect.post('/repository/relationships', { relation: 'association', sourceId: outside, targetId: a.ent })).status).toBe(201);
    const kept = await admin.del(`/inventory/requests/${a.id}?withObjects=1`);
    expect(kept.body.elementsKept.map((x: any) => x.reason)).toEqual(['has_dependents']);
    const b = await make('كيان أساسي اثنان');
    expect((await architect.post('/repository/relationships', { relation: 'association', sourceId: outside, targetId: b.ent })).status).toBe(201);
    const forced = await admin.del(`/inventory/requests/${b.id}?withObjects=1&force=${b.ent}`);
    expect(forced.status).toBe(200);
    expect(forced.body.elementsKept).toEqual([]);
    expect((await admin.get(`/repository/objects/${b.ent}`)).status).toBe(404);
    const left = (await admin.get(`/repository/objects/${outside}`)).body.outgoing;
    expect(left).toHaveLength(1); // the link of the deleted element went with it, the other one stays
    expect(JSON.stringify(left)).toContain(a.ent);
    expect(JSON.stringify(left)).not.toContain(b.ent);
    // an element an architecture decision depends on is never deleted, even when named
    const c = await make('كيان يعتمد عليه قرار');
    const dec = await architect.post('/decisions', {
      title: 'Keep the entity as the single source',
      context: 'The entity is used by several services, so a decision about it is recorded in the register.',
      options: [
        { name: 'Keep it', description: 'One entity for everybody in the organization', consequences: 'Simple', scores: [5, 4] },
        { name: 'Split it', description: 'One entity per service of the organization', consequences: 'Many copies', scores: [2, 3] },
      ],
      decision: 'Keep one entity.',
      rationale: 'One owner and one meaning is cheaper to keep right than many copies of it in many places.',
      consequences: 'Simpler data.',
      tradeoffs: 'We accept less freedom per service.',
      characteristics: ['maintainability'],
      structural: false,
      criteria: [{ name: 'Simplicity', weight: 0.5 }, { name: 'Cost', weight: 0.5 }],
      admPhase: 'C',
      revisitDate: '2099-01-01',
      elementIds: [c.ent],
    });
    expect(dec.status, JSON.stringify(dec.body)).toBe(201);
    const impact = (await admin.get(`/inventory/requests/${c.id}/deletion-impact`)).body.objects[0];
    expect(impact.level).toBe('blocked');
    expect(impact.dependents.decisions.length).toBe(1);
    const refused = await admin.del(`/inventory/requests/${c.id}?withObjects=1&force=${c.ent}`);
    expect(refused.body.elementsKept.map((x: any) => x.reason)).toEqual(['has_decisions']);
    expect((await admin.get(`/repository/objects/${c.ent}`)).status).toBe(200);
  });
});

describe('every other place that remembers an element', () => {
  it('drops the items of an open change set and a draft proposal that name a deleted element', async () => {
    const target = (await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Soon Gone App', nameAr: 'تطبيق سيزول', description: 'An application that is deleted while a change set mentions it.', attributes: { owner: 'Inventory Ops Unit' } })).body.id;
    const keep = (await architect.post('/repository/objects', { typeKey: 'application_component', name: 'Staying App', nameAr: 'تطبيق يبقى', description: 'An application that stays.', attributes: { owner: 'Inventory Ops Unit' } })).body.id;
    const cs = await architect.post('/governance/change-sets', { title: 'Mentions a doomed element', description: 'A draft change set that mentions an element that will be deleted.' });
    expect((await architect.post(`/governance/change-sets/${cs.body.id}/items`, { op: 'create_relationship', payload: { relation: 'flow', sourceId: keep, targetId: target } })).status).toBe(201);
    expect((await architect.post(`/governance/change-sets/${cs.body.id}/items`, { op: 'update_object', targetId: keep, payload: { description: 'Updated description of the staying app.' } })).status).toBe(201);
    expect((await admin.del(`/repository/objects/${target}`)).status).toBe(200);
    const after = (await architect.get(`/governance/change-sets/${cs.body.id}`)).body;
    expect(after.items.map((i: any) => i.op)).toEqual(['update_object']); // only the item about the deleted element left
  });

  it('refuses to delete a department that an inventory request still uses, and says what holds it', async () => {
    const sub = await admin.post('/departments', { nameAr: 'إدارة اختبار الحذف', nameEn: 'Delete Test Dept', managerId: manager.user.id, advisorId: architect.user.id, budget: 1000, scope: 'Scope of the test department', directions: 'Directions of it', characteristics: 'Characteristics of it' });
    expect(sub.status).toBe(201);
    const rec = (await admin.get(`/inventory/recipients?departmentId=${sub.body.id}`)).body;
    const r = await admin.post('/inventory/requests', { templateType: 'DATA', departmentId: sub.body.id, recipientUserId: rec[0].id, dueAt: tomorrow() });
    expect(r.status).toBe(201);
    const del = await admin.del(`/departments/${sub.body.id}`);
    expect(del.status).toBe(409);
    expect(del.body.code).toBe('department_in_use');
    expect(del.body.params.inventories).toBe(1);
    expect((await admin.del(`/inventory/requests/${r.body.id}`)).status).toBe(200);
    expect((await admin.del(`/departments/${sub.body.id}`)).status).toBe(200);
  });
});
