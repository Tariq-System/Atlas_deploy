// Makes a hosted Bunyan database (for example the one on Render) an exact copy of the database on this computer.
// WARNING: it REPLACES everything in the target: users, elements, relationships, projects, decisions, the audit log, all of it.
// Before it writes anything it saves what is there to a file (private/target-backup-<time>.json), and the whole replacement runs
// in one transaction: if anything fails, the target is left exactly as it was.
//
//   node scripts/clone-database.mjs                            plan only: compares both databases and writes nothing
//   node scripts/clone-database.mjs --apply                    replaces the target (it asks you to type the host name first)
//   node scripts/clone-database.mjs --restore <backup.json>    puts back what the backup file holds (undo)
//   node scripts/clone-database.mjs --target-pglite <dir> ...  use a copy of a local database as the target, to try it first
//
// The target address is a secret: put it in the environment variable TARGET_DATABASE_URL of your own terminal, never in a file or in Git:
//   PowerShell:  $env:TARGET_DATABASE_URL = "postgres://..."   (the "External Database URL" of the database on Render)
//
// Stop the local application first (Ctrl+C in the window that runs it), so that the copy of the local data is complete.
//
// Rules:
//  - Both databases must have the same version of the structure (the same migrations). Deploy the same commit on Render first.
//  - Not copied: sessions, API tokens, sign-in states, idempotency keys and the list of backup files (they belong to one machine).
//    Everyone has to sign in again on the target.
//  - Rows are copied as they are, ids and hashes included, so the audit chain stays intact. The two audit triggers that forbid
//    changing the log are switched off inside the transaction and switched on again before it ends.
//  - For the copied data to be readable on the target, the target must use the same keys as this computer:
//    run  node scripts/export-render-env.mjs  and put those settings in the Render environment first.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline/promises';

const args = process.argv.slice(2);
const flag = (n) => args.includes(n);
const opt = (n, d = '') => {
  const i = args.indexOf(n);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};
