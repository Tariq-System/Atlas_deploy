import * as http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

/** A fake Ollama endpoint: rejects texts that contain REJECTME, fails on request when `mode` is "down", counts its calls. */
let ai: http.Server;
let aiUrl = '';
let aiCalls = 0;
let mode: 'ok' | 'down' = 'ok';
let lastPrompt = '';
const LONG_REASON = Array.from({ length: 160 }, (_, i) => `word${i}`).join(' ');

let h: Harness;
let admin: Client;
let advisor: Client; // sara: architect, advisor of the seeded departments
let manager: Client; // huda: contributor, manager of the seeded departments
let other: Client; // yousef: contributor without a department
let viewer: Client;
const PROFILE = { scope: 'Software and application tasks', directions: 'Digital services', characteristics: 'Software projects only' };
let apps: any; // the seeded Applications Department
let infra: any;

beforeAll(async () => {
  ai = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => (raw += c));
    req.on('end', () => {
      aiCalls++;
      if (mode === 'down') {
        res.writeHead(500).end('down');
        return;
      }
      const body = JSON.parse(raw);
      const user: string = body.messages[1].content;
      const system: string = body.messages[0].content;
      if (!system.includes('extract three fields')) lastPrompt = user;
      let content: string;
      if (system.includes('extract three fields')) content = JSON.stringify({ scope: 'Runs the web applications', directions: 'Digital services', characteristics: 'Software projects only' });
      else if ((user.split('<request>')[1] ?? user).includes('REJECTME')) content = JSON.stringify({ verdict: 'reject', reason: LONG_REASON });
      else content = JSON.stringify({ verdict: 'approve', reason: 'The project is a software project that matches the department.' });
      res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({ message: { role: 'assistant', content } }));
    });
  });
  await new Promise<void>((r) => ai.listen(0, '127.0.0.1', r));
  aiUrl = `http://127.0.0.1:${(ai.address() as any).port}`;
  h = await startHarness({ aiEnabled: true, aiUrl, aiModel: 'test-model', aiKey: 'test-key' });
  admin = await h.login('theeb.alqahtani');
  advisor = await h.login('sara.almutairi');
  manager = await h.login('huda.alghamdi');
  other = await h.login('yousef.alshehri');
  viewer = await h.login('lina.alqasim');
  const first = await manager.get('/departments');
  if (!first.body?.rows) throw new Error(`GET /departments failed: ${first.status} ${JSON.stringify(first.body)}`);
  const list = first.body.rows;
  apps = list.find((d: any) => d.nameEn === 'Applications Department');
  infra = list.find((d: any) => d.nameEn === 'Infrastructure Department');
});
afterAll(async () => {
  await h?.close();
  await new Promise((r) => ai?.close(r));
});

let seq = 0;
/** Every default request is different (a repeat is refused as a duplicate); a test that wants a duplicate passes the same title. */
const submit = (c: Client, dept: string, over: Record<string, unknown> = {}) => {
  const n = ++seq;
  return c.post(`/departments/${dept}/requests`, { title: `Citizen app ${n}`, description: `Build a mobile application for citizens, part ${n}.`, amount: 1000, ...over });
};

