// Copies chosen project requests, with their events, yearly payment parts and expenses, from the local database to another Bunyan database
// (for example the one on Render). It only adds: nothing in the target is changed or deleted, and a project that is already there is skipped.
//
//   node scripts/copy-projects.mjs                            rehearsal: shows what would be copied and writes nothing
//   node scripts/copy-projects.mjs --apply                    writes (the target is read from TARGET_DATABASE_URL)
//   node scripts/copy-projects.mjs --target-pglite <dir> ...   use a copy of a local database as the target, to try it first
//
// Options: --from <dir>   the local database folder (default data/pgdata; it is copied first, so the app may keep running)
//          --title "<t>"  a project title to copy (repeat it); the default is the four projects entered on 15 to 18 December 2026
//          --org <slug>   the organization in both databases (default DTE661)
//
// The target address is a secret: put it in the environment variable TARGET_DATABASE_URL of your own terminal, never in a file or in Git:
//   PowerShell:  $env:TARGET_DATABASE_URL = "postgres://..."   (the "External Database URL" of the database on Render)
//
// People and departments are matched by name, not by id: the department by its unit key, the people by user name. A project whose
// department or requester does not exist in the target is not copied. The copy is written outside the application, so it adds no
// line to the audit log of the target; the audit chain itself is not touched.
import { cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, fallback) => {
  const i = args.indexOf(name);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : fallback;
};
const many = (name) => args.flatMap((a, i) => (a === name && args[i + 1] ? [args[i + 1]] : []));

const APPLY = flag('--apply');
const SLUG = opt('--org', 'DTE661');
const FROM = opt('--from', 'data/pgdata');
const TITLES = many('--title').length
  ? many('--title')
  : ['مشروع التدريب الالكتروني المطور', 'فحص أمن الشبكات', 'خدمة جدار حماية', 'مشروع الامن السيبراني'];
const TARGET_PGLITE = opt('--target-pglite', '');
const URL = process.env.TARGET_DATABASE_URL ?? '';

if (!TARGET_PGLITE && !URL) {
  console.error('Set TARGET_DATABASE_URL in your terminal first (the External Database URL of the database on Render), or use --target-pglite <dir>.');
  process.exit(2);
}

const { PGlite } = await import('@electric-sql/pglite');

// ---- source: a copy of the local database, opened read-only in practice
const tmp = mkdtempSync(join(tmpdir(), 'bunyan-src-'));
cpSync(FROM, join(tmp, 'db'), { recursive: true });
const src = new PGlite(join(tmp, 'db'));
const S = async (sql, params = []) => (await src.query(sql, params)).rows;

// ---- target: PostgreSQL by address, or a local PGlite folder for a rehearsal
let target;
if (TARGET_PGLITE) {
  const db = new PGlite(TARGET_PGLITE);
  target = {
    label: `local copy ${TARGET_PGLITE}`,
    async tx(fn) {
      return db.transaction(async (t) => fn(async (sql, params = []) => (await t.query(sql, params)).rows));
    },
    async close() {
      await db.close();
    },
  };
} else {
  const pg = (await import('pg')).default;
  const u = new globalThis.URL(URL);
  const local = ['localhost', '127.0.0.1', '::1'].includes(u.hostname);
  u.searchParams.delete('sslmode');
  const pool = new pg.Pool({ connectionString: u.toString(), ssl: local ? false : { rejectUnauthorized: false }, max: 1, connectionTimeoutMillis: 15000 });
  target = {
    label: `PostgreSQL at ${u.hostname}`,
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
    async close() {
      await pool.end();
    },
  };
}

class Rehearsal extends Error {}

