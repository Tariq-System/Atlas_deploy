import * as http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

/** A fake Ollama endpoint. `mode` decides what the "model" answers to the generation prompt. */
let ai: http.Server;
let aiUrl = '';
let mode: 'valid' | 'invalid_json' | 'atomic' | 'down' = 'valid';
let generationCalls = 0;
let reviewCalls = 0;

const YEAR = new Date().getFullYear();
const NEXT = YEAR + 1;
const eNumber = (prompt: string, type: string, name: string): string | null => {
  const m = prompt.match(new RegExp(`^E(\\d+)\\. \\[${type}\\] ${name}`, 'm'));
  return m ? `E${m[1]}` : null;
};

function proposal(prompt: string, kind: 'valid' | 'atomic') {
  if (kind === 'atomic') {
    return {
      objects: [
        { id: 'n1', type: 'stakeholder', name: 'Atomic Clash Stakeholder', nameAr: 'صاحب مصلحة التعارض', description: 'يتعارض عند التطبيق', reason: 'للاختبار' },
        { id: 'n2', type: 'application_component', name: 'Atomic Probe System', nameAr: 'نظام الاختبار الذري', description: 'نظام للاختبار', reason: 'للاختبار' },
      ],
      relationships: [],
      diagram: { reason: 'مخطط النظام' },
      impact: { summary: 'أثر محدود', reason: 'نظام جديد' },
      roadmap: [{ id: 'w1', title: 'Atomic phase', titleAr: 'مرحلة ذرية', date: `${NEXT}-02-01`, after: null, description: 'مرحلة', reason: 'بداية' }],
      governance: { changeSetTitle: 'إنشاء نظام الاختبار الذري', workflow: 'standard_change', approverRoles: ['architect'], reason: 'سياسة' },
      decisions: [{ title: 'اعتماد النظام الذري', context: 'سياق كاف للقرار', decision: 'نعتمد النظام الجديد', rationale: 'سبب كاف لاعتماد هذا القرار المعماري الجديد', consequences: 'أثر على التشغيل', tradeoffs: 'نتنازل عن السرعة مقابل الجودة', options: [{ name: 'بناء', description: 'بناء داخلي' }, { name: 'شراء', description: 'شراء جاهز' }], characteristics: ['security'], admPhase: 'C', reason: 'قرار بنيوي' }],
    };
  }
  const portal = eNumber(prompt, 'application_component', 'Beneficiary portal');
  const customer = eNumber(prompt, 'capability', 'Customer management');
  const issue = eNumber(prompt, 'business_process', 'Issue invoice');
  return {
    objects: [
      { id: 'n1', type: 'application_component', name: 'Appointments Booking System', nameAr: 'نظام حجز المواعيد', description: 'نظام لحجز مواعيد المستفيدين', reason: 'النظام المطلوب' },
      { id: 'n2', type: 'application_service', name: 'Appointment booking service', nameAr: 'خدمة حجز المواعيد', description: 'خدمة الحجز', reason: 'تعرض النظام للمستفيدين' },
      { id: 'n3', type: 'capability', reuse: customer, name: 'Customer management', reason: 'قدرة قائمة تغطي المستفيدين' },
      { id: 'n4', type: 'spaceship', name: 'Teleporter', nameAr: 'منقل', description: 'نوع غير موجود', reason: 'خطأ من النموذج' },
      { id: 'n5', type: 'application_component', name: 'Beneficiary portal', nameAr: 'بوابة المستفيدين', description: 'مكرر', reason: 'قد يكون مكررا' },
    ],
    relationships: [
      { relation: 'realization', source: 'n1', target: 'n2', reason: 'النظام يحقق الخدمة' },
      { relation: 'serving', source: 'n2', target: issue, reason: 'الخدمة تخدم العملية' },
      { relation: 'composition', source: 'n1', target: 'n2', reason: 'علاقة غير مسموحة بين هذين النوعين' },
      { relation: 'serving', source: 'n4', target: 'n1', reason: 'تعتمد على عنصر غير صالح' },
      { relation: 'flow', source: 'n1', target: portal, reason: 'تدفق بيانات إلى البوابة' },
    ],
    viewpoints: [{ key: 'application_cooperation', reason: 'تعاون التطبيقات' }, { key: 'physical', reason: 'لا يغطي أي عنصر' }, { key: 'not_a_viewpoint', reason: 'مفتاح خاطئ' }],
    components: [{ key: 'capability', reason: 'قدرة مستخدمة' }],
    template: { key: 'government-services', reason: 'قالب الخدمات الحكومية يناسب' },
    placement: { capability: 'n3', process: issue, reason: 'يخدم قدرة إدارة المستفيدين' },
    diagram: { reason: 'مخطط جاهز' },
    impact: { summary: 'يؤثر على بوابة المستفيدين والفوترة', reason: 'تكامل مباشر' },
    roadmap: [
      { id: 'w1', title: 'Booking analysis', titleAr: 'تحليل الحجز', date: `${NEXT}-03-01`, after: null, description: 'تحليل المتطلبات', reason: 'بداية السلسلة' },
      { id: 'w2', title: 'Booking build', titleAr: 'بناء الحجز', date: `${NEXT}-09-01`, after: 'w1', description: 'بناء النظام', reason: 'بعد التحليل' },
      { id: 'w3', title: 'Booking launch', titleAr: 'إطلاق الحجز', date: '2020-01-01', after: 'w2', description: 'إطلاق', reason: 'تاريخ ماض' },
    ],
    governance: { changeSetTitle: 'إنشاء نظام حجز المواعيد', workflow: 'standard_change', approverRoles: ['architect', 'viewer'], reason: 'سياسة المنشأة' },
    decisions: [
      { title: 'اعتماد نظام جاهز لحجز المواعيد', context: 'الحاجة إلى حجز مواعيد المستفيدين', decision: 'نبني النظام داخليا', rationale: 'البناء الداخلي يسمح بالتكامل مع البوابة القائمة بلا تكلفة ترخيص', consequences: 'حاجة إلى فريق تطوير', tradeoffs: 'نتنازل عن سرعة الإطلاق مقابل التحكم', options: [{ name: 'بناء داخلي', description: 'تطوير داخل الجهة' }, { name: 'شراء جاهز', description: 'منتج تجاري' }], characteristics: ['maintainability', 'unknown_trait'], admPhase: 'C', reason: 'قرار بنيوي' },
    ],
  };
}

