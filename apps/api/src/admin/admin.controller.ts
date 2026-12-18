import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ROLES } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { AuthService, BCRYPT_COST } from '../auth/auth.service';
import { AuthCtx, RequirePermission } from '../common/auth-context';
import { Auth } from '../common/decorators';
import * as bcrypt from 'bcryptjs';
import { isUuid, str } from '../common/util';
import { compareNames, normName } from '../common/names';
import { DbService } from '../db/db.service';
import { badRequest, conflict, notFound } from '../errors';
import { BackupService } from '../security/backup.service';
import { CryptoService } from '../security/crypto.service';
import { IsolationService } from '../security/isolation.service';

/** Same rule as a password change. */
const MIN_NEW_PASSWORD = 12;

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
          `select id, username, name, role, status, mfa_enabled as "mfaEnabled", locked_until as "lockedUntil", failed_attempts as "failedAttempts", last_login_at as "lastLoginAt", locale, username like '%.retired.%' as retired,
                  (select count(*)::int from sessions s where s.user_id = users.id and s.revoked_at is null and s.expires_at > now() and not s.pending_mfa) as "activeSessions"
           from users order by name`,
        )
      ).rows.map((u) => ({ ...u, locked: !!u.lockedUntil && new Date(u.lockedUntil) > new Date() })),
    );
  }

  /** Is this user name free? Asked while the name is typed in the new-user form. Users with the same full name are listed too. */
  @RequirePermission('users.manage')
  @Get('users/check-username')
  async checkUsername(@Auth() ctx: AuthCtx, @Query('username') usernameValue?: string, @Query('name') nameValue?: string) {
    const username = str(usernameValue, 60).toLowerCase();
    const valid = /^[a-z0-9][a-z0-9._-]{2,59}$/.test(username);
    const name = normName(str(nameValue, 120));
    return this.db.tx(ctx, async (q) => {
      const taken = username ? (await q.query('select 1 from users where lower(username) = $1', [username])).rows.length > 0 : false;
      const sameName = name ? (await q.query('select username, name from users')).rows.filter((u: any) => compareNames(name, u.name) === 'exact').slice(0, 5) : [];
      return { username, valid, available: valid && !taken, taken, sameName };
    });
  }

  /** Create an account. The administrator gives the user name and the first password to the person, who can change it. */
  @RequirePermission('users.manage')
  @Post('users')
  async createUser(@Auth() ctx: AuthCtx, @Body() body: { username?: string; name?: string; role?: string; password?: string }) {
    const username = str(body?.username, 60).toLowerCase();
    const name = str(body?.name, 120);
    const password = typeof body?.password === 'string' ? body.password : '';
    if (!/^[a-z0-9][a-z0-9._-]{2,59}$/.test(username)) throw badRequest('invalid_username');
    if (!name) throw badRequest('name_required');
    if (!ROLES.includes(body?.role as any)) throw badRequest('invalid_role');
    if (password.length < MIN_NEW_PASSWORD || password.length > 200) throw badRequest('password_too_short', { min: MIN_NEW_PASSWORD });
    const hash = await bcrypt.hash(password, BCRYPT_COST);
    return this.db.tx(ctx, async (q) => {
      if ((await q.query('select 1 from users where lower(username) = $1', [username])).rows.length) throw conflict('username_taken');
      const r = await q.query('insert into users(org_id, username, name, role, password_hash) values ($1,$2,$3,$4,$5) returning id', [ctx.orgId, username, name, body.role, hash]);
      await this.audit.log(q, this.auth.actor(ctx), { action: 'user.created', entityType: 'user', entityId: r.rows[0].id, details: { username, role: body.role } });
      return { id: r.rows[0].id };
    });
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
  @Post('audit/checkpoints/:id/retire')
  @HttpCode(200)
  retireCheckpoint(@Auth() ctx: AuthCtx, @Param('id') id: string, @Body() body: { reason?: string }) {
    return this.audit.retireCheckpoint(this.auth.actor(ctx) as any, id, body?.reason ?? '');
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
    res.setHeader('content-disposition', 'attachment; filename="bunyan-audit-log.csv"');
    res.setHeader('x-bunyan-truncated', String(out.truncated));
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
