import * as fs from 'node:fs';
import * as path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { FINGERPRINT_TABLES, MetaService, readSystemCounter } from '../meta/meta.service';
import { Client, Harness, makeClient, startHarness } from './harness';

const root = path.resolve(__dirname, '../../../..');
let h: Harness;
let admin: Client;
let viewer: Client;

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  viewer = await h.login('lina.alqasim');
  expect((await admin.put('/governance/policy', { governedOps: ['update_object'] })).status).toBe(200);
});
afterAll(async () => {
  await h?.close();
});

describe('GET /meta/version (the footer)', () => {
  it('gives the platform and database versions with their letters, and a short fingerprint, to any signed-in user', async () => {
    const r = await viewer.get('/meta/version');
    expect(r.status).toBe(200);
    expect(r.body.system.label).toMatch(/^v\d{2}\.\d{1,2}\.\d{1,2}p$/);
    expect(r.body.database.label).toMatch(/^v\d{2}\.\d{1,2}\.\d{1,2}d$/);
    expect(r.body.fingerprint).toMatch(/^[0-9a-f]{7}$/);
    expect(r.body.system.n).toBe(readSystemCounter(root));
    expect(r.body.database.n).toBe(0);
    expect(r.body.database.label).toBe('v01.0.0d');
  });

  it('needs a session', async () => {
    expect((await makeClient(h.url, null).get('/meta/version')).status).toBe(401);
  });

  it('reads the upload counter of the platform from version.json', () => {
    const file = JSON.parse(fs.readFileSync(path.join(root, 'version.json'), 'utf8'));
    expect(Number.isInteger(file.system) && file.system >= 0).toBe(true);
    expect(readSystemCounter(path.join(root, 'no-such-folder'))).toBe(0);
  });

  it('keeps the fingerprint when only a sign-in happens, and changes it when the content changes', async () => {
    const ctx = { orgId: admin.user.orgId } as any;
    const svc = () => new MetaService(h.db, { root } as any);
    const before = (await svc().version(ctx)).fingerprint;
    await h.login('sara.almutairi'); // a sign-in writes to the audit log, not to the content
    expect((await svc().version(ctx)).fingerprint).toBe(before);
    const made = await admin.post('/repository/objects', { typeKey: 'application_component', name: 'FingerprintProbe' });
    expect(made.status).toBe(201);
    expect((await svc().version(ctx)).fingerprint).not.toBe(before);
  });

  it('gives the same fingerprint as the publishing script computes on the whole database', async () => {
    // the same steps as fingerprintOf() in scripts/clone-database.mjs, as the table owner
    const mine = await h.db.owner(async (q) => {
      await q.exec("set local time zone 'UTC'");
      const parts: string[] = [];
      for (const t of FINGERPRINT_TABLES) {
        const r = (await q.query(`select count(*)::int as n, coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '') as h from "${t}" x`)).rows[0];
        parts.push(`${t}:${r.n}:${r.h}`);
      }
      return ((await q.query('select md5($1) as h', [parts.join('|')])).rows[0].h as string).slice(0, 7);
    });
    const api = await new MetaService(h.db, { root } as any).version({ orgId: admin.user.orgId } as any);
    expect(api.fingerprint).toBe(mine);
  });

  it('shows the counter of the database kept in the database itself', async () => {
    await h.db.owner(async (q) => {
      await q.query("update app_meta set value = '100' where key = 'db_version'");
    });
    const svc = new MetaService(h.db, { root } as any);
    expect((await svc.version({ orgId: admin.user.orgId } as any)).database.label).toBe('v01.1.0d');
    await h.db.owner(async (q) => {
      await q.query("update app_meta set value = '0' where key = 'db_version'");
    });
  });
});