let h: Harness;
let admin: Client; // administrator (author of the proposals)
let sara: Client; // architect (approver)
let lina: Client; // viewer
let apps: any;
let infra: any;

beforeAll(async () => {
  ai = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      const body = JSON.parse(raw);
      const system: string = body.messages[0].content;
      const user: string = body.messages[1].content;
      let content: string;
      if (system.includes('You are an enterprise architect. A government organisation')) {
        generationCalls++;
        if (mode === 'down') return void res.writeHead(500).end('down');
        content = mode === 'invalid_json' ? 'Sorry, here is no JSON at all {broken' : '```json\n' + JSON.stringify(proposal(user, mode === 'atomic' ? 'atomic' : 'valid')) + '\n```';
      } else if (system.includes('reviewing a draft architecture proposal')) {
        reviewCalls++;
        content = JSON.stringify({ notes: [{ id: 'o1', verdict: 'ok', note: 'نوع مناسب' }, { id: 'o3', verdict: 'concern', note: 'تأكد من التكرار' }, { id: 'zz', verdict: 'ok', note: 'x' }] });
      } else {
        // the duplicate review of a single element
        content = JSON.stringify({ verdict: 'ok', related: null, reason: 'لا تعارض' });
      }
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ message: { role: 'assistant', content } }));
    });
  });
  await new Promise<void>((r) => ai.listen(0, '127.0.0.1', r));
  aiUrl = `http://127.0.0.1:${(ai.address() as any).port}`;
  h = await startHarness({ aiEnabled: true, aiUrl, aiModel: 'test-model', aiKey: 'test-key' });
  admin = await h.login('theeb.alqahtani');
  sara = await h.login('sara.almutairi');
  lina = await h.login('lina.alqasim');
  const list = (await admin.get('/departments')).body.rows;
  apps = list.find((d: any) => d.nameEn === 'Applications Department');
  infra = list.find((d: any) => d.nameEn === 'Infrastructure Department');
});
afterAll(async () => {
  await h?.close();
  await new Promise((r) => ai?.close(r));
});

let n = 0;
const input = (over: Record<string, unknown> = {}) => ({
  title: `Appointments Booking System ${++n}`,
  description: 'A system that lets beneficiaries book appointments online, reusing the Beneficiary portal, Customer management and the Issue invoice process.',
  mainDepartmentId: apps.id,
  subDepartmentIds: [infra.id],
  ...over,
});
const items = (p: any, kind: string) => p.items.filter((i: any) => i.kind === kind);
const objectCount = async (q: string) => (await admin.get(`/repository/objects?q=${encodeURIComponent(q)}`)).body.rows.length;

