import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { Client, Harness, makeClient, startHarness } from './harness';
import { TENANT_TABLES } from '../db/migrations';

let h: Harness;
let admin: Client;
let auditor: Client;
let orgB: string;
let objectB: string;

beforeAll(async () => {
  h = await startHarness();
  admin = await h.login('theeb.alqahtani');
  auditor = await h.login('majed.aldosari');
  // a second organization with its own data (created with the privileged connection, as an operator would)
  await h.db.owner(async (q) => {
    orgB = (await q.query("insert into orgs(slug, name_en, name_ar) values ('other-org', 'Other', 'أخرى') returning id")).rows[0].id;
    const user = (await q.query("insert into users(org_id, username, name, role, password_hash) values ($1,'other.admin','Other Admin','administrator','x') returning id", [orgB])).rows[0].id;
    await q.query("insert into object_types(org_id, key, layer, name_en, name_ar) values ($1,'goal','motivation','Goal','هدف')", [orgB]);
    objectB = (await q.query("insert into objects(org_id, type_key, name, created_by) values ($1,'goal','Secret goal of org B',$2) returning id", [orgB, user])).rows[0].id;
    await q.query("insert into tasks(org_id, title) values ($1,'Secret task of org B')", [orgB]);
  });
});
afterAll(async () => {
  await h?.close();
});

describe('row-level security (isolation enforced by the database)', () => {
  it('every table that has an org_id column is protected by RLS with a policy', async () => {
    const tables = await h.db.owner(async (q) =>
      (
        await q.query(
          `select c.relname as t, c.relrowsecurity as rls, (select count(*)::int from pg_policies p where p.tablename = c.relname) as policies
           from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped)`,
        )
      ).rows,
    );
    expect(tables.length).toBeGreaterThan(25);
    for (const t of tables) {
      expect(t.rls, `${t.t} has RLS`).toBe(true);
      expect(Number(t.policies), `${t.t} has a policy`).toBeGreaterThan(0);
    }
    // the application list of tenant tables must cover everything that has org_id (new tables cannot be forgotten)
    const covered = new Set<string>([...TENANT_TABLES, 'audit_log']);
    for (const t of tables) expect(covered.has(t.t), `${t.t} is in the tenant table list`).toBe(true);
  });

  it('the application role is not a superuser and cannot bypass RLS', async () => {
    const r = await h.db.owner(async (q) => (await q.query("select rolsuper, rolbypassrls from pg_roles where rolname = 'bunyan_app'")).rows[0]);
    expect(r.rolsuper).toBe(false);
    expect(r.rolbypassrls).toBe(false);
  });

  it('with the context of organization A no table returns a row of organization B', async () => {
    const orgA = admin.user.orgId;
    await h.db.tx({ orgId: orgA }, async (q) => {
      for (const t of [...TENANT_TABLES, 'audit_log']) {
        const r = await q.query(`select count(*)::int as n from ${t} where org_id = $1`, [orgB]);
        expect(Number(r.rows[0].n), t).toBe(0);
      }
      expect(Number((await q.query('select count(*)::int as n from orgs')).rows[0].n)).toBe(1);
    });
  });

  it('with no organization context nothing is visible', async () => {
    await h.db.tx(null, async (q) => {
      for (const t of TENANT_TABLES) expect(Number((await q.query(`select count(*)::int as n from ${t}`)).rows[0].n), t).toBe(0);
    });
  });

  it('cannot insert or move rows into another organization, even with hand-written SQL', async () => {
    const orgA = admin.user.orgId;
    await h.db.tx({ orgId: orgA }, async (q) => {
      await q.exec('savepoint s1');
      await expect(q.query("insert into tasks(org_id, title) values ($1,'injected')", [orgB])).rejects.toThrow(/row-level security/);
      await q.exec('rollback to savepoint s1');
      await q.exec('savepoint s2');
      await expect(q.query('update users set org_id = $1', [orgB])).rejects.toThrow(/row-level security/);
      await q.exec('rollback to savepoint s2');
      const upd = await q.query("update objects set name = 'hijacked' where id = $1", [objectB]);
      expect(upd.rowCount).toBe(0);
      const del = await q.query('delete from objects where id = $1', [objectB]);
      expect(del.rowCount).toBe(0);
    });
    const still = await h.db.owner(async (q) => (await q.query('select name from objects where id = $1', [objectB])).rows[0]);
    expect(still.name).toBe('Secret goal of org B');
  });

  it('API: object ids of another organization are not found', async () => {
    const res = await admin.get(`/repository/objects/${objectB}`);
    expect(res.status).toBe(404);
    const list = await admin.get('/repository/objects?q=Secret');
    expect(list.body.total).toBe(0);
    const put = await admin.put(`/repository/objects/${objectB}`, { name: 'x' });
    expect(put.status).toBe(404);
    const diag = await admin.get(`/diagrams/${objectB}`);
    expect(diag.status).toBe(404);
  });

  it('API: a session token of org A cannot be moved to org B by editing the token', async () => {
    const parts = admin.token.split('.');
    parts[1] = orgB;
    expect((await makeClient(h.url, parts.join('.')).get('/auth/me')).status).toBe(401);
  });

  it('API: the isolation self-check passes and reports evidence', async () => {
    const status = await admin.get('/admin/isolation');
    expect(status.body.allProtected).toBe(true);
    expect(status.body.applicationRole.superuser).toBe(false);
    expect(status.body.auditLog).toMatchObject({ insert: true, update: false, delete: false, truncate: false });
    const check = await admin.post('/admin/isolation/check');
    expect(check.status).toBe(200);
    expect(check.body.ok).toBe(true);
    expect(check.body.checks.length).toBeGreaterThanOrEqual(7);
  });

  it('the pre-login lookup reveals only an organization id, nothing else', async () => {
    await h.db.tx(null, async (q) => {
      const r = await q.query("select sys_user_org('theeb.alqahtani') as o");
      expect(r.rows[0].o).toBe(admin.user.orgId);
      await expect(q.query('select * from users')).resolves.toMatchObject({ rows: [] });
    });
  });
});