describe('department hierarchy and permissions', () => {
  it('seeds a three-level example: agency, then two departments with manager, advisor and budget', async () => {
    expect(apps.parentId).toBeTruthy();
    expect(apps.budget).toBe(500000);
    expect(apps.managerName).toMatch(/Huda/);
    expect(apps.advisorName).toMatch(/Sara/);
    expect(apps.hasProfile).toBe(true);
    expect((await admin.get('/departments')).body.rows).toHaveLength(3);
  });

  it('only the administrator manages the structure', async () => {
    expect((await manager.post('/departments', { nameAr: 'س', nameEn: 'X' })).status).toBe(403);
    expect((await advisor.put(`/departments/${apps.id}`, { budget: 1 })).status).toBe(403);
    expect((await viewer.del(`/departments/${apps.id}`)).status).toBe(403);
  });

  it('creates a sub-department, refuses cycles, wrong roles and deleting a used department', async () => {
    const sub = await admin.post('/departments', { nameAr: 'فريق الجوال', nameEn: 'Mobile Team', parentId: apps.id, managerId: manager.user.id, advisorId: advisor.user.id, budget: 1000, ...PROFILE });
    expect(sub.status).toBe(201);
    expect((await admin.put(`/departments/${apps.id}`, { parentId: sub.body.id })).body.code).toBe('department_cycle');
    expect((await admin.post('/departments', { nameAr: 'ص', nameEn: 'Y', managerId: '00000000-0000-0000-0000-000000000000', ...PROFILE })).body.code).toBe('invalid_manager');
    expect((await admin.post('/departments', { nameAr: 'ص', nameEn: 'Y', advisorId: manager.user.id, ...PROFILE })).body.code).toBe('invalid_advisor');
    expect((await admin.post('/departments', { nameAr: 'ص', nameEn: 'Y', budget: -5 })).body.code).toBe('invalid_amount');
    expect((await admin.del(`/departments/${apps.id}`)).status).toBe(409);
    expect((await admin.del(`/departments/${sub.body.id}`)).status).toBe(200);
  });

  it('the administrator creates a department with its description, directions, tasks and budget, and requests are reviewed against them', async () => {
    const made = await admin.post('/departments', {
      nameAr: 'إدارة البيانات',
      nameEn: 'Data Office',
      parentId: apps.id,
      managerId: manager.user.id,
      advisorId: advisor.user.id,
      budget: 70000,
      scope: 'Data quality and reporting tasks',
      directions: 'Open data',
      characteristics: 'Data projects only',
    });
    expect(made.status).toBe(201);
    const d = (await admin.get(`/departments/${made.body.id}`)).body;
    expect(d.scope).toBe('Data quality and reporting tasks');
    expect(d.hasProfile).toBe(true);
    expect(d.budget).toBe(70000);
    expect((await submit(manager, made.body.id, { amount: 100 })).body.status).toBe('approved');
    expect((await submit(manager, made.body.id, { title: 'REJECTME', amount: 100 })).body.status).toBe('rejected');
    expect((await admin.put(`/departments/${made.body.id}`, { budget: 120, scope: 'Changed tasks' })).status).toBe(200);
    const after = (await admin.get(`/departments/${made.body.id}`)).body;
    expect(after.scope).toBe('Changed tasks');
    expect(after.remaining).toBe(20);
  });

  it('people see only their own part of the tree; administrator and read-only roles see everything', async () => {
    expect((await other.get('/departments')).body.rows).toHaveLength(0);
    expect((await other.get(`/departments/${apps.id}`)).status).toBe(404);
    expect((await manager.get('/departments')).body.rows).toHaveLength(3);
    expect((await viewer.get('/departments')).body.rows).toHaveLength(4);
  });

  it('budget changes are written to the audit log', async () => {
    await admin.put(`/departments/${infra.id}`, { budget: 300000 });
    const log = (await admin.get('/admin/audit?action=department.updated')).body;
    expect(log.total).toBeGreaterThan(0);
  });
});

describe('department profile', () => {
  it('turns free text into profile fields without saving them, then saves the reviewed fields', async () => {
    const before = aiCalls;
    const draft = await manager.post(`/departments/${apps.id}/profile/analyze`, { text: 'The department builds and runs the web applications of the organization.' });
    expect(draft.status).toBe(200);
    expect(draft.body.scope).toBe('Runs the web applications');
    expect(aiCalls).toBe(before + 1);
    expect((await manager.get(`/departments/${apps.id}`)).body.scope).not.toBe('Runs the web applications');
    const saved = await manager.put(`/departments/${apps.id}/profile`, { ...draft.body, source: 'ai' });
    expect(saved.status).toBe(200);
    const d = (await manager.get(`/departments/${apps.id}`)).body;
    expect(d.scope).toBe('Runs the web applications');
    expect(d.profileSource).toBe('ai');
  });

  it('only the manager of the department or the administrator edits the profile', async () => {
    expect((await other.put(`/departments/${apps.id}/profile`, PROFILE)).status).toBe(403);
    expect((await advisor.post(`/departments/${apps.id}/profile/analyze`, { text: 'x'.repeat(40) })).status).toBe(403);
    expect((await manager.put(`/departments/${apps.id}/profile`, { ...PROFILE, scope: '' })).body.code).toBe('scope_required');
    expect((await manager.post(`/departments/${apps.id}/profile/analyze`, { text: 'short' })).body.code).toBe('text_too_short');
  });
});

