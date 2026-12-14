import { Inject, Injectable } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx } from '../common/auth-context';
import { isUuid } from '../common/util';
import { AppConfig, CONFIG } from '../config';
import { DbService, Q, json } from '../db/db.service';
import { MIGRATIONS } from '../db/migrations';
import { notFound } from '../errors';
import { CryptoService } from './crypto.service';

/** Tables included in a backup, in dependency order (parents first). Sessions, API tokens and one-time states are not backed up. */
export const BACKUP_TABLES = [
  'orgs',
  'users',
  'sso_providers',
  'object_types',
  'relationship_types',
  'viewpoints',
  'definition_components',
  'applied_templates',
  'objects',
  'object_versions',
  'relationships',
  'diagrams',
  'diagram_versions',
  'governance_policy',
  'workflow_definitions',
  'change_sets',
  'change_set_items',
  'workflow_events',
  'notifications',
  'tasks',
  'questionnaires',
  'questionnaire_assignments',
  'departments',
  'project_requests',
  'request_events',
  'department_budgets',
  'request_allocations',
  'project_expenses',
  'licenses',
  'audit_log',
  'audit_checkpoints',
] as const;

interface Envelope {
  format: 'bunyan-backup-v1';
  alg: 'aes-256-gcm';
  keyId: string;
  orgId: string;
  createdAt: string;
  ciphertextSha256: string;
  signature: string;
  ciphertext: string;
}

export interface RestoreTestResult {
  ok: boolean;
  steps: { name: string; ok: boolean; detail?: string }[];
  restoredRows: number;
  durationMs: number;
}