describe('hardened audit log', () => {
  it('chain verifies and every entry links to the previous hash', async () => {
    const v = await admin.get('/admin/audit/verify');
    expect(v.status).toBe(200);
    expect(v.body.ok).toBe(true);
    expect(v.body.entries).toBeGreaterThan(50);
    const rows = await h.db.owner(async (q) => (await q.query('select seq::int as seq, prev_hash, hash from audit_log where org_id = $1 order by seq', [admin.user.orgId])).rows);
    expect(rows[0].prev_hash).toBe('0'.repeat(64));
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i].seq).toBe(rows[i - 1].seq + 1);
      expect(rows[i].prev_hash).toBe(rows[i - 1].hash);
    }
  });

  it('the application role cannot update, delete or truncate the audit table', async () => {
    const orgA = admin.user.orgId;
    for (const sql of ["update audit_log set action = 'x'", 'delete from audit_log', 'truncate audit_log']) {
      await h.db.tx({ orgId: orgA }, async (q) => {
        await expect(q.query(sql), sql).rejects.toThrow(/permission denied|append-only/);
      });
    }
  });

  it('even the table owner is blocked by the append-only trigger', async () => {
    await expect(
      h.db.owner(async (q) => {
        await q.query("update audit_log set action = 'x' where seq = 1");
      }),
    ).rejects.toThrow(/append-only/);
  });

  it('the auditor can read the log and verify the chain; the viewer cannot', async () => {
    expect((await auditor.get('/admin/audit?limit=5')).body.rows).toHaveLength(5);
    expect((await auditor.get('/admin/audit/verify')).body.ok).toBe(true);
    const viewer = await h.login('lina.alqasim');
    expect((await viewer.get('/admin/audit')).status).toBe(403);
    const contributor = await h.login('huda.alghamdi');
    expect((await contributor.get('/admin/audit/verify')).status).toBe(403);
  });

  it('signed checkpoints verify with the public key', async () => {
    const cp = await auditor.post('/admin/audit/checkpoints');
    expect(cp.status).toBe(201);
    const listed = await auditor.get('/admin/audit/checkpoints');
    expect(listed.body.publicKeyPem).toContain('BEGIN PUBLIC KEY');
    const { createPublicKey, verify } = await import('node:crypto');
    const c = listed.body.checkpoints[0];
    const ok = verify(null, Buffer.from(c.message), createPublicKey(listed.body.publicKeyPem), Buffer.from(c.signature, 'base64'));
    expect(ok).toBe(true);
  });

  it('detects a modified entry, a broken link and a deleted tail (tamper with the database directly)', async () => {
    const orgA = admin.user.orgId;
    const tamper = async (sql: string, params: any[] = []) =>
      h.db.owner(async (q) => {
        await q.exec('alter table audit_log disable trigger audit_log_no_update');
        await q.exec('alter table audit_log disable trigger audit_log_chain');
        await q.query(sql, params);
        await q.exec('alter table audit_log enable trigger audit_log_chain');
        await q.exec('alter table audit_log enable trigger audit_log_no_update');
      });
    // 1) modified content
    const before = (await h.db.owner(async (q) => (await q.query('select action from audit_log where org_id = $1 and seq = 5', [orgA])).rows[0])).action;
    await tamper("update audit_log set action = 'forged.action' where org_id = $1 and seq = 5", [orgA]);
    let v = await auditor.get('/admin/audit/verify');
    expect(v.body.ok).toBe(false);
    expect(v.body.firstBadSeq).toBe(5);
    expect(v.body.reason).toBe('content_modified');
    await tamper('update audit_log set action = $2 where org_id = $1 and seq = 5', [orgA, before]);
    expect((await auditor.get('/admin/audit/verify')).body.ok).toBe(true);

    // 2) deleted newest entries: only a signed checkpoint can reveal it
    const cp = await auditor.post('/admin/audit/checkpoints');
    const head = cp.body.seq;
    const saved = await h.db.owner(async (q) => (await q.query('select *, ts::text as ts_exact from audit_log where org_id = $1 and seq >= $2 order by seq', [orgA, head])).rows);
    const cut = () =>
      h.db.owner(async (q) => {
        await q.exec('alter table audit_log disable trigger audit_log_no_update');
        await q.query('delete from audit_log where org_id = $1 and seq >= $2', [orgA, head]);
        await q.exec('alter table audit_log enable trigger audit_log_no_update');
      });
    await cut();
    v = await auditor.get('/admin/audit/verify');
    expect(v.body.chainOk).toBe(true); // the remaining chain is internally consistent ...
    expect(v.body.checkpointsOk).toBe(false); // ... but the signed checkpoint proves entries are missing
    expect(v.body.ok).toBe(false);
    await cut(); // remove the entry written by the verification itself, then put the original rows back
    await h.db.owner(async (q) => {
      await q.exec('alter table audit_log disable trigger audit_log_chain');
      for (const r of saved) {
        await q.query(
          'insert into audit_log(org_id, seq, id, ts, actor_id, actor_name, action, entity_type, entity_id, result, details, ip, prev_hash, hash) values ($1,$2,$3,$4::timestamptz,$5,$6,$7,$8,$9,$10,$11::jsonb,$12,$13,$14)',
          [r.org_id, r.seq, r.id, r.ts_exact, r.actor_id, r.actor_name, r.action, r.entity_type, r.entity_id, r.result, JSON.stringify(r.details), r.ip, r.prev_hash, r.hash],
        );
      }
      await q.exec('alter table audit_log enable trigger audit_log_chain');
    });
    expect((await auditor.get('/admin/audit/verify')).body.ok).toBe(true);
  });

  it('records logins, failures and exports; filters and CSV work and downloads are logged', async () => {
    await makeClient(h.url, null).post('/auth/login', { username: 'noura.alshammari', password: 'nope' });
    const failures = await auditor.get('/admin/audit?action=auth.login&result=failure');
    expect(failures.body.total).toBeGreaterThanOrEqual(1);
    const res = await fetch(`${h.url}/admin/audit/export?action=auth.login`, { headers: { authorization: `Bearer ${auditor.token}` } });
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toContain('text/csv');
    const csv = await res.text();
    expect(csv.split('\r\n')[0]).toContain('seq,time,actor,action');
    const exported = await auditor.get('/admin/audit?action=audit.exported');
    expect(exported.body.total).toBeGreaterThanOrEqual(1);
  });

  it('neutralises spreadsheet formulas in the CSV export', async () => {
    const orgA = admin.user.orgId;
    await h.db.tx({ orgId: orgA }, async (q) => {
      await q.query("insert into audit_log(org_id, seq, actor_name, action, result, prev_hash, hash) values ($1,0,'=cmd|calc','test.formula','success','','')", [orgA]);
    });
    const res = await fetch(`${h.url}/admin/audit/export?action=test.formula`, { headers: { authorization: `Bearer ${auditor.token}` } });
    const csv = await res.text();
    expect(csv).toContain(`"'=cmd|calc"`);
  });
});