describe('input rules', () => {
  it('requires a title, a description of at most 1500 characters and a main department', async () => {
    expect((await admin.post('/smart-create/proposals', input({ title: '' }))).body.code).toBe('title_required');
    expect((await admin.post('/smart-create/proposals', input({ description: '' }))).body.code).toBe('description_required');
    const long = await admin.post('/smart-create/proposals', input({ description: 'x'.repeat(1501) }));
    expect(long.status).toBe(400);
    expect(long.body).toMatchObject({ code: 'description_too_long', params: { max: 1500 } });
    expect((await admin.post('/smart-create/proposals', input({ mainDepartmentId: undefined }))).body.code).toBe('main_department_required');
    expect((await admin.post('/smart-create/proposals', input({ subDepartmentIds: [apps.id] }))).body.code).toBe('sub_department_is_main');
    expect((await admin.post('/smart-create/proposals', input({ mainDepartmentId: '00000000-0000-4000-8000-000000000000' }))).body.code).toBe('department_not_found');
  });

  it('the viewer can read but cannot generate', async () => {
    expect((await lina.get('/smart-create/status')).body).toMatchObject({ aiEnabled: true, maxDescription: 1500 });
    expect((await lina.post('/smart-create/proposals', input())).status).toBe(403);
  });
});

describe('model unavailable', () => {
  it('answers with a clear code and never calls the model when it is not connected', async () => {
    const off = await startHarness({ aiEnabled: false });
    try {
      const c = await off.login('theeb.alqahtani');
      const d = (await c.get('/departments')).body.rows[0];
      expect((await c.get('/smart-create/status')).body.aiEnabled).toBe(false);
      const r = await c.post('/smart-create/proposals', { title: 'A new system', description: 'Something useful for the beneficiaries.', mainDepartmentId: d.id });
      expect(r.status).toBe(503);
      expect(r.body.code).toBe('ai_unavailable');
    } finally {
      await off.close();
    }
  });

  it('a model that fails returns 502 and stores nothing', async () => {
    mode = 'down';
    const before = (await admin.get('/smart-create/proposals')).body.rows.length;
    const r = await admin.post('/smart-create/proposals', input());
    expect(r.status).toBe(502);
    expect(r.body.code).toBe('ai_failed');
    expect((await admin.get('/smart-create/proposals')).body.rows.length).toBe(before);
    mode = 'valid';
  });
});

describe('duplicate warning before the model is asked', () => {
  it('warns with a link to the existing element and refuses to generate until it is confirmed', async () => {
    const check = await admin.post('/smart-create/check', { title: 'Beneficiary portal', description: 'A portal for beneficiaries.' });
    expect(check.status).toBe(200);
    expect(check.body.warning).toBe(true);
    const hit = check.body.matches.find((m: any) => m.name === 'Beneficiary portal');
    expect(hit).toMatchObject({ match: 'exact' });
    expect(hit.id).toBeTruthy();
    const calls = generationCalls;
    const r = await admin.post('/smart-create/proposals', input({ title: 'Beneficiary portal' }));
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('similar_system_exists');
    expect(r.body.params.matches.some((m: any) => m.id === hit.id)).toBe(true);
    expect(generationCalls).toBe(calls);
  });

  it('a clearly new name has no warning', async () => {
    const check = await admin.post('/smart-create/check', { title: 'Zebra Quantum Scheduler', description: 'A scheduler.' });
    expect(check.body.warning).toBe(false);
  });
});

describe('invalid answers from the model', () => {
  it('text that is not JSON is refused, stored nowhere, and written to the audit log as a failure', async () => {
    mode = 'invalid_json';
    const before = (await admin.get('/smart-create/proposals')).body.rows.length;
    const r = await admin.post('/smart-create/proposals', input());
    expect(r.status).toBe(422);
    expect(r.body.code).toBe('ai_invalid_response');
    expect((await admin.get('/smart-create/proposals')).body.rows.length).toBe(before);
    const log = (await admin.get('/admin/audit?action=smart_create.generate_failed')).body;
    expect(log.rows.length).toBeGreaterThan(0);
    mode = 'valid';
  });
});