describe('project requests and the automatic decision', () => {
  it('rejects a request above the remaining budget by code, without calling the model', async () => {
    const before = aiCalls;
    const r = await submit(manager, apps.id, { amount: 500001 });
    expect(r.status).toBe(201);
    expect(r.body.status).toBe('rejected');
    expect(r.body.decidedBy).toBe('budget');
    expect(r.body.reasonCode).toBe('over_budget');
    expect(aiCalls).toBe(before);
  });

  it('approves a request that fits, and the approved amount is taken from the budget', async () => {
    const r = await submit(manager, apps.id, { amount: 120000 });
    expect(r.body.status).toBe('approved');
    expect(r.body.decidedBy).toBe('ai');
    const d = (await manager.get(`/departments/${apps.id}`)).body;
    expect(d.remaining).toBe(380000);
    // the same amount twice is checked against what is left
    expect((await submit(manager, apps.id, { amount: 400000 })).body.reasonCode).toBe('over_budget');
  });

  it('rejects a request that does not match the department, with a reason of at most 100 words', async () => {
    const r = await submit(manager, apps.id, { title: 'Build a data hall REJECTME' });
    expect(r.body.status).toBe('rejected');
    expect(r.body.reasonCode).toBe('ai_rejected');
    expect(r.body.reasonText.replace('…', '').trim().split(/\s+/).length).toBeLessThanOrEqual(100);
    const detail = (await manager.get(`/requests/${r.body.id}`)).body;
    expect(detail.canConsult).toBe(true);
    expect(detail.events.map((e: any) => e.kind)).toEqual(['submitted', 'auto_rejected']);
  });

  it('shows the model the other departments and the projects that already exist, to catch overlaps and requests of another department', async () => {
    const first = await submit(manager, apps.id, { title: 'Citizen portal single window', description: 'Build the single window portal for citizens services.', amount: 0 });
    expect(first.body.status).toBe('approved');
    await submit(manager, apps.id, { title: 'Another portal project', description: 'Citizen portal single window again, different title.', amount: 0 });
    expect(lastPrompt).toContain('<existing_projects>');
    expect(lastPrompt).toContain('Citizen portal single window');
    expect(lastPrompt).toContain('<other_departments>');
    expect(lastPrompt).toContain(infra.nameAr);
    // the system prompt asks for the three checks
    expect(lastPrompt).not.toContain('Another portal project\n</existing_projects>');
  });

  it('only the manager of a department with a profile can submit', async () => {
    expect((await submit(other, apps.id)).status).toBe(403);
    expect((await submit(viewer, apps.id)).status).toBe(403);
    expect((await submit(advisor, apps.id)).status).toBe(403);
    expect((await submit(manager, apps.id, { amount: 'abc' })).body.code).toBe('invalid_amount');
    expect((await submit(manager, apps.id, { title: '' })).body.code).toBe('title_required');
    // the seeded agency has no profile yet: a request cannot be judged against nothing
    const root = (await admin.get('/departments')).body.rows.find((d: any) => d.nameEn === 'General Department of Information Technology');
    await admin.put(`/departments/${root.id}`, { managerId: manager.user.id });
    expect((await submit(manager, root.id)).body.code).toBe('profile_required');
  });
});

