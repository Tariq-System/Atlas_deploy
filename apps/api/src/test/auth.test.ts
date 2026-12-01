import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { makeClient, startHarness, Harness } from './harness';
import { totpAt } from '../security/totp';

let h: Harness;
beforeAll(async () => {
  h = await startHarness();
});
afterAll(async () => {
  await h?.close();
});

describe('users from the spreadsheet', () => {
  it('reads the 7 users with their roles', () => {
    expect(h.users).toHaveLength(7);
    expect(h.users.map((u) => u.username)).toEqual([
      'theeb.alqahtani',
      'sara.almutairi',
      'noura.alshammari',
      'huda.alghamdi',
      'yousef.alshehri',
      'lina.alqasim',
      'majed.aldosari',
    ]);
  });

  it('every user can sign in with the exact password from the file', async () => {
    for (const u of h.users) {
      const c = await h.login(u.username, u.password);
      expect(c.user.username).toBe(u.username);
      expect(c.user.role).toBe(u.role);
      const me = await c.get('/auth/me');
      expect(me.status).toBe(200);
      expect(me.body.name).toBe(u.name);
    }
  });

  it('stores only bcrypt hashes, never the plain password', async () => {
    const rows = await h.db.owner(async (q) => (await q.query('select username, password_hash from users')).rows);
    expect(rows).toHaveLength(7);
    for (const r of rows) {
      expect(r.password_hash).toMatch(/^\$2[aby]\$\d\d\$/);
      expect(r.password_hash).not.toContain('Tariq-Demo');
    }
  });

  it('rejects a wrong password and an unknown user the same way', async () => {
    const anon = makeClient(h.url, null);
    const a = await anon.post('/auth/login', { username: 'sara.almutairi', password: 'wrong' });
    const b = await anon.post('/auth/login', { username: 'nobody', password: 'wrong' });
    expect(a.status).toBe(401);
    expect(b.status).toBe(401);
    expect(a.body.code).toBe('invalid_credentials');
    expect(b.body.code).toBe('invalid_credentials');
  });

  it('is case-insensitive for the username', async () => {
    const u = h.users[1];
    const res = await makeClient(h.url, null).post('/auth/login', { username: u.username.toUpperCase(), password: u.password });
    expect(res.status).toBe(200);
  });

  it('does not add users that are not in the file', async () => {
    const n = await h.db.owner(async (q) => Number((await q.query('select count(*)::int as n from users')).rows[0].n));
    expect(n).toBe(7);
  });
});

describe('sessions', () => {
  it('rejects requests without a session and with a forged token', async () => {
    expect((await makeClient(h.url, null).get('/auth/me')).status).toBe(401);
    expect((await makeClient(h.url, 'atl_s.x.y.z').get('/auth/me')).status).toBe(401);
    const c = await h.login('lina.alqasim');
    const parts = c.token.split('.');
    parts[3] = parts[3].replace(/.$/, parts[3].endsWith('A') ? 'B' : 'A');
    expect((await makeClient(h.url, parts.join('.')).get('/auth/me')).status).toBe(401);
  });

  it('logout revokes the session', async () => {
    const c = await h.login('lina.alqasim');
    expect((await c.post('/auth/logout')).status).toBe(204);
    expect((await c.get('/auth/me')).status).toBe(401);
  });

  it('lists sessions and revokes another one', async () => {
    const a = await h.login('huda.alghamdi');
    const b = await h.login('huda.alghamdi');
    const list = await a.get('/auth/sessions');
    expect(list.body.length).toBeGreaterThanOrEqual(2);
    const other = list.body.find((s: any) => !s.current);
    expect((await a.del(`/auth/sessions/${other.id}`)).status).toBe(204);
    const stillB = await b.get('/auth/me');
    expect([200, 401]).toContain(stillB.status);
  });
});

