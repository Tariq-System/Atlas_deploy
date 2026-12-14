import { describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { createApp } from '../bootstrap';
import { MIGRATIONS } from '../db/migrations';
import { DbService } from '../db/db.service';
import { PASSWORD_FILE, makeClient } from './harness';

describe('migrations and on-disk database', () => {
  it('migrations are versioned, applied once and idempotent', async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bunyan-mig-'));
    const app = await createApp({ memory: true, logger: false, config: { dataDir, usersFile: PASSWORD_FILE, seedDemoData: false, schedulerEnabled: false } });
    try {
      const db = app.get(DbService);
      const applied = await db.owner(async (q) => (await q.query('select version from schema_migrations order by version')).rows.map((r) => Number(r.version)));
      expect(applied).toEqual(MIGRATIONS.map((m) => m.version));
      expect(await db.migrate()).toEqual([]); // second run applies nothing
    } finally {
      await app.close();
      fs.rmSync(dataDir, { recursive: true, force: true });
    }
  });

  it('the embedded PostgreSQL (PGlite) keeps its data between restarts and does not duplicate users', async () => {
    const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bunyan-disk-'));
    const config = { dataDir, usersFile: PASSWORD_FILE, rateLimitPerMinute: 100000, loginRateLimitPerMinute: 100000, sensitiveRateLimitPerMinute: 100000, schedulerEnabled: false };
    let first = await createApp({ logger: false, config });
    await first.listen(0, '127.0.0.1');
    let url = (await first.getUrl()).replace('[::1]', '127.0.0.1');
    const login = await makeClient(url, null).post('/auth/login', { username: 'theeb.alqahtani', password: 'Tariq-Demo#2026' });
    expect(login.status).toBe(200);
    const objects = (await makeClient(url, login.body.token).get('/repository/stats')).body.objects;
    expect(objects).toBeGreaterThan(30);
    await first.close();

    const second = await createApp({ logger: false, config });
    await second.listen(0, '127.0.0.1');
    url = (await second.getUrl()).replace('[::1]', '127.0.0.1');
    const again = await makeClient(url, null).post('/auth/login', { username: 'theeb.alqahtani', password: 'Tariq-Demo#2026' });
    expect(again.status).toBe(200);
    expect((await makeClient(url, again.body.token).get('/repository/stats')).body.objects).toBe(objects);
    const users = await second.get(DbService).owner(async (q) => Number((await q.query('select count(*)::int as n from users')).rows[0].n));
    expect(users).toBe(7);
    await second.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  });
});