describe('a valid proposal, its review and its application', () => {
  let p: any;
  let csId: string;
  const title = `Appointments Booking System Main`;

  it('is validated strictly against the metamodel, stored as a draft, and writes nothing to the repository', async () => {
    const r = await admin.post('/smart-create/proposals', input({ title, beneficiaryId: infra.id }));
    expect(r.status).toBe(201);
    p = r.body;
    expect(p.status).toBe('draft');
    expect(p.isProposal).toBe(true);
    expect(p.subDepartments).toHaveLength(1);
    expect(p.extraDepartments.beneficiaryId.id).toBe(infra.id);
    expect(await objectCount('Appointments Booking System')).toBe(0);
    expect(await objectCount('Teleporter')).toBe(0);

    const objs = items(p, 'object');
    const byName = (name: string) => objs.find((o: any) => o.data.name === name);
    // a new element: valid, owned by the main department
    expect(byName('Appointments Booking System')).toMatchObject({ valid: true, status: 'pending' });
    expect(byName('Appointments Booking System').data.attributes.owner).toBe(apps.nameAr);
    // an existing element is reused instead of duplicated
    expect(byName('Customer management').data.existingId).toBeTruthy();
    // a new element with the name of an existing one becomes a reuse of it
    expect(byName('Beneficiary portal').data.existingId).toBeTruthy();
    // an unknown type is flagged and rejected by the system
    const bad = byName('Teleporter');
    expect(bad.valid).toBe(false);
    expect(bad.issues).toContain('unknown_object_type');
    expect(bad).toMatchObject({ status: 'rejected', autoRejected: true });

    const rels = items(p, 'relationship');
    expect(rels.filter((x: any) => x.valid)).toHaveLength(3);
    expect(rels.find((x: any) => x.data.relation === 'composition').valid).toBe(false);
    expect(rels.find((x: any) => x.data.source === bad.id).valid).toBe(false);

    // viewpoints and components must cover the proposed types
    expect(items(p, 'viewpoint').find((x: any) => x.data.key === 'application_cooperation').valid).toBe(true);
    expect(items(p, 'viewpoint').find((x: any) => x.data.key === 'physical').valid).toBe(false);
    expect(items(p, 'viewpoint').some((x: any) => x.data.key === 'not_a_viewpoint')).toBe(false);
    expect(items(p, 'template')[0].data.key).toBe('government-services');

    // the diagram is named after the system; the impact lists what it touches
    expect(items(p, 'diagram')[0].data.name).toBe(title);
    expect(items(p, 'impact')[0].data.affected.length).toBeGreaterThan(0);

    // roadmap: dates and the chain are checked
    const rm = items(p, 'roadmap');
    expect(rm.find((x: any) => x.data.title === 'Booking analysis').valid).toBe(true);
    expect(rm.find((x: any) => x.data.title === 'Booking build').data.after).toBe(rm[0].id);
    expect(rm.find((x: any) => x.data.title === 'Booking launch').issues).toContain('date_in_past');

    // governance: only roles allowed by the policy; decisions keep only known characteristics
    expect(items(p, 'governance')[0].data.approverRoles).toEqual(['architect']);
    expect(items(p, 'decision')[0].data.characteristics).toEqual(['maintainability']);
    expect(p.progress.invalid).toBeGreaterThan(0);
    for (const i of p.items) expect(i.reason.length).toBeGreaterThan(0);
  });

  it('the audit log records the generation', async () => {
    const log = (await admin.get('/admin/audit?action=smart_create.generated')).body;
    expect(log.rows.some((r: any) => r.entity_id === p.id)).toBe(true);
  });

  it('an invalid item cannot be accepted, and an edit that fixes it is validated again', async () => {
    const bad = items(p, 'object').find((o: any) => o.data.name === 'Teleporter');
    const refused = await admin.patch(`/smart-create/proposals/${p.id}/items/${bad.id}`, { status: 'accepted' });
    expect(refused.status).toBe(400);
    expect(refused.body.code).toBe('item_invalid');
    const wrong = await admin.patch(`/smart-create/proposals/${p.id}/items/${bad.id}`, { data: { typeKey: 'still_not_a_type' } });
    expect(wrong.body.items.find((i: any) => i.id === bad.id).valid).toBe(false);
    expect((await admin.patch(`/smart-create/proposals/${p.id}/items/${bad.id}`, { data: { id: 'x' } })).body.code).toBe('item_not_editable');
    const fixed = await admin.patch(`/smart-create/proposals/${p.id}/items/${bad.id}`, { data: { typeKey: 'device', name: 'Check-in kiosk', nameAr: 'جهاز تسجيل الحضور' } });
    const item = fixed.body.items.find((i: any) => i.id === bad.id);
    expect(item.valid).toBe(true);
    expect(item.status).toBe('pending');
    // the relationship that pointed at it is now valid too, but only the reviewer decides about it
    expect(fixed.body.items.find((i: any) => i.kind === 'relationship' && i.data.source === bad.id).issues).not.toContain('invalid_item_reference');
  });

  it('only the author (or an administrator) reviews; the assistant gives a second opinion without changing anything', async () => {
    expect((await sara.patch(`/smart-create/proposals/${p.id}/items/o1`, { status: 'accepted' })).status).toBe(403);
    const r = await admin.post(`/smart-create/proposals/${p.id}/ai-review`);
    expect(r.status).toBe(200);
    expect(reviewCalls).toBe(1);
    expect(r.body.items.find((i: any) => i.id === 'o1').aiReview).toMatchObject({ verdict: 'ok' });
    expect(r.body.items.find((i: any) => i.id === 'o3').aiReview.verdict).toBe('concern');
    expect(r.body.items.find((i: any) => i.id === 'o1').status).toBe('pending');
  });

  it('partial rejection: a rejected element takes its relationships with it, a rejected decision is left out', async () => {
    // submitting while something still waits is refused
    const early = await admin.post(`/smart-create/proposals/${p.id}/submit`);
    expect(early.status).toBe(409);
    expect(early.body.code).toBe('review_incomplete');
    const acc = await admin.post(`/smart-create/proposals/${p.id}/accept-valid`);
    expect(acc.status).toBe(200);
    expect(items(acc.body, 'object').filter((i: any) => i.status === 'accepted').length).toBeGreaterThan(0);

    const second = items(acc.body, 'object').find((o: any) => o.data.name === 'Appointment booking service');
    const rej = await admin.patch(`/smart-create/proposals/${p.id}/items/${second.id}`, { status: 'rejected' });
    const dependents = items(rej.body, 'relationship').filter((r: any) => r.data.source === second.id || r.data.target === second.id);
    expect(dependents.length).toBeGreaterThan(0);
    for (const d of dependents) expect(d.status).toBe('rejected');
    // a relationship cannot be accepted while its element is rejected
    const again = await admin.patch(`/smart-create/proposals/${p.id}/items/${dependents.find((d: any) => d.valid).id}`, { status: 'accepted' });
    expect(again.body.code).toBe('dependency_not_accepted');
    // everything that is left is decided: the kiosk and the invalid items are rejected
    for (const i of rej.body.items.filter((x: any) => x.status === 'pending')) await admin.patch(`/smart-create/proposals/${p.id}/items/${i.id}`, { status: 'rejected' });
    const dec = items(rej.body, 'decision')[0];
    const after = await admin.patch(`/smart-create/proposals/${p.id}/items/${dec.id}`, { status: 'accepted' });
    p = after.body;
    expect(p.progress.accepted).toBeGreaterThan(0);
    expect(p.items.some((i: any) => i.status === 'pending')).toBe(false);
  });

  it('submits ONE change set with only the accepted items; nothing is applied yet', async () => {
    // reject the decision of this proposal to prove that rejected items stay out
    const dec = items(p, 'decision')[0];
    p = (await admin.patch(`/smart-create/proposals/${p.id}/items/${dec.id}`, { status: 'rejected' })).body;
    // the roadmap build step follows the analysis step; accept both (the launch step has a past date and stays rejected)
    const r = await admin.post(`/smart-create/proposals/${p.id}/submit`);
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('submitted');
    csId = r.body.changeSet.id;
    expect(r.body.changeSet.status).toBe('in_review');
    const cs = (await admin.get(`/governance/change-sets/${csId}`)).body;
    expect(cs.source).toBe('ai');
    const created = cs.items.filter((i: any) => i.op === 'create_object').map((i: any) => i.payload.name);
    expect(created).toContain('Appointments Booking System');
    expect(created).not.toContain('Appointment booking service');
    expect(created).not.toContain('Teleporter');
    expect(created).not.toContain('Booking launch');
    expect(created).toContain('Booking analysis');
    expect(cs.items.every((i: any) => i.op !== 'create_relationship' || i.payload.relation !== 'composition')).toBe(true);
    expect(await objectCount('Appointments Booking System')).toBe(0);
    const log = (await admin.get('/admin/audit?action=smart_create.submitted')).body;
    expect(log.rows.some((x: any) => x.entity_id === p.id)).toBe(true);
    // a second submit is refused
    expect((await admin.post(`/smart-create/proposals/${p.id}/submit`)).body.code).toBe('proposal_not_draft');
  });

  it('approval and application stay separate: the author cannot approve; an architect approves, then applies everything at once', async () => {
    const self = await admin.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve' });
    expect(self.status).toBe(403);
    expect((await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve', comment: 'ok' })).status).toBe(200);
    // approved but not applied: still nothing in the repository
    expect(await objectCount('Appointments Booking System')).toBe(0);
    expect((await admin.get(`/smart-create/proposals/${p.id}`)).body.status).toBe('submitted');
    const apply = await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'apply' });
    expect(apply.status).toBe(200);

    expect((await admin.get('/repository/objects?q=Appointments%20Booking%20System')).body.rows.map((o: any) => o.name)).toEqual(['Appointments Booking System']);
    const wps = (await admin.get('/repository/objects?type=work_package')).body.rows;
    expect(wps.map((o: any) => o.name).filter((x: string) => x.startsWith('Booking')).sort()).toEqual(['Booking analysis', 'Booking build']);
    expect(wps.find((o: any) => o.name === 'Booking build').description).toContain('Booking analysis');
    const done = (await admin.get(`/smart-create/proposals/${p.id}`)).body;
    expect(done.status).toBe('applied');
    // the diagram is named after the system and shows the accepted elements
    expect(done.diagram.name).toBe(title);
    const diagram = (await admin.get(`/diagrams/${done.diagram.id}`)).body;
    expect(diagram.nodes.length).toBeGreaterThanOrEqual(3);
    expect(diagram.edges.length).toBeGreaterThanOrEqual(1);
    // the decision was rejected in the review: no decision draft
    expect(done.decisions).toHaveLength(0);
    // the roadmap shows the dated work packages
    const rm = (await admin.get('/architecture/roadmap')).body;
    const titles = rm.years.flatMap((y: any) => y.items.map((i: any) => i.title));
    expect(titles).toContain('Booking analysis');
    // audit
    const log = (await admin.get('/admin/audit?action=smart_create.applied')).body;
    expect(log.rows.some((x: any) => x.entity_id === p.id)).toBe(true);
  });
});

