import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ROLES } from '@atlas/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService } from '../auth/auth.service';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import { isUuid } from '../common/util';
import { DbService } from '../db/db.service';
import { badRequest, conflict, notFound } from '../errors';
import { BackupService } from '../security/backup.service';
import { CryptoService } from '../security/crypto.service';
import { IsolationService } from '../security/isolation.service';

@Controller('admin')
export class AdminController {
  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly auth: AuthService,
    private readonly backups: BackupService,
    private readonly isolation: IsolationService,
    private readonly crypto: CryptoService,
  ) {}

  // ----------------------------------------------------------------- users

  @RequirePermission('users.manage')
  @Get('users')
  users(@Auth() ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select id, username, name, role, status, mfa_enabled as "mfaEnabled", locked_until as "lockedUntil", failed_attempts as "failedAttempts", last_login_at as "lastLoginAt", locale,
                  (select count(*)::int from sessions s where s.user_id = users.id and s.revoked_at is null and s.expires_at > now() and not s.pending_mfa) as "activeSessions"
           from users order by name`,
        )
      ).rows.map((u) => ({ ...u, locked: !!u.lockedUntil && new Date(u.lockedUntil) > new Date() })),
    );
  }

  @RequirePermission('users.manage')
  @Patch('users/:id')
  async updateUser(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: { role?: string; status?: string }) {
    if (!isUuid(id)) throw notFound('user_not_found');
    if (body?.role !== undefined && !ROLES.includes(body.role as any)) throw badRequest('invalid_role');
    if (body?.status !== undefined && !['active', 'disabled'].includes(body.status)) throw badRequest('invalid_status');
    if (id === ctx.userId && (body?.role !== undefined || body?.status !== undefined)) throw conflict('cannot_change_own_account');
    return this.db.tx(ctx, async (q) => {
      const u = (await q.query('select * from users where id = $1 for update', [id])).rows[0];
      if (!u) throw notFound('user_not_found');
      const role = body.role ?? u.role;
      const status = body.status ?? u.status;
      await q.query('update users set role = $2, status = $3 where id = $1', [id, role, status]);
      if (status === 'disabled') await q.query('update sessions set revoked_at = now() where user_id = $1 and revoked_at is null', [id]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'user.updated', entityType: 'user', entityId: id, details: { role: [u.role, role], status: [u.status, status] } });
      return { ok: true };
    });
  }

  @RequirePermission('users.manage')
  @Post('users/:id/unlock')
  @HttpCode(200)
  async unlock(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    if (!isUuid(id)) throw notFound('user_not_found');
    return this.db.tx(ctx, async (q) => {
      const r = await q.query('update users set locked_until = null, failed_attempts = 0 where id = $1 returning id', [id]);
      if (!r.rows[0]) throw notFound('user_not_found');
      await this.audit.log(q, this.auth.actor(ctx), { action: 'user.unlocked', entityType: 'user', entityId: id });
      return { ok: true };
    });
  }

  @RequirePermission('users.manage')
  @Post('users/:id/reset-mfa')
  @HttpCode(200)
  async resetMfa(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    if (!isUuid(id)) throw notFound('user_not_found');
    await this.auth.adminResetMfa(ctx, id);
    return { ok: true };
  }

  @RequirePermission('users.manage')
  @Post('users/:id/revoke-sessions')
  @HttpCode(200)
  async revokeSessions(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    if (!isUuid(id)) throw notFound('user_not_found');
    return this.db.tx(ctx, async (q) => {
      const r = await q.query('update sessions set revoked_at = now() where user_id = $1 and revoked_at is null returning id', [id]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'user.sessions_revoked', entityType: 'user', entityId: id, details: { count: r.rows.length } });
      return { revoked: r.rows.length };
    });
  }

  // ----------------------------------------------------------------- audit

  @RequirePermission('audit.read')
  @Get('audit')
  auditList(
    @Auth() ctx: AuthCtx,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('actor') actor?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('result') result?: string,
    @Query('q') q?: string,
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ) {
    return this.audit.list(ctx.orgId, { from, to, actor, action, entityType, result, q, limit: Number(limit) || undefined, offset: Number(offset) || undefined });
  }

  @RequirePermission('audit.read')
  @Get('audit/actions')
  auditActions(@Auth() ctx: AuthCtx) {
    return this.audit.distinctActions(ctx.orgId);
  }

  @RequirePermission('audit.read')
  @Get('audit/verify')
  async auditVerify(@Auth() ctx: AuthCtx) {
    const r = await this.audit.verify(ctx.orgId);
    await this.audit.logStandalone(this.auth.actor(ctx), { action: 'audit.verified', entityType: 'audit_log', result: r.ok ? 'success' : 'failure', details: { entries: r.entries, ok: r.ok } });
    return r;
  }

  @RequirePermission('audit.read')
  @Post('audit/checkpoints')
  checkpoint(@Auth() ctx: AuthCtx) {
    return this.audit.createCheckpoint(this.auth.actor(ctx) as any);
  }

  @RequirePermission('audit.read')
  @Get('audit/checkpoints')
  async checkpoints(@Auth() ctx: AuthCtx) {
    return { publicKeyPem: this.crypto.publicKeyPem, keyId: this.crypto.keyId, checkpoints: await this.audit.listCheckpoints(ctx.orgId) };
  }

  @RequirePermission('audit.read')
  @Get('audit/export')
  async auditExport(
    @Auth() ctx: AuthCtx,
    @Res() res: Response,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('actor') actor?: string,
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('result') result?: string,
    @Query('q') q?: string,
  ) {
    const out = await this.audit.exportCsv(ctx.orgId, { from, to, actor, action, entityType, result, q });
    // every download is itself recorded in the log
    await this.audit.logStandalone(this.auth.actor(ctx), { action: 'audit.exported', entityType: 'audit_log', details: { entries: out.count, truncated: out.truncated } });
    res.setHeader('content-type', 'text/csv; charset=utf-8');
    res.setHeader('content-disposition', 'attachment; filename="atlas-audit-log.csv"');
    res.setHeader('x-atlas-truncated', String(out.truncated));
    res.send(out.csv);
  }

  // --------------------------------------------------------------- backups

  @RequirePermission('backups.manage')
  @Get('backups')
  backupList(@Auth() ctx: AuthCtx) {
    return this.backups.list(ctx);
  }

  @RequirePermission('backups.manage')
  @Post('backups')
  backupCreate(@Auth() ctx: AuthCtx) {
    return this.backups.create(ctx);
  }

  @RequirePermission('backups.manage')
  @Post('backups/:id/restore-test')
  @HttpCode(200)
  backupRestoreTest(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    return this.backups.restoreTest(ctx, id);
  }

  @RequirePermission('backups.manage')
  @Get('backups/:id/download')
  async backupDownload(@Auth() ctx: AuthCtx, @Param('id') id: string, @Res() res: Response) {
    const f = await this.backups.download(ctx, id);
    res.setHeader('content-type', 'application/octet-stream');
    res.setHeader('content-disposition', `attachment; filename="${f.filename}"`);
    res.send(f.data);
  }

  // ------------------------------------------------------------- isolation

  @RequirePermission('isolation.view')
  @Get('isolation')
  isolationStatus(@Auth() ctx: AuthCtx) {
    return this.isolation.status(ctx);
  }

  @RequirePermission('isolation.view')
  @Post('isolation/check')
  @HttpCode(200)
  async isolationCheck(@Auth() ctx: AuthCtx) {
    const r = await this.isolation.check(ctx);
    await this.audit.logStandalone(this.auth.actor(ctx), { action: 'isolation.checked', entityType: 'database', result: r.ok ? 'success' : 'failure' });
    return r;
  }
}
