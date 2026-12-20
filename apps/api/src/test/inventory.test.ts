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