describe('consultation with the digital transformation advisor', () => {
  let rejected: string;
  it('the advisor receives the request with the automatic decision and its reason', async () => {
    rejected = (await submit(manager, apps.id, { title: 'Hardware refresh REJECTME', amount: 5000 })).body.id;
    expect((await advisor.get('/requests?scope=consults')).body.rows).toHaveLength(0);
    expect((await manager.post(`/requests/${rejected}/consult`, { note: 'This hardware runs our applications.' })).status).toBe(200);
    const list = (await advisor.get('/requests?scope=consults')).body.rows;
    expect(list.map((r: any) => r.id)).toContain(rejected);
    expect((await advisor.get('/requests?scope=consults')).body.rows.every((r: any) => r.status === 'consult')).toBe(true);
    const d = (await advisor.get(`/requests/${rejected}`)).body;
    expect(d.canAdvise).toBe(true);
    expect(d.reasonCode).toBe('ai_rejected');
    expect(d.consultNote).toMatch(/runs our applications/);
    expect((await advisor.get(`/notifications?unread=true`)).body.rows.some((n: any) => n.kind === 'consult_requested')).toBe(true);
  });

  it('only the assigned advisor decides, and a decision needs a note unless it is an approval', async () => {
    expect((await other.post(`/requests/${rejected}/advice`, { decision: 'approve' })).status).toBe(403);
    expect((await manager.post(`/requests/${rejected}/advice`, { decision: 'approve' })).status).toBe(403);
    expect((await admin.post(`/requests/${rejected}/advice`, { decision: 'approve' })).status).toBe(403);
    expect((await advisor.post(`/requests/${rejected}/advice`, { decision: 'clarify' })).body.code).toBe('note_required');
    expect((await advisor.post(`/requests/${rejected}/advice`, { decision: 'maybe' })).body.code).toBe('invalid_decision');
  });

  it('returns the request for clarification, the department answers, and it comes back to the advisor', async () => {
    expect((await advisor.post(`/requests/${rejected}/advice`, { decision: 'clarify', note: 'Which applications depend on it?' })).body.status).toBe('clarification');
    expect((await manager.get(`/requests/${rejected}`)).body.canClarify).toBe(true);
    expect((await manager.post(`/requests/${rejected}/clarify`, { note: 'x' })).body.code).toBe('note_required');
    expect((await advisor.post(`/requests/${rejected}/clarify`, { note: 'I am not the department' })).status).toBe(403);
    expect((await manager.post(`/requests/${rejected}/clarify`, { note: 'Billing and the portal.', amount: 4000 })).status).toBe(200);
    const d = (await advisor.get(`/requests/${rejected}`)).body;
    expect(d.status).toBe('consult');
    expect(d.amount).toBe(4000);
    expect(d.events.map((e: any) => e.kind)).toEqual(['submitted', 'auto_rejected', 'consult_requested', 'advisor_clarify', 'clarified']);
  });

  it('an approval by the advisor takes the amount from the budget', async () => {
    const before = (await manager.get(`/departments/${apps.id}`)).body.remaining;
    expect((await advisor.post(`/requests/${rejected}/advice`, { decision: 'approve' })).body.status).toBe('approved');
    expect((await manager.get(`/departments/${apps.id}`)).body.remaining).toBe(before - 4000);
    expect((await advisor.post(`/requests/${rejected}/advice`, { decision: 'approve' })).status).toBe(409);
    expect((await manager.get('/notifications?unread=true')).body.rows.some((n: any) => n.kind === 'consult_approved')).toBe(true);
  });

  it('a final rejection cannot be reopened: the department files a new request that points to the old one', async () => {
    const id = (await submit(manager, apps.id, { title: 'Another REJECTME', amount: 100 })).body.id;
    await manager.post(`/requests/${id}/consult`, {});
    expect((await manager.post(`/requests/${id}/consult`, {})).status).toBe(409); // already with the advisor
    expect((await advisor.post(`/requests/${id}/advice`, { decision: 'reject', note: 'Outside the scope of the department.' })).body.status).toBe('final_rejected');
    expect((await manager.post(`/requests/${id}/consult`, {})).status).toBe(409);
    expect((await manager.post(`/requests/${id}/clarify`, { note: 'please reopen' })).status).toBe(409);
    expect((await advisor.post(`/requests/${id}/advice`, { decision: 'approve' })).status).toBe(409);
    const again = await submit(manager, apps.id, { title: 'A new, better request', previousRequestId: id });
    expect(again.status).toBe(201);
    expect((await manager.get(`/requests/${again.body.id}`)).body.previousRequestId).toBe(id);
    expect((await submit(manager, apps.id, { previousRequestId: again.body.id })).body.code).toBe('invalid_previous_request');
  });

  it('the advisor cannot approve above the remaining budget', async () => {
    const id = (await submit(manager, apps.id, { title: 'Large REJECTME', amount: 100 })).body.id;
    await manager.post(`/requests/${id}/consult`, {});
    await advisor.post(`/requests/${id}/advice`, { decision: 'clarify', note: 'Explain the size.' });
    await manager.post(`/requests/${id}/clarify`, { note: 'It is larger now.', amount: 499000 });
    const r = await advisor.post(`/requests/${id}/advice`, { decision: 'approve' });
    expect(r.status).toBe(409);
    expect(r.body.code).toBe('over_budget');
  });

  it('a request with no advisor cannot ask for a consultation', async () => {
    const d = (await admin.post('/departments', { nameAr: 'بلا مستشار', nameEn: 'No Advisor', managerId: manager.user.id, budget: 1000, ...PROFILE })).body.id;
    const id = (await submit(manager, d, { title: 'REJECTME', amount: 10 })).body.id;
    expect((await manager.post(`/requests/${id}/consult`, {})).body.code).toBe('no_advisor');
  });
});