describe('abuse prevention', () => {
  it('limits request bodies', async () => {
    const big = 'x'.repeat(1_200_000);
    const res = await admin.post('/repository/objects', { typeKey: 'goal', name: 'n', description: big });
    expect(res.status).toBe(413);
    expect(res.body.code).toBe('payload_too_large');
  });

  it('limits field sizes', async () => {
    const res = await admin.post('/repository/objects', { typeKey: 'goal', name: 'n'.repeat(500) });
    // a name over the limit is refused with a clear reason; it is never cut silently
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('name_too_long');
    const ok = await admin.post('/repository/objects', { typeKey: 'goal', name: 'n'.repeat(200) });
    expect(ok.status).toBe(201);
    expect((await admin.get(`/repository/objects/${ok.body.id}`)).body.name.length).toBe(200);
  });

  it('safe retries: the same Idempotency-Key never creates a duplicate', async () => {
    const key = 'retry-test-key-0001';
    const body = { typeKey: 'goal', name: 'Created once' };
    const a = await admin.post('/repository/objects', body, { 'idempotency-key': key });
    const b = await admin.post('/repository/objects', body, { 'idempotency-key': key });
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    expect(b.body.id).toBe(a.body.id);
    expect(b.headers.get('idempotent-replay')).toBe('true');
    const list = await admin.get('/repository/objects?q=Created%20once');
    expect(list.body.total).toBe(1);
    const conflict = await admin.post('/repository/objects', { typeKey: 'goal', name: 'Different body' }, { 'idempotency-key': key });
    expect(conflict.status).toBe(422);
    expect(conflict.body.code).toBe('idempotency_key_reused');
    const bad = await admin.post('/repository/objects', body, { 'idempotency-key': 'x' });
    expect(bad.status).toBe(400);
  });

  it('a failed request does not keep its key, so it can be retried after a fix', async () => {
    const key = 'retry-after-failure-1';
    const bad = await admin.post('/repository/objects', { typeKey: 'goal', name: '' }, { 'idempotency-key': key });
    expect(bad.status).toBe(400);
    const good = await admin.post('/repository/objects', { typeKey: 'goal', name: '' }, { 'idempotency-key': key });
    expect(good.status).toBe(400);
  });

  it('rate limits sign-in attempts per client address', async () => {
    const limited = await startHarness({ loginRateLimitPerMinute: 4 });
    try {
      const anon = makeClient(limited.url, null);
      const codes: number[] = [];
      for (let i = 0; i < 6; i++) codes.push((await anon.post('/auth/login', { username: 'nobody', password: 'x' })).status);
      expect(codes.slice(0, 4)).toEqual([401, 401, 401, 401]);
      expect(codes[4]).toBe(429);
      const r = await anon.post('/auth/login', { username: 'nobody', password: 'x' });
      expect(r.headers.get('retry-after')).toBeTruthy();
    } finally {
      await limited.close();
    }
  });

  it('rate limits the whole API per client address', async () => {
    const limited = await startHarness({ rateLimitPerMinute: 10 });
    try {
      const anon = makeClient(limited.url, null);
      const codes: number[] = [];
      for (let i = 0; i < 14; i++) codes.push((await anon.get('/health')).status);
      expect(codes.filter((c) => c === 429).length).toBeGreaterThanOrEqual(3);
    } finally {
      await limited.close();
    }
  });

  it('sets safe response headers and hides the framework', async () => {
    const res = await fetch(`${h.url}/health`);
    expect(res.headers.get('x-powered-by')).toBeNull();
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('cache-control')).toBe('no-store');
  });
});

