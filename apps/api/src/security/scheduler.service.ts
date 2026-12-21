import { Inject, Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { AuditService } from '../audit/audit.service';
import { AuthCtx } from '../common/auth-context';
import { AppConfig, CONFIG } from '../config';
import { DbService } from '../db/db.service';
import { DecisionsService } from '../decisions/decisions.service';
import { GovernanceService } from '../governance/governance.service';
import { LicensesService } from '../licenses/licenses.service';
import { BackupService } from './backup.service';

export interface SchedulerReport {
  orgs: number;
  checkpoints: number;
  backups: number;
  restoreTestsPassed: number;
  removedBackups: number;
  expiredRows: number;
}

/**
 * Scheduled maintenance, running inside the API process:
 *  - signs an audit checkpoint when the chain has grown since the last one,
 *  - creates an encrypted backup and runs its restore test every `backupHours` (12 hours: twice a day, independent of backups made by hand),
 *  - removes expired sessions, finished retry keys and old single sign-on states.
 * Every action is recorded in the audit log as the "system" actor.
 */
@Injectable()
export class SchedulerService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger('Scheduler');
  private timer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly backups: BackupService,
    private readonly licenses: LicensesService,
    private readonly decisions: DecisionsService,
    private readonly governance: GovernanceService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  onModuleInit(): void {
    if (!this.cfg.schedulerEnabled) return;
    this.timer = setInterval(() => void this.runOnce().catch((e) => this.log.error(`run failed: ${e?.message ?? e}`)), this.cfg.schedulerMinutes * 60_000);
    this.timer.unref();
    // first run shortly after start, once the database is ready
    setTimeout(() => void this.runOnce().catch((e) => this.log.error(`run failed: ${e?.message ?? e}`)), 15_000).unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private systemCtx(orgId: string): AuthCtx {
    return { orgId, userId: null as unknown as string, username: 'system', name: 'System', role: 'administrator', scope: 'write' };
  }

  async runOnce(): Promise<SchedulerReport> {
    const report: SchedulerReport = { orgs: 0, checkpoints: 0, backups: 0, restoreTestsPassed: 0, removedBackups: 0, expiredRows: 0 };
    if (this.running) return report;
    this.running = true;
    try {
      const orgs = await this.db.owner(async (q) => (await q.query<{ id: string }>('select id from orgs')).rows);
      for (const { id: orgId } of orgs) {
        report.orgs++;
        const ctx = this.systemCtx(orgId);
        const actor = { orgId, userId: null, name: 'system' };

        // housekeeping
        report.expiredRows += await this.db.tx({ orgId }, async (q) => {
          const a = await q.query("delete from sessions where expires_at < now() - interval '7 days' or revoked_at < now() - interval '7 days' returning id");
          const b = await q.query("delete from idempotency_keys where created_at < now() - interval '2 days' returning key");
          const c = await q.query("delete from sso_states where created_at < now() - interval '1 hour' returning id");
          return a.rows.length + b.rows.length + c.rows.length;
        });

        // licences that expire soon and payments that are due
        await this.licenses.runAlerts(orgId).catch((e) => this.log.error(`licence alerts failed: ${e?.message ?? e}`));

        // decisions whose review date has passed
        await this.decisions.runAlerts(orgId).catch((e) => this.log.error(`decision alerts failed: ${e?.message ?? e}`));

        // change sets that wait for review too long
        await this.governance.runEscalation(orgId).catch((e) => this.log.error(`change set reminders failed: ${e?.message ?? e}`));

        // audit checkpoint
        const needCheckpoint = await this.db.tx({ orgId }, async (q) => {
          const head = (await q.query('select coalesce(max(seq), 0)::int as s from audit_log')).rows[0].s;
          const last = (await q.query("select seq::int as seq, extract(epoch from now() - signed_at) as age from audit_checkpoints order by seq desc limit 1")).rows[0];
          return head > 0 && (!last || (head > last.seq && Number(last.age) >= this.cfg.checkpointHours * 3600));
        });
        if (needCheckpoint) {
          await this.audit.createCheckpoint(actor as any);
          report.checkpoints++;
        }

        // backup with restore test, then retention
        if (this.cfg.backupHours > 0) {
          const due = await this.db.tx({ orgId }, async (q) => {
            const last = (await q.query('select extract(epoch from now() - created_at) as age from backups where created_by is null order by created_at desc limit 1')).rows[0];
            return !last || Number(last.age) >= this.cfg.backupHours * 3600;
          });
          if (due) {
            const b = await this.backups.create(ctx);
            report.backups++;
            const t = await this.backups.restoreTest(ctx, b.id);
            if (t.ok) report.restoreTestsPassed++;
            report.removedBackups += await this.prune(ctx);
          }
        }
      }
    } finally {
      this.running = false;
    }
    return report;
  }

  /** Keep the newest `backupKeep` automatic backups and delete the older ones; a backup made by hand is never removed by the schedule. */
  private async prune(ctx: AuthCtx): Promise<number> {
    const old = await this.db.tx({ orgId: ctx.orgId }, async (q) => (await q.query('select id, filename from backups where created_by is null order by created_at desc offset $1', [this.cfg.backupKeep])).rows);
    for (const b of old) {
      try {
        fs.rmSync(path.join(this.cfg.dataDir, 'backups', path.basename(b.filename)), { force: true });
      } catch {
        /* file already gone */
      }
      await this.db.tx({ orgId: ctx.orgId }, async (q) => {
        await q.query('delete from backups where id = $1', [b.id]);
        await this.audit.log(q, { orgId: ctx.orgId, userId: null, name: 'system' }, { action: 'backup.pruned', entityType: 'backup', entityId: b.id });
      });
    }
    return old.length;
  }
}