describe('when the model is not available', () => {
  it('forwards the request to the advisor instead of approving or rejecting it', async () => {
    mode = 'down';
    try {
      const r = await submit(manager, apps.id, { title: 'Offline request', amount: 10 });
      expect(r.body.status).toBe('consult');
      expect(r.body.reasonCode).toBe('ai_unavailable');
      expect((await advisor.get('/requests?scope=consults')).body.rows.map((x: any) => x.id)).toContain(r.body.id);
      expect((await manager.post(`/departments/${apps.id}/profile/analyze`, { text: 'x'.repeat(40) })).status).toBe(503);
    } finally {
      mode = 'ok';
    }
  });
});

describe('visibility of requests', () => {
  it('people see the requests of their own departments only; read-only roles see all', async () => {
    expect((await other.get('/requests?scope=all')).body.rows).toHaveLength(0);
    expect((await viewer.get('/requests?scope=all')).body.total).toBeGreaterThan(5);
    const id = (await manager.get('/requests?scope=mine')).body.rows[0].id;
    expect((await other.get(`/requests/${id}`)).status).toBe(404);
    expect((await viewer.get(`/requests/${id}`)).status).toBe(200);
  });

  it('every decision is in the audit log', async () => {
    const log = (await admin.get('/admin/audit?action=request.approved')).body;
    expect(log.total).toBeGreaterThan(0);
    expect((await admin.get('/admin/audit?action=consult.reject')).body.total).toBeGreaterThan(0);
  });
});

describe('the three profile fields are mandatory', () => {
  it('refuses a department or a profile with an empty field of work, directions or rules', async () => {
    const base = { nameAr: 'إدارة', nameEn: 'Unit', budget: 10, ...PROFILE };
    expect((await admin.post('/departments', { ...base, scope: ' ' })).body.code).toBe('scope_required');
    expect((await admin.post('/departments', { ...base, directions: '' })).body.code).toBe('directions_required');
    expect((await admin.post('/departments', { ...base, characteristics: undefined })).body.code).toBe('characteristics_required');
    expect((await admin.put(`/departments/${apps.id}`, { characteristics: '' })).body.code).toBe('characteristics_required');
    expect((await manager.put(`/departments/${apps.id}/profile`, { ...PROFILE, directions: ' ' })).body.code).toBe('directions_required');
    expect((await admin.put(`/departments/${apps.id}`, { budget: 500000 })).status).toBe(200); // other edits do not touch the profile
  });
});