@Injectable()
export class BackupService {
  constructor(
    private readonly db: DbService,
    private readonly crypto: CryptoService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  private dir(): string {
    const d = path.join(this.cfg.dataDir, 'backups');
    fs.mkdirSync(d, { recursive: true });
    return d;
  }

  private signedMessage(orgId: string, createdAt: string, sha: string): string {
    return `bunyan-backup|${orgId}|${createdAt}|${sha}`;
  }

  async list(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select b.id, b.filename, b.size_bytes::float8 as "sizeBytes", b.sha256, b.row_counts as "rowCounts", b.created_at as "createdAt", u.name as "createdByName",
                  b.restore_test as "restoreTest", b.restore_tested_at as "restoreTestedAt"
           from backups b left join users u on u.id = b.created_by order by b.created_at desc`,
        )
      ).rows,
    );
  }

  /** Create an AES-256-GCM encrypted, Ed25519-signed backup of this organization's data. */
  async create(ctx: AuthCtx) {
    const tables: Record<string, any[]> = {};
    const counts: Record<string, number> = {};
    await this.db.tx(ctx, async (q) => {
      for (const t of BACKUP_TABLES) {
        // the audit hash covers the timestamp with microseconds, which JavaScript dates would round to milliseconds
        const sql =
          t === 'audit_log'
            ? `select org_id, seq, id, to_char(ts at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') as ts, actor_id, actor_name, action, entity_type, entity_id, result, details, ip, prev_hash, hash from audit_log order by seq`
            : `select * from ${t}`;
        const rows = (await q.query(sql)).rows;
        tables[t] = rows;
        counts[t] = rows.length;
      }
    });
    const createdAt = new Date().toISOString();
    const checksums: Record<string, string> = {};
    for (const [t, rows] of Object.entries(tables)) checksums[t] = this.crypto.sha256(JSON.stringify(rows));
    const payload = Buffer.from(JSON.stringify({ version: 1, orgId: ctx.orgId, createdAt, counts, checksums, tables }));
    const ciphertext = this.crypto.encryptBytes(zlib.gzipSync(payload), this.crypto.backupKey());
    const sha = this.crypto.sha256(ciphertext);
    const env: Envelope = {
      format: 'bunyan-backup-v1',
      alg: 'aes-256-gcm',
      keyId: this.crypto.keyId,
      orgId: ctx.orgId,
      createdAt,
      ciphertextSha256: sha,
      signature: this.crypto.sign(this.signedMessage(ctx.orgId, createdAt, sha)),
      ciphertext: ciphertext.toString('base64'),
    };
    const file = Buffer.from(JSON.stringify(env));
    const filename = `bunyan-backup-${createdAt.replace(/[:.]/g, '-')}.bunyanbak`;
    fs.writeFileSync(path.join(this.dir(), filename), file);
    return this.db.tx(ctx, async (q) => {
      const r = await q.query(
        'insert into backups(org_id, filename, size_bytes, sha256, row_counts, created_by) values ($1,$2,$3,$4,$5::jsonb,$6) returning id',
        [ctx.orgId, filename, file.length, this.crypto.sha256(file), json(counts), ctx.userId],
      );
      await this.audit.log(q, this.auth.actor(ctx), { action: 'backup.created', entityType: 'backup', entityId: r.rows[0].id, details: { filename, bytes: file.length } });
      return { id: r.rows[0].id, filename, sizeBytes: file.length, rowCounts: counts };
    });
  }

  private async fileFor(ctx: AuthCtx, id: string) {
    if (!isUuid(id)) throw notFound('backup_not_found');
    const row = await this.db.tx(ctx, async (q) => (await q.query('select * from backups where id = $1', [id])).rows[0]);
    if (!row) throw notFound('backup_not_found');
    const file = path.join(this.dir(), path.basename(row.filename));
    if (!fs.existsSync(file)) throw notFound('backup_file_missing');
    return { row, file };
  }

  async download(ctx: AuthCtx, id: string) {
    const { row, file } = await this.fileFor(ctx, id);
    await this.db.tx(ctx, (q) => this.audit.log(q, this.auth.actor(ctx), { action: 'backup.downloaded', entityType: 'backup', entityId: id }));
    return { filename: row.filename as string, data: fs.readFileSync(file) };
  }

  /**
   * Documented restore test: verify the signature and checksums, decrypt, load the data into a scratch
   * database built from the same migrations, and compare row counts and the audit hash chain.
   */
  async restoreTest(ctx: AuthCtx, id: string): Promise<RestoreTestResult> {
    const started = Date.now();
    const steps: RestoreTestResult['steps'] = [];
    let restored = 0;
    const step = (name: string, ok: boolean, detail?: string) => {
      steps.push({ name, ok, detail });
      return ok;
    };
    const { row, file } = await this.fileFor(ctx, id);
    run: {
      const raw = fs.readFileSync(file);
      if (!step('file_checksum', this.crypto.sha256(raw) === row.sha256, 'sha256 of the stored file')) break run;
      let env: Envelope;
      try {
        env = JSON.parse(raw.toString('utf8'));
      } catch {
        step('parse_envelope', false);
        break run;
      }
      const cipher = Buffer.from(env.ciphertext, 'base64');
      if (!step('ciphertext_checksum', this.crypto.sha256(cipher) === env.ciphertextSha256)) break run;
      if (!step('signature', this.crypto.verify(this.signedMessage(env.orgId, env.createdAt, env.ciphertextSha256), env.signature), `Ed25519 key ${env.keyId}`)) break run;
      let data: any;
      try {
        data = JSON.parse(zlib.gunzipSync(this.crypto.decryptBytes(cipher, this.crypto.backupKey())).toString('utf8'));
        step('decrypt', true, 'AES-256-GCM authentication tag verified');
      } catch {
        step('decrypt', false, 'wrong key or modified file');
        break run;
      }
      if (!step('organization_matches', data.orgId === ctx.orgId)) break run;
      const sums = Object.entries<any[]>(data.tables).every(([t, rows]) => this.crypto.sha256(JSON.stringify(rows)) === data.checksums[t]);
      if (!step('table_checksums', sums)) break run;

      const { PGlite } = await import('@electric-sql/pglite');
      const scratch = new PGlite();
      try {
        await scratch.waitReady;
        await scratch.exec('begin');
        for (const m of MIGRATIONS) await scratch.exec(m.sql);
        await scratch.exec('alter table audit_log disable trigger audit_log_chain'); // keep the original hashes
        for (const t of BACKUP_TABLES) {
          const rows = data.tables[t] ?? [];
          if (rows.length) await scratch.query(`insert into ${t} select * from jsonb_populate_recordset(null::${t}, $1::jsonb)`, [JSON.stringify(rows)]);
          restored += rows.length;
        }
        await scratch.exec('commit');
        let countsOk = true;
        for (const t of BACKUP_TABLES) {
          const n = Number((await scratch.query<any>(`select count(*)::int as n from ${t}`)).rows[0].n);
          if (n !== (data.counts[t] ?? 0)) countsOk = false;
        }
        step('row_counts', countsOk, `${restored} rows restored into a scratch database`);
        const chain = await scratch.query<any>(
          `with ordered as (select *, lag(hash) over (order by seq) as prior_hash from audit_log)
           select count(*)::int as bad from ordered
           where hash <> audit_row_hash(org_id, seq, ts, actor_id, actor_name, action, entity_type, entity_id, result, details, prev_hash)
              or prev_hash <> coalesce(prior_hash, repeat('0', 64))`,
        );
        step('audit_chain', Number(chain.rows[0].bad) === 0, 'hash chain re-verified after restore');
      } catch (e: any) {
        step('load_into_scratch_database', false, String(e?.message ?? e).slice(0, 200));
      } finally {
        await scratch.close();
      }
    }
    const result: RestoreTestResult = { ok: steps.length > 0 && steps.every((s) => s.ok), steps, restoredRows: restored, durationMs: Date.now() - started };
    await this.db.tx(ctx, async (q: Q) => {
      await q.query('update backups set restore_test = $2::jsonb, restore_tested_at = now() where id = $1', [id, json(result)]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'backup.restore_tested', entityType: 'backup', entityId: id, result: result.ok ? 'success' : 'failure' });
    });
    return result;
  }
}