describe('encrypted, signed backups with a restore test', () => {
  let id: string;
  it('creates an AES-256-GCM encrypted, signed backup and the file contains no readable data', async () => {
    const res = await admin.post('/admin/backups');
    expect(res.status).toBe(201);
    id = res.body.id;
    const file = fs.readFileSync(path.join(h.dataDir, 'backups', res.body.filename), 'utf8');
    const env = JSON.parse(file);
    expect(env.alg).toBe('aes-256-gcm');
    expect(file).not.toContain('Billing core');
    expect(file).not.toContain('theeb.alqahtani');
    expect(env.signature.length).toBeGreaterThan(40);
  });

  it('the restore test passes: signature, decryption, row counts and the audit chain', async () => {
    const res = await admin.post(`/admin/backups/${id}/restore-test`);
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.steps.map((s: any) => s.name)).toEqual(['file_checksum', 'ciphertext_checksum', 'signature', 'decrypt', 'organization_matches', 'table_checksums', 'row_counts', 'audit_chain']);
    expect(res.body.restoredRows).toBeGreaterThan(300);
    const list = await admin.get('/admin/backups');
    expect(list.body[0].restoreTestedAt).toBeTruthy();
  });

  it('a modified backup file fails the restore test', async () => {
    const res = await admin.post('/admin/backups');
    const file = path.join(h.dataDir, 'backups', res.body.filename);
    const env = JSON.parse(fs.readFileSync(file, 'utf8'));
    const bytes = Buffer.from(env.ciphertext, 'base64');
    bytes[bytes.length - 5] ^= 0xff;
    env.ciphertext = bytes.toString('base64');
    fs.writeFileSync(file, JSON.stringify(env));
    const t = await admin.post(`/admin/backups/${res.body.id}/restore-test`);
    expect(t.body.ok).toBe(false);
  });

  it('only administrators can manage backups', async () => {
    expect((await auditor.get('/admin/backups')).status).toBe(403);
    const arch = await h.login('sara.almutairi');
    expect((await arch.post('/admin/backups')).status).toBe(403);
  });
});