describe('managers are chosen from all users, and users are created by the administrator', () => {
  it('any active user can be the manager of a department, and only that user files its requests', async () => {
    const d = (await admin.post('/departments', { nameAr: 'إدارة القارئ', nameEn: 'Reader Unit', managerId: viewer.user.id, budget: 5000, ...PROFILE })).body.id;
    expect((await submit(viewer, d, { amount: 10 })).status).toBe(201);
    expect((await submit(other, d)).status).toBe(403);
    expect((await viewer.get(`/departments/${d}`)).body.canRequest).toBe(true);
  });

  it('only the administrator creates users, with a role, a unique user name and a password of 12 characters or more', async () => {
    const body = { username: 'new.manager', name: 'New Manager', role: 'department_manager', password: 'a-long-password-1' };
    expect((await manager.post('/admin/users', body)).status).toBe(403);
    expect((await admin.post('/admin/users', { ...body, password: 'short' })).body.code).toBe('password_too_short');
    expect((await admin.post('/admin/users', { ...body, username: 'A B' })).body.code).toBe('invalid_username');
    expect((await admin.post('/admin/users', { ...body, role: 'wizard' })).body.code).toBe('invalid_role');
    const made = await admin.post('/admin/users', body);
    expect(made.status).toBe(201);
    expect((await admin.post('/admin/users', body)).body.code).toBe('username_taken');
    expect((await admin.post('/admin/users', { ...body, username: 'NEW.MANAGER' })).body.code).toBe('username_taken');
    const fresh = await h.login('new.manager', body.password);
    expect(fresh.user.role).toBe('department_manager');
    expect((await admin.get('/admin/audit?action=user.created')).body.total).toBeGreaterThan(0);
  });

  it('a new department manager appears in the list of users, is assigned, and files a request for the department', async () => {
    const fresh = await h.login('new.manager', 'a-long-password-1');
    const users = (await admin.get('/directory/users')).body;
    const me = users.find((u: any) => u.username === 'new.manager');
    expect(me.role).toBe('department_manager');
    const d = (await admin.post('/departments', { nameAr: 'إدارة جديدة', nameEn: 'Fresh Unit', managerId: me.id, advisorId: advisor.user.id, budget: 9000, ...PROFILE })).body.id;
    expect((await fresh.get('/departments')).body.rows.map((x: any) => x.id)).toEqual([d]);
    const r = await submit(fresh, d, { amount: 100 });
    expect(r.status).toBe(201);
    expect(r.body.status).toBe('approved');
    expect((await fresh.post('/assistant/ask', { question: 'What is Bunyan?' })).status).toBe(200);
  });
});

