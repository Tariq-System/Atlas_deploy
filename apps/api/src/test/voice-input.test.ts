import * as http from 'node:http';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Client, Harness, startHarness } from './harness';

// a stand-in for the speech-to-text service: it records what it was asked and answers like Deepgram does
let fake: http.Server;
const seen: { url?: string; auth?: string; type?: string; bytes?: number }[] = [];
let answer: { status: number; body: unknown } = { status: 200, body: { metadata: { duration: 4.2 }, results: { channels: [{ alternatives: [{ transcript: 'نظام لتدريب الموظفين' }] }] } } };

let on: Harness;
let off: Harness;
let architect: Client;
let viewer: Client;
let offArchitect: Client;

const audio = Buffer.alloc(4000, 7);
const send = (c: Client, path: string, body: Buffer | undefined, type = 'audio/webm;codecs=opus') =>
  fetch(on.url + path, { method: 'POST', headers: { authorization: `Bearer ${c.token}`, 'content-type': type }, body: body ? new Uint8Array(body) : undefined }).then(async (r) => ({ status: r.status, body: (await r.json().catch(() => null)) as any }));

beforeAll(async () => {
  fake = http.createServer((req, res) => {
    const parts: Buffer[] = [];
    req.on('data', (d) => parts.push(d));
    req.on('end', () => {
      seen.push({ url: req.url, auth: req.headers.authorization, type: req.headers['content-type'], bytes: Buffer.concat(parts).length });
      res.writeHead(answer.status, { 'content-type': 'application/json' }).end(JSON.stringify(answer.body));
    });
  });
  await new Promise<void>((r) => fake.listen(0, '127.0.0.1', r));
  const port = (fake.address() as { port: number }).port;
  on = await startHarness({ sttEnabled: true, sttKey: 'test-key', sttUrl: `http://127.0.0.1:${port}`, sttModel: 'nova-3' });
  off = await startHarness({});
  architect = await on.login('sara.almutairi');
  viewer = await on.login('lina.alqasim');
  offArchitect = await off.login('sara.almutairi');
});
afterAll(async () => {
  await on?.close();
  await off?.close();
  await new Promise((r) => fake.close(r));
});

describe('voice input of Smart create', () => {
  it('says whether the service is switched on', async () => {
    expect((await architect.get('/smart-create/status')).body.sttEnabled).toBe(true);
    expect((await offArchitect.get('/smart-create/status')).body.sttEnabled).toBe(false);
  });

  it('sends the recording to the service with the key held on the server and returns only the text', async () => {
    const res = await send(architect, '/smart-create/transcribe?language=ar', audio);
    expect(res.status).toBe(200);
    expect(res.body.text).toBe('نظام لتدريب الموظفين');
    expect(res.body.language).toBe('ar');
    const call = seen.at(-1)!;
    expect(call.auth).toBe('Token test-key');
    expect(call.bytes).toBe(audio.length);
    expect(call.url).toContain('/v1/listen');
    expect(call.url).toContain('model=nova-3');
    expect(call.url).toContain('language=ar');
    // the key never reaches the page
    expect(JSON.stringify(res.body)).not.toContain('test-key');
  });

  it('asks for the language chosen, and falls back to Arabic for any other', async () => {
    await send(architect, '/smart-create/transcribe?language=fr', audio);
    expect(seen.at(-1)!.url).toContain('language=fr');
    await send(architect, '/smart-create/transcribe?language=xx', audio);
    expect(seen.at(-1)!.url).toContain('language=ar');
  });

  it('refuses an empty recording, a wrong format and a recording with no speech', async () => {
    expect((await send(architect, '/smart-create/transcribe', Buffer.alloc(0))).body?.code).toBe('audio_empty');
    expect((await send(architect, '/smart-create/transcribe', audio, 'application/pdf')).body?.code).toBe('audio_type');
    answer = { status: 200, body: { results: { channels: [{ alternatives: [{ transcript: '' }] }] } } };
    expect((await send(architect, '/smart-create/transcribe', audio)).body?.code).toBe('speech_not_found');
  });

  it('reports a failure of the service without exposing its answer', async () => {
    answer = { status: 401, body: { err_msg: 'INVALID_AUTH secret detail' } };
    const res = await send(architect, '/smart-create/transcribe', audio);
    expect(res.status).toBe(502);
    expect(res.body.code).toBe('stt_failed');
    expect(JSON.stringify(res.body)).not.toContain('secret detail');
  });

  it('is closed to an account that cannot create, and does nothing when it is switched off', async () => {
    expect((await send(viewer, '/smart-create/transcribe', audio)).status).toBe(403);
    const res = await fetch(off.url + '/smart-create/transcribe', { method: 'POST', headers: { authorization: `Bearer ${offArchitect.token}`, 'content-type': 'audio/webm' }, body: new Uint8Array(audio) });
    expect(res.status).toBe(503);
    expect(((await res.json()) as any).code).toBe('stt_off');
  });
});
