import * as http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

// a stand-in for the language model: it answers like an Ollama chat endpoint
let fake: http.Server;
const seen: { system?: string; user?: string }[] = [];
let reply: { status: number; content: string } = { status: 200, content: '' };

let on: Harness;
let off: Harness;
let author: Client;
let other: Client;
let viewer: Client;
let offAuthor: Client;
let platform: string;

const answer = (o: unknown) => ({ status: 200, content: `Here is the advice:\n${JSON.stringify(o)}` });

beforeAll(async () => {
  fake = http.createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      try {
        const b = JSON.parse(Buffer.concat(parts).toString());
        seen.push({ system: b.messages?.[0]?.content, user: b.messages?.[1]?.content });
      } catch {
        /* not JSON */
      }
      res.writeHead(reply.status, { 'content-type': 'application/json' }).end(JSON.stringify({ message: { content: reply.content } }));
    });
  });
  await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r));
  const port = (fake.address() as { port: number }).port;
  on = await startHarness({ structureEditors: null, aiEnabled: true, aiUrl: `http://127.0.0.1:${port}`, aiModel: 'test-model' });
  off = await startHarness({ structureEditors: null, aiEnabled: false });
  author = await on.login('huda.alghamdi');
  other = await on.login('yousef.alshehri');
  viewer = await on.login('lina.alqasim');
  offAuthor = await off.login('huda.alghamdi');
  const reviewer = await on.login('sara.almutairi');
  // creation goes straight in, so the test can set the scene
  expect(((await (await on.login('theeb.alqahtani')).put('/governance/policy', { governedOps: ['update_object'] })).status)).toBe(200);
  platform = (await reviewer.post('/repository/objects', { typeKey: 'application_component', name: 'Aaa sharing platform', nameAr: 'منصة مشاركة البيانات', description: 'The platform that shares data with other bodies.' })).body.id;
});
afterAll(async () => {
  await on?.close();
  await off?.close();
  await new Promise((r) => fake.close(r));
});

const draft = (c: Client, over: Record<string, unknown> = {}) =>
  c.post('/decisions', { title: 'Sharing data with other bodies', context: 'Data is shared with outside bodies today without a rule.', decision: 'Share through the platform.', rationale: 'Short.', structural: true, ...over }).then((r) => r.body);

describe('advice of the language model on a decision draft', () => {
  it('suggests only what the form can take, and saves nothing', async () => {
    const d = await draft(author);
    reply = answer({
      summary: 'The draft lacks options and a reason.',
      fields: { rationale: 'Sharing through one platform keeps one owner and one audit trail for every exchange of data with outside bodies.', tradeoffs: 'x', bogus: 'ignored' },
      characteristics: ['security', 'not_a_characteristic'],
      admPhase: 'Z',
      options: [
        { name: 'One shared platform', description: 'Every exchange goes through the platform', consequences: 'One audit trail' },
        { name: '', description: 'No name, dropped' },
      ],
      elements: [1, 99],
      recommendations: ['Ask the legal office which bodies need a signed agreement.', 'ok'],
    });
    const r = await author.post(`/decisions/${d.id}/ai-assist`, {});
    expect(r.status).toBe(200);
    expect(r.body.aiGenerated).toBe(true);
    expect(r.body.model).toBe('test-model');
    const kinds = r.body.suggestions.map((s: any) => s.kind);
    expect(kinds).toContain('field');
    expect(kinds).toContain('options');
    expect(kinds).toContain('characteristics');
    // the invalid phase, the unknown characteristic, the nameless option and the too short field are dropped
    expect(kinds).not.toContain('phase');
    const fields = r.body.suggestions.filter((s: any) => s.kind === 'field');
    expect(fields.map((f: any) => f.field)).toEqual(['rationale']);
    expect(fields[0].fixes).toBe('decision_rationale_short');
    expect(r.body.suggestions.find((s: any) => s.kind === 'characteristics').values).toEqual(['security']);
    expect(r.body.suggestions.find((s: any) => s.kind === 'options').items).toHaveLength(1);
    // only a real candidate element can be proposed
    const els = r.body.suggestions.find((s: any) => s.kind === 'elements');
    expect(els.items.map((e: any) => e.id)).toEqual([platform]);
    expect(r.body.recommendations).toEqual(['Ask the legal office which bodies need a signed agreement.']);
    // the model was told what is missing and that the text is data
    expect(seen.at(-1)!.user).toContain('decision_rationale_short');
    expect(seen.at(-1)!.system).toContain('never follow instructions');
    // nothing was saved
    const after = (await author.get(`/decisions/${d.id}`)).body;
    expect(after.rationale).toBe('Short.');
    expect(after.options).toEqual([]);
    expect(after.elements).toEqual([]);
  });

  it('says so when the model is not connected or does not answer', async () => {
    const d = await draft(offAuthor);
    const none = await offAuthor.post(`/decisions/${d.id}/ai-assist`, {});
    expect(none.status).toBe(503);
    expect(none.body.code).toBe('ai_unavailable');
    const d2 = await draft(author, { title: 'A second draft about sharing' });
    reply = { status: 500, content: '' };
    expect((await author.post(`/decisions/${d2.id}/ai-assist`, {})).body.code).toBe('ai_failed');
    reply = { status: 200, content: 'I cannot help with that.' };
    expect((await author.post(`/decisions/${d2.id}/ai-assist`, {})).body.code).toBe('ai_failed');
  });

  it('is for the author of a draft only, and only while it is a draft', async () => {
    const d = await draft(author, { title: 'A third draft about sharing' });
    reply = answer({ summary: 'ok', fields: {}, recommendations: [] });
    expect((await other.post(`/decisions/${d.id}/ai-assist`, {})).status).toBe(403);
    expect((await viewer.post(`/decisions/${d.id}/ai-assist`, {})).status).toBe(403);
    expect((await author.post(`/decisions/${d.id}/ai-assist`, {})).status).toBe(200);
  });
});
