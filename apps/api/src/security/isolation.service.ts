import { Injectable } from '@nestjs/common';
import * as crypto from 'node:crypto';
import { AuthCtx } from '../common/auth-context';
import { TENANT_TABLES } from '../db/migrations';
import { DbService, Q } from '../db/db.service';

export interface IsolationCheck {
  name: string;
  ok: boolean;
  detail?: string;
}

/** Evidence that tenant isolation is enforced by the database (row-level security), not by application code. */
@Injectable()
export class IsolationService {
  constructor(private readonly db: DbService) {}

  async status(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) => {
      const tables = (
        await q.query(
          `select c.relname as table, c.relrowsecurity as rls, (select count(*)::int from pg_policies p where p.tablename = c.relname and p.schemaname = 'public') as policies
           from pg_class c join pg_namespace n on n.oid = c.relnamespace
           where n.nspname = 'public' and c.relkind = 'r' and exists (select 1 from pg_attribute a where a.attrelid = c.oid and a.attname = 'org_id' and not a.attisdropped)
           order by c.relname`,
        )
      ).rows;
      const role = (await q.query("select rolsuper, rolbypassrls from pg_roles where rolname = 'bunyan_app'")).rows[0];
      const audit = (
        await q.query(
          `select has_table_privilege('bunyan_app','audit_log','UPDATE') as upd, has_table_privilege('bunyan_app','audit_log','DELETE') as del,
                  has_table_privilege('bunyan_app','audit_log','TRUNCATE') as trunc, has_table_privilege('bunyan_app','audit_log','INSERT') as ins`,
        )
      ).rows[0];
      return {
        tables: tables.map((t) => ({ table: t.table, rls: !!t.rls, policies: Number(t.policies) })),
        allProtected: tables.length > 0 && tables.every((t) => t.rls && Number(t.policies) > 0),
        applicationRole: { name: 'bunyan_app', superuser: !!role?.rolsuper, bypassRls: !!role?.rolbypassrls },
        auditLog: { insert: !!audit.ins, update: !!audit.upd, delete: !!audit.del, truncate: !!audit.trunc },
      };
    });
  }

  /** Run live isolation probes as the application role with a foreign organization context. */
  async check(ctx: AuthCtx) {
    const checks: IsolationCheck[] = [];
    const foreign = crypto.randomUUID();

    // 1) with another organization's context no tenant table may return a row
    await this.db.tx({ orgId: foreign }, async (q) => {
      let leaked = 0;
      for (const t of TENANT_TABLES) leaked += Number((await q.query(`select count(*)::int as n from ${t}`)).rows[0].n);
      leaked += Number((await q.query('select count(*)::int as n from audit_log')).rows[0].n);
      leaked += Number((await q.query('select count(*)::int as n from orgs')).rows[0].n);
      checks.push({ name: 'foreign_context_reads_nothing', ok: leaked === 0, detail: `${leaked} rows visible` });
    });

    // 2) the real organization sees its own rows
    await this.db.tx(ctx, async (q) => {
      const own = Number((await q.query('select count(*)::int as n from users')).rows[0].n);
      checks.push({ name: 'own_context_reads_own_rows', ok: own > 0, detail: `${own} users visible` });
      checks.push(...(await this.probes(q, ctx.orgId, foreign)));
    });
    return { ok: checks.every((c) => c.ok), checks, ranAt: new Date().toISOString() };
  }

  private async attempt(q: Q, sql: string, params: any[] = []): Promise<string | null> {
    await q.exec('savepoint probe');
    try {
      const r = await q.query(sql, params);
      await q.exec('rollback to savepoint probe');
      return `statement succeeded (${r.rowCount} rows)`;
    } catch (e: any) {
      await q.exec('rollback to savepoint probe');
      return null;
    }
  }

  private async probes(q: Q, own: string, foreign: string): Promise<IsolationCheck[]> {
    const out: IsolationCheck[] = [];
    const insertForeign = await this.attempt(
      q,
      `insert into tasks(org_id, title) values ($1, 'isolation probe')`,
      [foreign],
    );
    out.push({ name: 'cannot_write_rows_of_another_organization', ok: insertForeign === null, detail: insertForeign ?? 'rejected by row-level security' });

    const moveRow = await this.attempt(q, `update users set org_id = $1 where org_id = $2`, [foreign, own]);
    out.push({ name: 'cannot_move_rows_to_another_organization', ok: moveRow === null, detail: moveRow ?? 'rejected by row-level security' });

    const upd = await this.attempt(q, `update audit_log set action = 'tampered'`);
    out.push({ name: 'audit_log_cannot_be_updated', ok: upd === null, detail: upd ?? 'rejected' });
    const del = await this.attempt(q, `delete from audit_log`);
    out.push({ name: 'audit_log_cannot_be_deleted', ok: del === null, detail: del ?? 'rejected' });
    const trunc = await this.attempt(q, `truncate audit_log`);
    out.push({ name: 'audit_log_cannot_be_truncated', ok: trunc === null, detail: trunc ?? 'rejected' });
    return out;
  }
}
