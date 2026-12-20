import { Inject, Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { CONFIG, AppConfig } from '../config';
import { LEGACY_ROLE_RENAME_SQL, MIGRATIONS, ROLE_ACCESS_SQL } from './migrations';

export interface QueryResult<T = any> {
  rows: T[];
  rowCount: number;
}

export interface Q {
  query<T = any>(sql: string, params?: any[]): Promise<QueryResult<T>>;
  exec(sql: string): Promise<void>;
}

export interface OrgCtx {
  orgId: string;
  userId?: string;
}

/** JSON helper: always send JSON as text and cast with ::jsonb so both drivers behave the same. */
export const json = (v: unknown): string => JSON.stringify(v ?? null);

const SLOW_TX_MS = Number(process.env.BUNYAN_SLOW_TX_MS) || 700;

type PgliteDb = import('@electric-sql/pglite').PGlite;

/**
 * Database access. Two engines share one SQL dialect:
 *  - embedded PGlite (real PostgreSQL compiled to WebAssembly) for local runs, and
 *  - a PostgreSQL server when DATABASE_URL is set (hosting).
 * Application queries always run as the non-privileged role `bunyan_app`, so the
 * row-level security policies apply to every statement. The privileged `owner()`
 * connection is used only for migrations, seeding, backups tests and maintenance.
 */
@Injectable()
export class DbService implements OnModuleDestroy {
  private readonly log = new Logger('Db');
  private lite?: PgliteDb;
  private pool?: import('pg').Pool;
  engine: 'pglite' | 'postgres' = 'pglite';

  constructor(@Inject(CONFIG) private readonly cfg: AppConfig) {}

  /** Open the database and apply pending migrations. `memory` is used by tests. */
  async init(opts: { memory?: boolean } = {}): Promise<void> {
    if (this.cfg.databaseUrl && !opts.memory) {
      const { Pool } = await import('pg');
      this.pool = new Pool({ connectionString: this.cfg.databaseUrl, max: 10 });
      this.engine = 'postgres';
    } else {
      const { PGlite } = await import('@electric-sql/pglite');
      if (opts.memory) {
        this.lite = new PGlite();
      } else {
        const dir = path.join(this.cfg.dataDir, 'pgdata');
        fs.mkdirSync(dir, { recursive: true });
        this.lite = new PGlite(dir);
      }
      await this.lite.waitReady;
      this.engine = 'pglite';
    }
    await this.migrate();
  }

  async onModuleDestroy(): Promise<void> {
    await this.close();
  }

  async close(): Promise<void> {
    if (this.lite) await this.lite.close();
    if (this.pool) await this.pool.end();
    this.lite = undefined;
    this.pool = undefined;
  }

  async migrate(): Promise<number[]> {
    const applied: number[] = [];
    await this.owner(async (q) => {
      await q.exec(LEGACY_ROLE_RENAME_SQL);
      await q.exec('create table if not exists schema_migrations (version int primary key, name text not null, applied_at timestamptz not null default now())');
      const done = new Set((await q.query<{ version: number }>('select version from schema_migrations')).rows.map((r) => Number(r.version)));
      for (const m of MIGRATIONS) {
        if (done.has(m.version)) continue;
        this.log.log(`applying migration ${m.version} ${m.name}`);
        await q.exec(m.sql);
        await q.query('insert into schema_migrations(version, name) values ($1, $2)', [m.version, m.name]);
        applied.push(m.version);
      }
      await q.exec(ROLE_ACCESS_SQL);
    });
    return applied;
  }

  /** Run `fn` in a transaction as the application role, scoped to one organization (RLS applies). */
  tx<T>(ctx: OrgCtx | null, fn: (q: Q) => Promise<T>): Promise<T> {
    return this.run(async (q) => {
      await q.exec('set local role bunyan_app');
      await q.query("select set_config('app.org_id', $1, true)", [ctx?.orgId ?? '']);
      return fn(q);
    });
  }

  /** Privileged transaction (table owner). Never used to serve requests for end users. */
  owner<T>(fn: (q: Q) => Promise<T>): Promise<T> {
    return this.run(fn);
  }

  /**
   * Every transaction is timed. One that takes longer than the limit is written to the log with its slowest query, so that a slow
   * page can be traced to the query behind it (the embedded database runs one transaction at a time, so one slow query delays every request).
   */
  private async run<T>(fn: (q: Q) => Promise<T>): Promise<T> {
    const t0 = Date.now();
    let slowest = 0;
    let slowSql = '';
    const timed = (q: Q): Q => ({
      query: async (sql, params) => {
        const t = Date.now();
        try {
          return await q.query(sql, params);
        } finally {
          const ms = Date.now() - t;
          if (ms > slowest) {
            slowest = ms;
            slowSql = sql;
          }
        }
      },
      exec: q.exec,
    });
    try {
      return await this.runRaw((q) => fn(timed(q)));
    } finally {
      const total = Date.now() - t0;
      if (total > SLOW_TX_MS) this.log.warn(`slow transaction: ${total} ms (slowest query ${slowest} ms) ${slowSql.replace(/\s+/g, ' ').slice(0, 200)}`);
    }
  }

  private async runRaw<T>(fn: (q: Q) => Promise<T>): Promise<T> {
    if (this.lite) {
      return this.lite.transaction(async (tx) =>
        fn({
          query: async (sql, params) => {
            const r = await tx.query<any>(sql, params);
            return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length };
          },
          exec: async (sql) => {
            await tx.exec(sql);
          },
        }),
      );
    }
    if (!this.pool) throw new Error('Database is not initialised');
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const result = await fn({
        query: async (sql, params) => {
          const r = await client.query(sql, params);
          return { rows: r.rows, rowCount: r.rowCount ?? r.rows.length };
        },
        exec: async (sql) => {
          await client.query(sql);
        },
      });
      await client.query('commit');
      return result;
    } catch (e) {
      try {
        await client.query('rollback');
      } catch {
        /* ignore */
      }
      throw e;
    } finally {
      client.release();
    }
  }
}