try {
  // ---- read what to copy
  const srcOrg = (await S('select id from orgs where slug = $1', [SLUG]))[0];
  if (!srcOrg) throw new Error(`The local database has no organization "${SLUG}".`);
  const plan = [];
  for (const title of TITLES) {
    const rows = await S(
      `select p.*, (select username from users u where u.id = p.requester_id) as req_user, (select username from users u where u.id = p.advisor_id) as adv_user,
              (select org_key from departments d where d.id = p.department_id) as dep_key, (select name_en from departments d where d.id = p.department_id) as dep_name
         from project_requests p where p.org_id = $1 and p.title = $2`,
      [srcOrg.id, title],
    );
    if (rows.length !== 1) throw new Error(`Expected one local project titled "${title}", found ${rows.length}.`);
    const p = rows[0];
    plan.push({
      p,
      events: await S('select e.*, (select username from users u where u.id = e.actor_id) as actor_user from request_events e where e.request_id = $1 order by e.created_at', [p.id]),
      allocations: await S('select fiscal_year, amount from request_allocations where request_id = $1 order by fiscal_year', [p.id]),
      expenses: await S('select x.*, (select username from users u where u.id = x.created_by) as by_user from project_expenses x where x.request_id = $1 order by x.spent_on', [p.id]),
    });
  }

  console.log(`Target: ${target.label}${APPLY ? '' : '  (rehearsal: nothing will be written)'}\n`);
  const summary = await target.tx(async (q) => {
    const org = (await q('select id from orgs where slug = $1', [SLUG]))[0];
    if (!org) throw new Error(`The target database has no organization "${SLUG}".`);
    await q('set local role bunyan_app');
    await q("select set_config('app.org_id', $1, true)", [org.id]);
    const done = [];
    for (const { p, events, allocations, expenses } of plan) {
      const where = `"${p.title}" (${p.dep_name})`;
      const dep = (await q('select id from departments where org_id = $1 and org_key = $2', [org.id, p.dep_key]))[0];
      if (!dep) {
        done.push(`SKIP  ${where}: the department "${p.dep_key}" does not exist in the target`);
        continue;
      }
      const user = async (name) => (name ? (await q('select id from users where org_id = $1 and username = $2', [org.id, name]))[0]?.id ?? null : null);
      const requester = await user(p.req_user);
      if (!requester) {
        done.push(`SKIP  ${where}: the requester "${p.req_user}" does not exist in the target`);
        continue;
      }
      if ((await q('select 1 from project_requests where org_id = $1 and (id = $2 or (department_id = $3 and title = $4))', [org.id, p.id, dep.id, p.title])).length) {
        done.push(`SKIP  ${where}: already there`);
        continue;
      }
      const advisor = await user(p.adv_user);
      const notes = [];
      if (p.adv_user && !advisor) notes.push(`advisor "${p.adv_user}" not found, left empty`);
      if (p.previous_request_id) notes.push('link to an earlier request not copied');
      await q(
        `insert into project_requests(id, org_id, department_id, requester_id, title, description, amount, status, decided_by, ai_verdict, reason_code, reason_text, reason_params,
                                      consult_note, advisor_id, created_at, updated_at, years, start_year, execution_status)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15,$16,$17,$18,$19,$20)`,
        [p.id, org.id, dep.id, requester, p.title, p.description, p.amount, p.status, p.decided_by, p.ai_verdict, p.reason_code, p.reason_text, JSON.stringify(p.reason_params ?? {}), p.consult_note, advisor, p.created_at, p.updated_at, p.years, p.start_year, p.execution_status],
      );
      for (const e of events)
        await q('insert into request_events(id, org_id, request_id, kind, actor_id, actor_name, note, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)', [e.id, org.id, p.id, e.kind, await user(e.actor_user), e.actor_name, e.note, e.created_at]);
      for (const a of allocations) await q('insert into request_allocations(org_id, request_id, fiscal_year, amount) values ($1,$2,$3,$4)', [org.id, p.id, a.fiscal_year, a.amount]);
      for (const x of expenses)
        await q('insert into project_expenses(id, org_id, request_id, spent_on, amount, note, created_by, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)', [x.id, org.id, p.id, x.spent_on, x.amount, x.note, await user(x.by_user), x.created_at]);
      // what is in the target now for this project
      const got = {
        events: Number((await q('select count(*)::int as n from request_events where request_id = $1', [p.id]))[0].n),
        allocations: Number((await q('select count(*)::int as n from request_allocations where request_id = $1', [p.id]))[0].n),
      };
      if (got.events !== events.length || got.allocations !== allocations.length) throw new Error(`The copy of ${where} is incomplete, nothing was written.`);
      done.push(`COPY  ${where}: ${p.status}, ${Number(p.amount).toLocaleString('en-US')} over ${p.years} year(s) from ${p.start_year}; ${events.length} events, ${allocations.length} yearly parts, ${expenses.length} expenses${notes.length ? `; ${notes.join('; ')}` : ''}`);
    }
    const total = (await q('select count(*)::int as n from project_requests where org_id = $1', [org.id]))[0].n;
    if (!APPLY) throw Object.assign(new Rehearsal('rehearsal'), { done, total });
    return { done, total };
  }).catch((e) => {
    if (e instanceof Rehearsal) return { done: e.done, total: e.total, rehearsal: true };
    throw e;
  });

  for (const line of summary.done) console.log(line);
  console.log(`\nProjects in the target ${summary.rehearsal ? 'would be' : 'now'}: ${summary.total}${summary.rehearsal ? ' (including the ones above marked COPY)' : ''}`);
  if (summary.rehearsal) console.log('Nothing was written. Run again with --apply to write.');
} catch (e) {
  // never print the address or the password: only what went wrong
  console.error(`Stopped, nothing was written: ${e?.code ? `${e.code} ` : ''}${String(e?.message ?? '').replace(/postgres(ql)?:\/\/\S+/gi, '[address]') || 'could not reach the target database'}`);
  process.exitCode = 1;
} finally {
  await src.close();
  rmSync(tmp, { recursive: true, force: true });
  await target.close();
}