describe('atomic application', () => {
  it('when anything fails at application time nothing is created: no elements, diagram or decisions', async () => {
    mode = 'atomic';
    const title = 'Atomic Probe Title';
    const g = await admin.post('/smart-create/proposals', input({ title }));
    mode = 'valid';
    expect(g.status).toBe(201);
    let p = g.body;
    expect(p.progress.invalid).toBe(0);
    p = (await admin.post(`/smart-create/proposals/${p.id}/accept-valid`)).body;
    expect(p.items.some((i: any) => i.status === 'pending')).toBe(false);
    const sub = await admin.post(`/smart-create/proposals/${p.id}/submit`);
    expect(sub.status).toBe(200);
    const csId = sub.body.changeSet.id;
    // meanwhile somebody creates an element with the same name directly (a type the policy does not govern)
    const clash = await admin.post('/repository/objects', { typeKey: 'stakeholder', name: 'Atomic Clash Stakeholder', description: 'created directly while the proposal waits' });
    expect(clash.status).toBe(201);
    expect((await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve' })).status).toBe(200);
    const apply = await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'apply' });
    expect(apply.status).toBe(409);
    expect(apply.body.code).toBe('apply_failed');
    expect(await objectCount('Atomic Probe System')).toBe(0);
    expect(await objectCount('Atomic phase')).toBe(0);
    const diagrams = (await admin.get('/diagrams')).body;
    expect(diagrams.some((d: any) => d.name === title)).toBe(false);
    const decisions = (await admin.get('/decisions?q=' + encodeURIComponent('اعتماد النظام الذري'))).body;
    expect(decisions.rows).toHaveLength(0);
    expect((await admin.get(`/smart-create/proposals/${p.id}`)).body.status).toBe('submitted');
    expect((await admin.get(`/governance/change-sets/${csId}`)).body.status).toBe('approved');
  });

  it('with all accepted, the decision draft and its links are created together with the elements', async () => {
    mode = 'atomic';
    const g = await admin.post('/smart-create/proposals', input({ title: 'Atomic Full Title' }));
    mode = 'valid';
    // the same model answer names an element that now exists: it is reused, so the proposal is clean
    let p = g.body;
    expect(items(p, 'object').find((o: any) => o.data.name === 'Atomic Clash Stakeholder').data.existingId).toBeTruthy();
    p = (await admin.post(`/smart-create/proposals/${p.id}/accept-valid`)).body;
    const sub = await admin.post(`/smart-create/proposals/${p.id}/submit`);
    const csId = sub.body.changeSet.id;
    expect((await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'approve' })).status).toBe(200);
    expect((await sara.post(`/governance/change-sets/${csId}/transition`, { transition: 'apply' })).status).toBe(200);
    const done = (await admin.get(`/smart-create/proposals/${p.id}`)).body;
    expect(done.status).toBe('applied');
    expect(done.decisions).toHaveLength(1);
    const dec = (await admin.get(`/decisions/${done.decisions[0].id}`)).body;
    expect(dec.status).toBe('draft');
    expect(dec.elements.map((e: any) => e.name)).toContain('Atomic Probe System');
    expect(done.diagram.name).toBe('Atomic Full Title');
  });

  it('shows what the metamodel allows for a relationship and lets the reviewer turn it around', async () => {
    const p = (await admin.post('/smart-create/proposals', input({ title: 'Relationship fix probe' }))).body;
    const rel = items(p, 'relationship').find((x: any) => x.valid);
    // the kinds allowed between the two ends are listed, and the one in use is among them
    expect(rel.allowed.forward).toContain(rel.data.relation);
    expect(Array.isArray(rel.allowed.reverse)).toBe(true);
    // a relation the metamodel does not allow is refused, and the allowed kinds are there to choose from
    const bad = (await admin.patch(`/smart-create/proposals/${p.id}/items/${rel.id}`, { data: { relation: 'influence' } })).body.items.find((x: any) => x.id === rel.id);
    if (!bad.allowed.forward.includes('influence')) expect(bad.issues).toContain('relationship_not_allowed');
    // turning it around swaps the two ends and checks it again
    const back = (await admin.patch(`/smart-create/proposals/${p.id}/items/${rel.id}`, { data: { relation: rel.data.relation, reverse: true } })).body.items.find((x: any) => x.id === rel.id);
    expect(back.data.source).toBe(rel.data.target);
    expect(back.data.target).toBe(rel.data.source);
    expect(back.valid).toBe(back.allowed.forward.includes(back.data.relation));
  });
});