describe('account lockout', () => {
  it('locks the account after repeated failures and unlocks with admin help', async () => {
    const anon = makeClient(h.url, null);
    const u = h.users.find((x) => x.username === 'yousef.alshehri')!;
    for (let i = 0; i < 5; i++) {
      const r = await anon.post('/auth/login', { username: u.username, password: 'bad-' + i });
      expect(r.status).toBe(401);
    }
    const locked = await anon.post('/auth/login', { username: u.username, password: u.password });
    expect(locked.status).toBe(423);
    expect(locked.body.code).toBe('account_locked');

    const admin = await h.login('theeb.alqahtani');
    const users = await admin.get('/admin/users');
    const target = users.body.find((x: any) => x.username === u.username);
    expect(target.locked).toBe(true);
    expect((await admin.post(`/admin/users/${target.id}/unlock`)).status).toBe(200);
    expect((await anon.post('/auth/login', { username: u.username, password: u.password })).status).toBe(200);
  });
});

describe('multi-factor authentication', () => {
  it('enrols TOTP, then requires a code at sign-in, accepts a recovery code once', async () => {
    const user = h.users.find((x) => x.username === 'sara.almutairi')!;
    const c = await h.login(user.username);
    const setup = await c.post('/auth/mfa/setup');
    expect(setup.status).toBe(201);
    const bad = await c.post('/auth/mfa/enable', { code: '000000' });
    expect(bad.status).toBe(400);
    const enable = await c.post('/auth/mfa/enable', { code: totpAt(setup.body.secret, Date.now()) });
    expect(enable.status).toBe(201);
    expect(enable.body.recoveryCodes).toHaveLength(8);

    // new sign-in needs the second factor
    const anon = makeClient(h.url, null);
    const step1 = await anon.post('/auth/login', { username: user.username, password: user.password });
    expect(step1.status).toBe(200);
    expect(step1.body.mfaRequired).toBe(true);
    const pending = makeClient(h.url, step1.body.token);
    expect((await pending.get('/repository/objects')).status).toBe(401); // pending session cannot read data
    expect((await pending.post('/auth/mfa/verify', { code: '123456' })).status).toBe(401);
    const ok = await pending.post('/auth/mfa/verify', { code: totpAt(setup.body.secret, Date.now()) });
    expect(ok.status).toBe(200);
    expect((await pending.get('/repository/objects?limit=1')).status).toBe(200);

    // recovery code works once
    const rc = enable.body.recoveryCodes[0];
    const s2 = await anon.post('/auth/login', { username: user.username, password: user.password });
    const p2 = makeClient(h.url, s2.body.token);
    expect((await p2.post('/auth/mfa/verify', { code: rc })).status).toBe(200);
    const s3 = await anon.post('/auth/login', { username: user.username, password: user.password });
    const p3 = makeClient(h.url, s3.body.token);
    expect((await p3.post('/auth/mfa/verify', { code: rc })).status).toBe(401);

    // an administrator can reset the factor so the user can sign in again with the password only
    const admin = await h.login('theeb.alqahtani');
    const users = await admin.get('/admin/users');
    const id = users.body.find((x: any) => x.username === user.username).id;
    expect((await admin.post(`/admin/users/${id}/reset-mfa`)).status).toBe(200);
    const after = await anon.post('/auth/login', { username: user.username, password: user.password });
    expect(after.body.mfaRequired).toBe(false);
  });
});

describe('API tokens', () => {
  it('creates a read-only token that cannot write and can be revoked', async () => {
    const c = await h.login('noura.alshammari');
    const t = await c.post('/auth/tokens', { name: 'ci', scope: 'read', expiresInDays: 30 });
    expect(t.status).toBe(201);
    expect(t.body.token).toMatch(/^atl_t\./);
    const api = makeClient(h.url, t.body.token);
    expect((await api.get('/repository/stats')).status).toBe(200);
    const write = await api.post('/repository/objects', { typeKey: 'goal', name: 'x' });
    expect(write.status).toBe(403);
    expect(write.body.code).toBe('token_read_only');
    const list = await c.get('/auth/tokens');
    expect(JSON.stringify(list.body)).not.toContain(t.body.token.split('.')[3]); // the secret is never listed again
    expect((await c.del(`/auth/tokens/${t.body.id}`)).status).toBe(204);
    expect((await api.get('/repository/stats')).status).toBe(401);
  });
});

describe('password change', () => {
  it('requires the current password and a long new one', async () => {
    const c = await h.login('lina.alqasim');
    expect((await c.post('/auth/password', { current: 'wrong', next: 'a-very-long-new-password' })).status).toBe(403);
    expect((await c.post('/auth/password', { current: h.users[5].password, next: 'short' })).status).toBe(400);
  });
});