const APPLY = flag('--apply');
/** --rehearse: does every step of --apply on the target, checks it, and then rolls the whole transaction back: nothing stays changed. */
const REHEARSE = flag('--rehearse');
let finished = false;
process.on('exit', (code) => {
  if (!finished) console.error(`\nThe program ended before it finished (exit code ${code}). Nothing was changed unless the line "Done" was printed above.`);
});
const step = (s) => console.log(`... ${s}`);
const YES = flag('--yes');
const RESTORE = opt('--restore');
const FROM = opt('--from', 'data/pgdata');
const TARGET_PGLITE = opt('--target-pglite');
/** The address of the target: the environment variable, or the line TARGET_DATABASE_URL=... of private/target.env (a file kept out of Git). */
function targetUrl() {
  if (process.env.TARGET_DATABASE_URL) return process.env.TARGET_DATABASE_URL;
  const file = join(process.cwd(), 'private', 'target.env');
  if (!existsSync(file)) return '';
  const m = /^\s*TARGET_DATABASE_URL\s*=\s*(.+?)\s*$/m.exec(readFileSync(file, 'utf8'));
  return m ? m[1].replace(/^["']|["']$/g, '') : '';
}
const URL_ = targetUrl();

/** True when something listens on the local ports of the application: a copy taken while it runs may be incomplete. */
const listening = (port) => new Promise((resolve) => {
  const s = net.connect({ port, host: '127.0.0.1', timeout: 800 });
  s.on('connect', () => { s.destroy(); resolve(true); });
  s.on('error', () => resolve(false));
  s.on('timeout', () => { s.destroy(); resolve(false); });
});

if (!TARGET_PGLITE && !URL_) {
  console.error('Set TARGET_DATABASE_URL in your terminal, or put the line TARGET_DATABASE_URL=... in private/target.env (the External Database URL of the database on Render), or use --target-pglite <dir>.');
  process.exit(2);
}

/** Tables that are not copied: they belong to one machine, or are only logs of what happened there. */
const NOT_COPIED = ['schema_migrations', 'sessions', 'api_tokens', 'sso_states', 'idempotency_keys', 'backups'];
const AUDIT_TRIGGERS = ['audit_log_chain', 'audit_log_no_update', 'audit_log_no_truncate'];
const CHUNK = 400;
const qi = (s) => `"${String(s).replace(/"/g, '""')}"`;

const { PGlite } = await import('@electric-sql/pglite');

// ---- the two ends: each gives tx(fn) where fn receives q(sql, params) -> rows
function pgliteEnd(dir, label) {
  const db = new PGlite(dir);
  return {
    label,
    tx: (fn) => db.transaction(async (t) => fn(async (sql, params = []) => (await t.query(sql, params)).rows)),
    q: async (sql, params = []) => (await db.query(sql, params)).rows,
    close: () => db.close(),
  };
}
async function postgresEnd(url) {
  const pg = (await import('pg')).default;
  const u = new globalThis.URL(url);
  const local = ['localhost', '127.0.0.1', '::1'].includes(u.hostname);
  u.searchParams.delete('sslmode');
  const pool = new pg.Pool({ connectionString: u.toString(), ssl: local ? false : { rejectUnauthorized: false }, max: 1, connectionTimeoutMillis: 15000, keepAlive: true });
  pool.on('error', (e) => console.error(`(the connection reported: ${e.message})`));
  return {
    label: `PostgreSQL at ${u.hostname}`,
    host: u.hostname,
    async tx(fn) {
      const c = await pool.connect();
      try {
        await c.query('begin');
        const out = await fn(async (sql, params = []) => (await c.query(sql, params)).rows);
        await c.query('commit');
        return out;
      } catch (e) {
        await c.query('rollback').catch(() => undefined);
        throw e;
      } finally {
        c.release();
      }
    },
    q: async (sql, params = []) => (await pool.query(sql, params)).rows,
    close: () => pool.end(),
  };
}

const tmp = mkdtempSync(join(tmpdir(), 'bunyan-clone-'));
let source = null;
let target = null;
const sourceTables = [];

/** Everything about the structure that the copy depends on. */
async function describe(end) {
  const tables = (await end.q("select c.relname as t from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' order by 1")).map((r) => r.t);
  const columns = {};
  for (const r of await end.q("select table_name as t, column_name as c, data_type as d from information_schema.columns where table_schema = 'public' order by table_name, column_name"))
    (columns[r.t] ??= []).push(`${r.c}:${r.d}`);
  const fks = await end.q("select conrelid::regclass::text as a, confrelid::regclass::text as b from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace");
  const migrations = (await end.q('select version, name from schema_migrations order by version')).map((m) => `${m.version}:${m.name}`);
  return { tables, columns, fks, migrations };
}

/** Parents first. A table that points at itself is allowed (it is inserted with one statement). */
function order(tables, fks) {
  const deps = new Map(tables.map((t) => [t, new Set()]));
  for (const f of fks) if (f.a !== f.b && deps.has(f.a) && deps.has(f.b)) deps.get(f.a).add(f.b);
  const out = [];
  const done = new Set();
  const visit = (t, stack = []) => {
    if (done.has(t)) return;
    if (stack.includes(t)) throw new Error(`Circular foreign keys between tables: ${[...stack, t].join(' > ')}`);
    for (const d of deps.get(t)) visit(d, [...stack, t]);
    done.add(t);
    out.push(t);
  };
  for (const t of tables) visit(t);
  return out;
}

/** The tables the content fingerprint covers (keep in step with FINGERPRINT_TABLES in apps/api/src/meta/meta.service.ts). */
const FINGERPRINT_TABLES = ['objects', 'object_versions', 'relationships', 'diagrams', 'diagram_versions', 'decisions', 'change_sets', 'project_requests', 'request_events', 'departments', 'licenses'];
/** A short fingerprint of what people built: the same on two databases that hold the same content. It is what the footer of the platform shows. */
async function fingerprintOf(end) {
  return end.tx(async (q) => {
    await q("set local time zone 'UTC'");
    const parts = [];
    for (const t of FINGERPRINT_TABLES) {
      const r = (await q(`select count(*)::int as n, coalesce(md5(string_agg(md5(to_jsonb(x)::text), '' order by md5(to_jsonb(x)::text))), '') as h from ${qi(t)} x`))[0];
      parts.push(`${t}:${r.n}:${r.h}`);
    }
    return (await q('select md5($1) as h', [parts.join('|')]))[0].h.slice(0, 7);
  });
}
const versionLabel = (n) => `v${String(Math.floor(n / 10000) + 1).padStart(2, '0')}.${Math.floor(n / 100) % 100}.${n % 100}d`;
async function dbCounter(end) {
  const r = (await end.q("select value from app_meta where key = 'db_version'"))[0];
  return Math.max(0, Math.floor(Number(r?.value) || 0));
}

const rowsOf = async (q, t) => (await q(`select to_jsonb(x) as j from ${qi(t)} x`)).map((r) => r.j);
const insertRows = async (q, t, rows, whole) => {
  if (!rows.length) return;
  // one statement when the table points at itself (the check of the references is made at the end of the statement)
  const size = whole ? rows.length : CHUNK;
  for (let i = 0; i < rows.length; i += size)
    await q(`insert into ${qi(t)} select * from jsonb_populate_recordset(null::${qi(t)}, $1::jsonb)`, [JSON.stringify(rows.slice(i, i + size))]);
};

/** The value each counter had on the source, so that the next number is the same too. */
async function readSequences(q) {
  const out = {};
  for (const r of await q("select a.attrelid::regclass::text as t, a.attname as c from pg_attribute a join pg_class k on k.oid = a.attrelid where k.relnamespace = 'public'::regnamespace and k.relkind = 'r' and a.attidentity <> '' and not a.attisdropped")) {
    const s = (await q('select pg_get_serial_sequence($1, $2) as s', [r.t, r.c]))[0].s;
    if (s) out[`${r.t}.${r.c}`] = (await q(`select last_value, is_called from ${s}`))[0];
  }
  return out;
}

async function resetSequences(q, tables, wanted = {}) {
  for (const r of await q("select a.attrelid::regclass::text as t, a.attname as c from pg_attribute a join pg_class k on k.oid = a.attrelid where k.relnamespace = 'public'::regnamespace and k.relkind = 'r' and a.attidentity <> '' and not a.attisdropped")) {
    if (!tables.includes(r.t.replace(/"/g, ''))) continue;
    const w = wanted[`${r.t}.${r.c}`];
    await q(`select setval(pg_get_serial_sequence($1, $2), greatest(coalesce((select max(${qi(r.c)}) from ${r.t}), 0), 1, $3::bigint), $4::boolean or (select max(${qi(r.c)}) is not null from ${r.t}))`, [r.t, r.c, w ? w.last_value : 1, w ? Boolean(w.is_called) : false]);
  }
}

try {
  target = URL_ && !TARGET_PGLITE ? await postgresEnd(URL_) : pgliteEnd(TARGET_PGLITE, `local copy ${TARGET_PGLITE}`);
  const ask = async (prompt) => {
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    try {
      return (await rl.question(prompt)).trim();
    } finally {
      rl.close();
    }
  };
  const confirmTarget = async (what) => {
    if (YES) return;
    const word = target.host ?? 'replace';
    const typed = await ask(`\n${what}\nType "${word}" to continue, anything else stops: `);
    if (typed !== word) throw new Error('Not confirmed. Nothing was written.');
  };

  const tdesc = await describe(target);

  // ------------------------------------------------------------------ undo
  if (RESTORE) {
    const backup = JSON.parse(readFileSync(RESTORE, 'utf8'));
    console.log(`Target: ${target.label}\nBackup: ${RESTORE} (taken ${backup.takenAt}, ${Object.keys(backup.tables).length} tables)`);
    if (!APPLY) {
      console.log('Plan only. Run again with --apply to put the backup back.');
    } else {
      await confirmTarget('This REPLACES the target with the content of the backup file.');
      const copyTables = order(Object.keys(backup.tables), tdesc.fks);
      await target.tx(async (q) => {
        await q('alter table audit_log disable trigger user');
        await q(`truncate table ${[...new Set([...copyTables, ...NOT_COPIED.filter((t) => t !== 'schema_migrations' && tdesc.tables.includes(t))])].map(qi).join(', ')} restart identity cascade`);
        for (const t of copyTables) await insertRows(q, t, backup.tables[t], tdesc.fks.some((f) => f.a === t && f.b === t));
        await resetSequences(q, copyTables);
        await q('alter table audit_log enable trigger user');
      });
      console.log('Restored.');
    }
  } else {
    // ---------------------------------------------------------------- clone
    if (!flag('--force') && ((await listening(4000)) || (await listening(3000)))) {
      throw new Error('The local application is running. Stop it first (Ctrl+C in its window) so that the copy of the local data is complete, or add --force.');
    }
    cpSync(FROM, join(tmp, 'db'), { recursive: true });
    source = pgliteEnd(join(tmp, 'db'), 'local');
    const sdesc = await describe(source);

    const problems = [];
    const missingMig = sdesc.migrations.filter((m) => !tdesc.migrations.includes(m));
    const extraMig = tdesc.migrations.filter((m) => !sdesc.migrations.includes(m));
    if (missingMig.length) problems.push(`The target has not run these migrations (deploy the latest commit on it first): ${missingMig.join(', ')}`);
    if (extraMig.length) problems.push(`The target has migrations this computer does not have (update this computer first): ${extraMig.join(', ')}`);
    const copyTables = order(sdesc.tables.filter((t) => !NOT_COPIED.includes(t)), sdesc.fks);
    for (const t of copyTables) {
      if (!tdesc.tables.includes(t)) problems.push(`The target has no table "${t}".`);
      else if (JSON.stringify(sdesc.columns[t]) !== JSON.stringify(tdesc.columns[t])) problems.push(`The columns of "${t}" differ between the two databases.`);
    }
    if (problems.length) throw new Error(`The two databases do not have the same structure:\n - ${problems.join('\n - ')}`);

    const count = async (end, t) => Number((await end.q(`select count(*)::int as n from ${qi(t)}`))[0].n);
    console.log(`Source: this computer (${FROM})\nTarget: ${target.label}\n`);
    console.log('table'.padEnd(32), 'here'.padStart(8), 'target'.padStart(8));
    let same = true;
    const counts = {};
    for (const t of copyTables) {
      const a = await count(source, t);
      const b = await count(target, t);
      counts[t] = a;
      if (a !== b) same = false;
      if (a || b) console.log(t.padEnd(32), String(a).padStart(8), String(b).padStart(8), a === b ? '' : '  <- differs');
    }
    console.log(`\nNot copied: ${NOT_COPIED.filter((t) => t !== 'schema_migrations').join(', ')}.`);

    // work done on the target that this computer does not have (found in the audit log, sign-ins and backups left out): it would be lost
    const have = new Set((await source.q('select id from audit_log')).map((r) => r.id));
    const onlineOnly = (await target.q("select id, action from audit_log where action not like 'auth.%' and action not like 'audit.%' and action not like 'backup.%' and action not like 'seed.%'")).filter((r) => !have.has(r.id));
    if (onlineOnly.length) {
      const by = {};
      for (const r of onlineOnly) by[r.action.split('.')[0]] = (by[r.action.split('.')[0]] ?? 0) + 1;
      console.log(`\nWork found only on the target (it would be lost): ${onlineOnly.length} recorded actions (${Object.entries(by).map(([k, v]) => `${k} ${v}`).join(', ')}).`);
    }

    if (!sdesc.tables.includes('app_meta')) throw new Error('This computer has no version counter yet: start the application once (npm start) so that it updates its database, stop it, and run this again.');
    const hereN = await dbCounter(source);
    const thereN = await dbCounter(target);
    const fpHere = await fingerprintOf(source);
    const fpThere = await fingerprintOf(target);
    console.log(`\nDatabase version: here ${versionLabel(hereN)}, target ${versionLabel(thereN)}  ->  after this upload the target shows ${versionLabel(hereN + 1)}`);
    console.log(`Content fingerprint: here #${fpHere}, target #${fpThere}${fpHere === fpThere ? '  (the same content)' : '  (different content)'}`);

    if (!APPLY) {
      console.log(same ? '\nThe row counts are the same already.' : '\nPlan only: nothing was written. Run again with --apply to replace the target with the data above.');
    } else {
      if (onlineOnly.length && !flag('--allow-online-loss')) {
        throw new Error(`The target holds ${onlineOnly.length} actions that this computer does not have, so replacing it would lose them. If that is what you want (for example the first time), run again with --allow-online-loss.`);
      }
      await confirmTarget('This REPLACES ALL DATA of the target with the data of this computer. A backup file is saved first.');
      // 1) what is there now, to a file, so that this can be undone
      const backupFile = join(process.cwd(), 'private', `target-backup-${new Date().toISOString().replace(/[:.]/g, '-')}.json`);
      mkdirSync(join(process.cwd(), 'private'), { recursive: true });
      const before = { takenAt: new Date().toISOString(), tables: {} };
      await target.tx(async (q) => {
        for (const t of tdesc.tables.filter((x) => !NOT_COPIED.includes(x))) before.tables[t] = await rowsOf(q, t);
      });
      writeFileSync(backupFile, JSON.stringify(before), { mode: 0o600 });
      console.log(`Saved what the target holds now: ${backupFile}`);

      // 2) read everything from here, then replace in one transaction
      step('reading the local data');
      const data = {};
      let counters = {};
      await source.tx(async (q) => {
        for (const t of copyTables) data[t] = await rowsOf(q, t);
        counters = await readSequences(q);
      });
      // this upload counts: the copy that is written carries the next number of the database version
      const nextN = hereN + 1;
      data.app_meta = data.app_meta.map((r) => (r.key === 'db_version' ? { ...r, value: String(nextN), updated_at: new Date().toISOString() } : r));
      step(`replacing the target (${REHEARSE ? 'rehearsal: it will be rolled back' : 'one transaction'})`);
      await target.tx(async (q) => {
        await q('alter table audit_log disable trigger user');
        step('the audit protection is off inside this transaction; emptying the tables');
        await q(`truncate table ${[...new Set([...copyTables, ...NOT_COPIED.filter((t) => t !== 'schema_migrations' && tdesc.tables.includes(t))])].map(qi).join(', ')} restart identity cascade`);
        step('writing the rows');
        for (const t of copyTables) await insertRows(q, t, data[t], sdesc.fks.some((f) => f.a === t && f.b === t));
        await resetSequences(q, copyTables, counters);
        step('checking the rows');
        // 3) the same rows and the same audit chain
        for (const t of copyTables) {
          const n = Number((await q(`select count(*)::int as n from ${qi(t)}`))[0].n);
          if (n !== counts[t]) throw new Error(`Table ${t}: ${n} rows were written, ${counts[t]} expected. Nothing was changed.`);
        }
        const here = await source.q('select seq, hash from audit_log order by seq desc limit 1');
        const there = await q('select seq, hash from audit_log order by seq desc limit 1');
        // PostgreSQL returns a bigint (seq) as text and the local engine as a number: compare them as text
        const tip = (rows) => JSON.stringify(rows.map((r) => ({ seq: String(r.seq), hash: r.hash })));
        if (tip(here) !== tip(there)) throw new Error('The last audit entry differs after the copy. Nothing was changed.');
        await q('alter table audit_log enable trigger user');
        const live = (await q("select count(*)::int as n from pg_trigger where tgrelid = 'audit_log'::regclass and not tgisinternal and tgenabled = 'O'"))[0].n;
        if (live !== AUDIT_TRIGGERS.length) throw new Error('The audit triggers are not all on again. Nothing was changed.');
        if (REHEARSE) throw new Error('REHEARSAL_OK');
      }).catch((e) => {
        if (e?.message === 'REHEARSAL_OK') {
          console.log('\nRehearsal complete: every step worked on the target and was rolled back. Nothing was changed.');
          finished = true;
          return source.close().catch(() => undefined).then(() => target.close()).catch(() => undefined).then(() => {
            rmSync(tmp, { recursive: true, force: true });
            process.exit(0);
          });
        }
        throw e;
      });
      // the local database takes the same number, so that both show the same version (the application is stopped: the folder is free)
      let localNote = '';
      if (!flag('--force')) {
        const local = new PGlite(FROM);
        try {
          await local.query("update app_meta set value = $1, updated_at = now() where key = 'db_version'", [String(nextN)]);
        } finally {
          await local.close();
        }
      } else {
        localNote = '  (--force was used: set the local counter yourself, or run again without it)';
      }
      const fpAfter = await fingerprintOf(target);
      console.log(`\nDatabase version now: ${versionLabel(nextN)} on both.${localNote}\nContent fingerprint: here #${fpHere}, target #${fpAfter}${fpHere === fpAfter ? '  -> identical' : '  -> DIFFERENT, check before relying on it'}`);
      console.log('\nDone: the target now holds the same data as this computer.');
      console.log(`To undo:  node scripts/clone-database.mjs --restore "${backupFile}" --apply`);
      console.log('Everyone has to sign in again on the target.');
    }
  }
  finished = true;
} catch (e) {
  // never print the address or the password: only what went wrong
  console.error(`\nStopped, nothing was changed: ${e?.code ? `${e.code} ` : ''}${String(e?.message ?? '').replace(/postgres(ql)?:\/\/\S+/gi, '[address]') || 'could not reach the target database'}`);
  process.exitCode = 1;
  finished = true;
} finally {
  await source?.close().catch(() => undefined);
  await target?.close().catch(() => undefined);
  rmSync(tmp, { recursive: true, force: true });
}