describe('primary and secondary advisor', () => {
  let secondary: Client; // noura: a second architect
  let dept: string;
  beforeAll(async () => {
    secondary = await h.login('noura.alshammari');
    dept = (await admin.post('/departments', { nameAr: 'إدارة بمستشارين', nameEn: 'Two Advisors', managerId: manager.user.id, advisorId: advisor.user.id, secondaryAdvisorId: secondary.user.id, budget: 100000, ...PROFILE })).body.id;
  });

  it('a department has a primary and a secondary advisor, who must be different architects', async () => {
    const d = (await admin.get(`/departments/${dept}`)).body;
    expect(d.advisorName).toMatch(/Sara/);
    expect(d.secondaryAdvisorName).toMatch(/Noura/);
    const base = { nameAr: 'س', nameEn: 'Z', budget: 1, ...PROFILE };
    expect((await admin.post('/departments', { ...base, advisorId: advisor.user.id, secondaryAdvisorId: advisor.user.id })).body.code).toBe('same_advisor');
    expect((await admin.post('/departments', { ...base, advisorId: advisor.user.id, secondaryAdvisorId: manager.user.id })).body.code).toBe('invalid_advisor');
    expect((await admin.put(`/departments/${dept}`, { secondaryAdvisorId: advisor.user.id })).body.code).toBe('same_advisor');
  });

  it('either advisor sees the consultation and can decide it, so a request is not stuck when one is on leave', async () => {
    const id = (await submit(manager, dept, { title: 'Hardware REJECTME', amount: 100 })).body.id;
    expect((await manager.post(`/requests/${id}/consult`, { note: 'please review' })).status).toBe(200);
    for (const who of [advisor, secondary]) {
      expect((await who.get('/requests?scope=consults')).body.rows.map((r: any) => r.id)).toContain(id);
      expect((await who.get(`/notifications?unread=true`)).body.rows.some((n: any) => n.kind === 'consult_requested')).toBe(true);
    }
    expect((await secondary.get(`/requests/${id}`)).body.canAdvise).toBe(true);
    expect((await other.post(`/requests/${id}/advice`, { decision: 'approve' })).status).toBe(403);
    expect((await secondary.post(`/requests/${id}/advice`, { decision: 'approve' })).body.status).toBe('approved');
  });

  it('a department with only a secondary advisor can still ask for a consultation; the advisors can be changed', async () => {
    const solo = (await admin.post('/departments', { nameAr: 'إدارة', nameEn: 'Solo Secondary', managerId: manager.user.id, secondaryAdvisorId: secondary.user.id, budget: 1000, ...PROFILE })).body.id;
    const id = (await submit(manager, solo, { title: 'REJECTME', amount: 10 })).body.id;
    expect((await manager.post(`/requests/${id}/consult`, {})).status).toBe(200);
    expect((await secondary.get('/requests?scope=consults')).body.rows.map((r: any) => r.id)).toContain(id);
    // the primary advisor goes on leave: the administrator swaps the roles
    expect((await admin.put(`/departments/${dept}`, { advisorId: secondary.user.id, secondaryAdvisorId: advisor.user.id })).status).toBe(200);
    const d = (await admin.get(`/departments/${dept}`)).body;
    expect(d.advisorName).toMatch(/Noura/);
    expect(d.secondaryAdvisorName).toMatch(/Sara/);
  });
});