describe('deleting a proposal from the list', () => {
  const rowOf = async (client: Client, id: string) => (await client.get('/smart-create/proposals')).body.rows.find((r: any) => r.id === id);

  it('removes a draft for good, so that the same name can be generated again, and writes it to the audit log', async () => {
    const title = 'Obsidian Canyon Index';
    const first = (await admin.post('/smart-create/proposals', input({ title }))).body;
    expect(first.status).toBe('draft');
    expect((await rowOf(admin, first.id)).canDelete).toBe(true);
    const gone = await admin.del(`/smart-create/proposals/${first.id}`);
    expect(gone.status).toBe(200);
    expect(gone.body).toMatchObject({ ok: true, number: first.number, title });
    expect(await rowOf(admin, first.id)).toBeUndefined();
    expect((await admin.get(`/smart-create/proposals/${first.id}`)).status).toBe(404);
    // the name is free: no draft is left to warn about, and a new proposal with the same name is made
    expect((await admin.post('/smart-create/check', { title, description: 'Anything about the system.' })).body.drafts).toHaveLength(0);
    const again = await admin.post('/smart-create/proposals', input({ title }));
    expect(again.status).toBe(201);
    // numbers are never given twice, even when the last proposal was deleted
    expect(again.body.number).toBeGreaterThan(first.number);
    const log = (await admin.get('/admin/audit?action=smart_create.deleted')).body;
    expect(log.rows.some((x: any) => x.entity_id === first.id && x.details.number === first.number)).toBe(true);
  });

  it('only its author or an administrator may delete it, and the viewer cannot', async () => {
    const mine = (await sara.post('/smart-create/proposals', input({ title: 'Zeta Mercury Ledger' }))).body;
    expect((await rowOf(sara, mine.id)).canDelete).toBe(true);
    expect((await rowOf(lina, mine.id)).canDelete).toBe(false);
    expect((await lina.del(`/smart-create/proposals/${mine.id}`)).status).toBe(403);
    const other = (await admin.post('/smart-create/proposals', input({ title: 'Quasar Orchard Gateway' }))).body;
    expect((await rowOf(sara, other.id)).canDelete).toBe(false);
    expect((await sara.del(`/smart-create/proposals/${other.id}`)).body.code).toBe('proposal_not_author');
    // an administrator may delete the proposal of somebody else
    expect((await admin.del(`/smart-create/proposals/${mine.id}`)).status).toBe(200);
    expect((await admin.del(`/smart-create/proposals/${other.id}`)).status).toBe(200);
    expect((await admin.del('/smart-create/proposals/not-an-id')).status).toBe(404);
  });

  it('a proposal under review cannot be deleted; once its change set is withdrawn, deleting the proposal deletes the change set too', async () => {
    const p = (await admin.post('/smart-create/proposals', input({ title: 'Nimbus Harbor Registry' }))).body;
    for (const it of p.items.filter((i: any) => i.valid && i.status === 'pending')) await admin.patch(`/smart-create/proposals/${p.id}/items/${it.id}`, { status: 'accepted' });
    const sub = await admin.post(`/smart-create/proposals/${p.id}/submit`);
    expect(sub.status).toBe(200);
    const csId = sub.body.changeSet.id;
    const csNumber = sub.body.changeSet.number;
    // in review: refused, and the list says so
    expect((await rowOf(admin, p.id)).canDelete).toBe(false);
    const blocked = await admin.del(`/smart-create/proposals/${p.id}`);
    expect(blocked.status).toBe(409);
    expect(blocked.body.code).toBe('proposal_in_progress');
    // the change set is withdrawn: now the proposal can go, and its change set with it
    expect((await admin.post(`/governance/change-sets/${csId}/transition`, { transition: 'withdraw', comment: 'not needed' })).status).toBe(200);
    expect((await rowOf(admin, p.id)).canDelete).toBe(true);
    const del = await admin.del(`/smart-create/proposals/${p.id}`);
    expect(del.status).toBe(200);
    expect(del.body.changeSetsDeleted).toEqual([csNumber]);
    expect((await admin.get(`/governance/change-sets/${csId}`)).status).toBe(404);
    // its number is never given to another change set
    const next = await admin.post('/governance/change-sets', { title: 'After the deleted one', description: 'A change set made after the deleted one.' });
    expect((await admin.get(`/governance/change-sets/${next.body.id}`)).body.number).toBeGreaterThan(csNumber);
  });

  it('removes the record of an applied proposal but leaves everything it created and its change set', async () => {
    const applied = (await admin.get('/smart-create/proposals')).body.rows.find((r: any) => r.status === 'applied');
    expect(applied.canDelete).toBe(true);
    const detail = (await admin.get(`/smart-create/proposals/${applied.id}`)).body;
    const diagramId = detail.diagram.id;
    expect((await admin.del(`/smart-create/proposals/${applied.id}`)).status).toBe(200);
    expect(await rowOf(admin, applied.id)).toBeUndefined();
    expect((await admin.get(`/diagrams/${diagramId}`)).status).toBe(200);
    expect((await admin.get(`/governance/change-sets/${applied.changeSetId}`)).body.number).toBe(applied.changeSetNumber);
  });

  it('with the option, takes back what an applied proposal wrote: its elements, diagram and unused decision drafts, and keeps its change set', async () => {
    const applied = (await admin.get('/smart-create/proposals')).body.rows.find((r: any) => r.status === 'applied');
    expect(applied).toBeTruthy();
    const imp = (await admin.get(`/smart-create/proposals/${applied.id}/deletion-impact`)).body;
    expect(imp.objects.length).toBeGreaterThan(0);
    expect(imp.objects.every((o: any) => o.level === 'safe')).toBe(true); // nobody else depends on them yet
    expect((await admin.del(`/smart-create/proposals/${applied.id}?withObjects=1`)).status).toBe(200);
    for (const o of imp.objects) expect((await admin.get(`/repository/objects/${o.id}`)).status).toBe(404);
    if (imp.diagram) expect((await admin.get(`/diagrams/${imp.diagram.id}`)).status).toBe(404);
    expect((await admin.get(`/governance/change-sets/${applied.changeSetId}`)).body.number).toBe(applied.changeSetNumber); // the record of the approval stays
    expect((await admin.del(`/smart-create/proposals/${applied.id}?withObjects=1`)).status).toBe(404);
  });
});