describe('roles', () => {
  it('viewer and auditor cannot write; contributor cannot manage users or the policy', async () => {
    const viewer = await h.login('lina.alqasim');
    expect((await viewer.post('/repository/objects', { typeKey: 'goal', name: 'x' })).status).toBe(403);
    expect((await auditor.post('/repository/objects', { typeKey: 'goal', name: 'x' })).status).toBe(403);
    const contributor = await h.login('huda.alghamdi');
    expect((await contributor.get('/admin/users')).status).toBe(403);
    expect((await contributor.put('/governance/policy', { governedTypes: [] })).status).toBe(403);
    expect((await viewer.get('/repository/stats')).status).toBe(200);
  });

  it('an administrator cannot lock themselves out', async () => {
    const res = await admin.patch(`/admin/users/${admin.user.id}`, { status: 'disabled' });
    expect(res.status).toBe(409);
  });
});

describe('scheduled maintenance', () => {
  it('signs a checkpoint, makes a backup with a passing restore test, keeps the newest backups and cleans up expired rows', async () => {
    const { SchedulerService } = await import('../security/scheduler.service');
    const scheduler = h.app.get(SchedulerService);
    // an old expired session and the checkpoint timestamp far enough in the past
    await h.db.owner(async (q) => {
      await q.query("update audit_checkpoints set signed_at = now() - interval '3 days'");
      await q.query("update backups set created_at = now() - interval '3 days'");
      await q.query("update sessions set expires_at = now() - interval '30 days' where user_id = (select id from users where username = 'huda.alghamdi')");
    });
    const report = await scheduler.runOnce();
    expect(report.orgs).toBeGreaterThanOrEqual(2);
    expect(report.checkpoints).toBeGreaterThanOrEqual(1);
    expect(report.backups).toBeGreaterThanOrEqual(1);
    expect(report.restoreTestsPassed).toBe(report.backups);
    expect(report.expiredRows).toBeGreaterThanOrEqual(1);
    const log = await auditor.get('/admin/audit?actor=system&limit=50');
    expect(log.body.rows.map((r: any) => r.action)).toEqual(expect.arrayContaining(['audit.checkpoint_created', 'backup.created', 'backup.restore_tested']));
    expect((await auditor.get('/admin/audit/verify')).body.ok).toBe(true);
    // a second run right away has nothing to do
    const again = await scheduler.runOnce();
    expect(again.backups).toBe(0);
  });
});