describe('adding projects: duplicates, authorised people and the message after an automatic rejection', () => {
  let d: string;
  let backup: Client; // noura: the backup advisor
  beforeAll(async () => {
    backup = await h.login('noura.alshammari');
    d = (await admin.post('/departments', { nameAr: 'إدارة التجارب', nameEn: 'Duplicate Test Department', managerId: manager.user.id, advisorId: advisor.user.id, secondaryAdvisorId: backup.user.id, budget: 5_000_000, ...PROFILE })).body.id;
  });

  it('refuses a duplicate: the same title while the request is alive, or the same content', async () => {
    const first = await submit(manager, d, { title: 'Digital Archive Portal', description: 'A portal to search the archive.', amount: 500 });
    expect(first.status).toBeLessThan(300);
    // same title, different text and amount: still the same project
    const sameTitle = await submit(manager, d, { title: '  digital   ARCHIVE portal ', description: 'Something else entirely, written differently.', amount: 900 });
    expect(sameTitle.status).toBe(409);
    expect(sameTitle.body.code).toBe('duplicate_request');
    // a different title is fine
    expect((await submit(manager, d, { title: 'Records Search Engine', description: 'A search engine for records.', amount: 300 })).status).toBeLessThan(300);
  });

  it('two identical submissions sent together create one request', async () => {
    const send = () => submit(manager, d, { title: 'Parallel Project', description: 'Sent twice by a double click.', amount: 100 });
    const both = await Promise.all([send(), send()]);
    expect(both.filter((r) => r.status < 300)).toHaveLength(1);
    expect(both.filter((r) => r.status === 409)).toHaveLength(1);
    const count = (await manager.get(`/requests?scope=all&department=${d}`)).body.rows.filter((r: any) => r.title === 'Parallel Project').length;
    expect(count).toBe(1);
  });

  it('a rejected request can be sent again only as a follow-up of that request', async () => {
    const rejected = await submit(manager, d, { title: 'Hardware REJECTME again', description: 'Buy servers for the data hall.', amount: 200 });
    expect(rejected.body.status).toBe('rejected');
    const again = await submit(manager, d, { title: 'Hardware REJECTME again', description: 'Buy servers for the data hall.', amount: 200 });
    expect(again.status).toBe(409);
    const followUp = await submit(manager, d, { title: 'Hardware REJECTME again', description: 'Buy servers for the data hall.', amount: 200, previousRequestId: rejected.body.id });
    expect(followUp.status).toBeLessThan(300);
  });

  it('tells the manager, in a notification and a banner, that the system rejected the request, and both advisors when advice is asked', async () => {
    const before = (await manager.get('/notifications?limit=100')).body.rows.filter((n: any) => n.kind === 'request_auto_rejected').length;
    const r = await submit(manager, d, { title: 'Stadium catering REJECTME', description: 'Catering for a stadium.', amount: 50 });
    expect(r.body.status).toBe('rejected');
    expect(r.body.decidedBy).toBe('ai');
    const notes = (await manager.get('/notifications?limit=100')).body.rows.filter((n: any) => n.kind === 'request_auto_rejected');
    expect(notes.length).toBe(before + 1);
    expect(notes[0].link).toBe(`/requests/${r.body.id}`);
    const detail = (await manager.get(`/requests/${r.body.id}`)).body;
    expect(detail.autoDecided).toBe(true);
    expect(detail.canConsult).toBe(true);
    expect((await manager.get('/requests/attention')).body.autoRejected.count).toBeGreaterThan(0);

    expect((await manager.post(`/requests/${r.body.id}/consult`, { note: 'We disagree.' })).status).toBe(200);
    for (const who of [advisor, backup]) {
      expect((await who.get('/notifications?unread=true&limit=100')).body.rows.some((n: any) => n.kind === 'consult_requested' && n.link === `/requests/${r.body.id}`)).toBe(true);
      const a = (await who.get('/requests/attention')).body;
      expect(a.awaitingAdvice.count).toBeGreaterThan(0);
    }
  });

  it('an administrator authorises another person, who can then file and follow requests; nobody else changes the list', async () => {
    expect((await other.get(`/departments/${d}`)).status).toBe(404);
    expect((await submit(other, d, { title: 'Delegated Project', description: 'Filed by an authorised person.' })).status).toBe(403);
    expect((await manager.put(`/departments/${d}/delegates`, { userIds: [other.user.id] })).status).toBe(403);
    expect((await admin.put(`/departments/${d}/delegates`, { userIds: ['nope'] })).body.code).toBe('invalid_delegates');
    expect((await admin.put(`/departments/${d}/delegates`, { userIds: [other.user.id] })).status).toBe(200);

    const dept = (await other.get(`/departments/${d}`)).body;
    expect(dept.canRequest).toBe(true);
    expect(dept.delegates.map((x: any) => x.id)).toEqual([other.user.id]);
    expect((await other.get('/departments')).body.rows.find((x: any) => x.id === d).canRequest).toBe(true);
    expect((await other.get('/notifications?limit=100')).body.rows.some((n: any) => n.kind === 'request_delegate_added')).toBe(true);

    const made = await submit(other, d, { title: 'Delegated Project', description: 'Filed by an authorised person.', amount: 120 });
    expect(made.status).toBeLessThan(300);
    // the manager is told about the decision of a request filed by the authorised person
    expect((await manager.get('/notifications?limit=100')).body.rows.some((n: any) => n.kind === 'request_auto_approved' && n.link === `/requests/${made.body.id}`)).toBe(true);

    const rej = await submit(other, d, { title: 'Delegated REJECTME', description: 'Does not fit the department.', amount: 10 });
    expect(rej.body.status).toBe('rejected');
    expect((await other.post(`/requests/${rej.body.id}/consult`, {})).status).toBe(200);

    // removing the authorisation removes the access
    expect((await admin.put(`/departments/${d}/delegates`, { userIds: [] })).status).toBe(200);
    expect((await submit(other, d, { title: 'After removal', description: 'No longer authorised.' })).status).toBe(403);
  });
});
