import { Inject, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import * as crypto from 'node:crypto';
import { Permission, ROLE_PERMISSIONS, Role } from '@bunyan/metamodel';
import { AuditService } from '../audit/audit.service';
import { Actor, AuthCtx } from '../common/auth-context';
import { AppConfig, CONFIG } from '../config';
import { DbService, Q } from '../db/db.service';
import { AppError, badRequest, forbidden, notFound, unauthorized } from '../errors';
import { CryptoService } from '../security/crypto.service';
import { generateTotpSecret, otpauthUri, verifyTotp } from '../security/totp';

export const BCRYPT_COST = Number(process.env.BUNYAN_BCRYPT_COST ?? 12);
const MIN_PASSWORD_LENGTH = 12;
const PENDING_MFA_MINUTES = 5;

export interface ClientInfo {
  ip?: string;
  userAgent?: string;
}

export interface UserView {
  id: string;
  username: string;
  name: string;
  role: Role;
  mfaEnabled: boolean;
  /** Whether two-factor sign-in is available in this installation (BUNYAN_MFA=on). */
  mfaFeature: boolean;
  locale: string;
  orgId: string;
  permissions: string[];
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class AuthService {
  /** Hash compared when the username is unknown, so response time does not reveal valid usernames. */
  private readonly dummyHash = bcrypt.hashSync('bunyan-dummy-password', BCRYPT_COST);

  constructor(
    private readonly db: DbService,
    private readonly audit: AuditService,
    private readonly crypto: CryptoService,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  /**
   * What a person may do: the role decides. Everyone in the enterprise architecture office (administrators and architects) can
   * write to the repository; only the named editors, when a list is set, also manage departments, and the other roles
   * keep repository writing only when named.
   */
  permissionsOf(role: Role, username: string): Permission[] {
    const base = ROLE_PERMISSIONS[role] ?? [];
    const editors = this.cfg.structureEditors;
    if (!editors) return base;
    const office = role === 'administrator' || role === 'architect';
    if (!editors.includes(String(username).toLowerCase())) {
      return base.filter((p) => p !== 'dept.manage' && (p !== 'repo.write' || office));
    }
    return office ? [...new Set([...base, 'repo.write', 'dept.manage'] as Permission[])] : base;
  }

  allows(role: Role, username: string, permission: Permission): boolean {
    return this.permissionsOf(role, username).includes(permission);
  }

  toView(u: any): UserView {
    return {
      id: u.id,
      username: u.username,
      name: u.name,
      role: u.role,
      mfaEnabled: !!u.mfa_enabled,
      mfaFeature: this.cfg.mfaEnabled,
      locale: u.locale,
      orgId: u.org_id,
      permissions: this.permissionsOf(u.role as Role, u.username),
    };
  }

  // ---------------------------------------------------------------- login

  async login(username: string, password: string, client: ClientInfo) {
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password || username.length > 200 || password.length > 500) {
      throw badRequest('invalid_credentials_format');
    }
    const name = username.trim().toLowerCase();
    const orgId = await this.db.tx(null, async (q) => (await q.query<{ o: string | null }>('select sys_user_org($1) as o', [name])).rows[0].o);

    if (!orgId) {
      await bcrypt.compare(password, this.dummyHash);
      throw unauthorized('invalid_credentials');
    }

    type Outcome =
      | { kind: 'ok'; token: string; expiresAt: Date; user: any; mfaRequired: boolean }
      | { kind: 'fail'; error: AppError };

    const outcome: Outcome = await this.db.tx({ orgId }, async (q): Promise<Outcome> => {
      const res = await q.query('select * from users where lower(username) = $1', [name]);
      const user = res.rows[0];
      const actor: Actor = { orgId, userId: user?.id, name: user?.username ?? name, ip: client.ip };
      if (!user) return { kind: 'fail', error: unauthorized('invalid_credentials') };

      if (user.status !== 'active') {
        await this.audit.log(q, actor, { action: 'auth.login', entityType: 'user', entityId: user.id, result: 'denied', details: { reason: 'disabled' } });
        return { kind: 'fail', error: forbidden('account_disabled') };
      }
      if (user.locked_until && new Date(user.locked_until) > new Date()) {
        await this.audit.log(q, actor, { action: 'auth.login', entityType: 'user', entityId: user.id, result: 'denied', details: { reason: 'locked' } });
        return { kind: 'fail', error: new AppError(423, 'account_locked', { until: new Date(user.locked_until).toISOString() }) };
      }
      const ok = await bcrypt.compare(password, user.password_hash);
      if (!ok) {
        const attempts = Number(user.failed_attempts) + 1;
        const lock = attempts >= this.cfg.lockoutThreshold;
        await q.query(
          'update users set failed_attempts = $2, locked_until = $3 where id = $1',
          [user.id, lock ? 0 : attempts, lock ? new Date(Date.now() + this.cfg.lockoutMinutes * 60_000) : null],
        );
        await this.audit.log(q, actor, { action: 'auth.login', entityType: 'user', entityId: user.id, result: 'failure', details: { attempts } });
        if (lock) {
          await this.audit.log(q, actor, { action: 'auth.lockout', entityType: 'user', entityId: user.id, result: 'denied', details: { minutes: this.cfg.lockoutMinutes } });
        }
        return { kind: 'fail', error: unauthorized('invalid_credentials') };
      }

      await q.query('update users set failed_attempts = 0, locked_until = null, last_login_at = now() where id = $1', [user.id]);
      // with two-factor switched off (the default), an account that enrolled earlier signs in with its password only
      const mfaRequired = this.cfg.mfaEnabled && !!user.mfa_enabled;
      const s = await this.createSession(q, user, { ...client, kind: 'password', pendingMfa: mfaRequired });
      await this.audit.log(q, actor, {
        action: mfaRequired ? 'auth.login_password_ok' : 'auth.login',
        entityType: 'user',
        entityId: user.id,
        details: { mfa: mfaRequired },
      });
      return { kind: 'ok', token: s.token, expiresAt: s.expiresAt, user, mfaRequired };
    });

    if (outcome.kind === 'fail') throw outcome.error;
    return {
      token: outcome.token,
      expiresAt: outcome.expiresAt.toISOString(),
      mfaRequired: outcome.mfaRequired,
      user: this.toView(outcome.user),
    };
  }

  /** Create a session row and return the opaque bearer token (only its hash is stored). */
  async createSession(
    q: Q,
    user: { id: string; org_id: string },
    opts: ClientInfo & { kind: string; pendingMfa?: boolean },
  ): Promise<{ token: string; id: string; expiresAt: Date }> {
    const secret = this.crypto.randomToken(32);
    const ttlMs = opts.pendingMfa ? PENDING_MFA_MINUTES * 60_000 : this.cfg.sessionHours * 3_600_000;
    const expiresAt = new Date(Date.now() + ttlMs);
    const res = await q.query<{ id: string }>(
      `insert into sessions(org_id, user_id, secret_hash, kind, pending_mfa, expires_at, ip, user_agent)
       values ($1,$2,$3,$4,$5,$6,$7,$8) returning id`,
      [user.org_id, user.id, this.crypto.sha256(secret), opts.kind, !!opts.pendingMfa, expiresAt, opts.ip ?? null, (opts.userAgent ?? '').slice(0, 300)],
    );
    return { id: res.rows[0].id, token: `atl_s.${user.org_id}.${res.rows[0].id}.${secret}`, expiresAt };
  }

  // ------------------------------------------------------- token resolution

  /** Resolve a bearer token (session or API token) to the caller. Returns null when it is not valid. */
  async resolve(bearer: string, client: ClientInfo): Promise<(AuthCtx & { pendingMfa: boolean }) | null> {
    const parts = bearer.split('.');
    if (parts.length !== 4) return null;
    const [prefix, orgId, id, secret] = parts;
    if ((prefix !== 'atl_s' && prefix !== 'atl_t') || !UUID_RE.test(orgId) || !UUID_RE.test(id) || !secret) return null;
    const hash = this.crypto.sha256(secret);

    return this.db.tx({ orgId }, async (q) => {
      if (prefix === 'atl_s') {
        const r = await q.query(
          `select s.*, u.username, u.name, u.role, u.status, u.org_id as u_org from sessions s join users u on u.id = s.user_id where s.id = $1`,
          [id],
        );
        const s = r.rows[0];
        if (!s || s.revoked_at || new Date(s.expires_at) < new Date() || s.status !== 'active') return null;
        if (!this.crypto.safeEqual(s.secret_hash, hash)) return null;
        if (Date.now() - new Date(s.last_seen_at).getTime() > 60_000) {
          await q.query('update sessions set last_seen_at = now() where id = $1', [id]);
        }
        return {
          orgId,
          userId: s.user_id,
          username: s.username,
          name: s.name,
          role: s.role,
          sessionId: id,
          scope: 'write' as const,
          ip: client.ip,
          userAgent: client.userAgent,
          pendingMfa: !!s.pending_mfa,
        };
      }
      const r = await q.query(
        `select t.*, u.username, u.name, u.role, u.status from api_tokens t join users u on u.id = t.user_id where t.id = $1`,
        [id],
      );
      const t = r.rows[0];
      if (!t || t.revoked_at || (t.expires_at && new Date(t.expires_at) < new Date()) || t.status !== 'active') return null;
      if (!this.crypto.safeEqual(t.secret_hash, hash)) return null;
      if (!t.last_used_at || Date.now() - new Date(t.last_used_at).getTime() > 60_000) {
        await q.query('update api_tokens set last_used_at = now() where id = $1', [id]);
      }
      return {
        orgId,
        userId: t.user_id,
        username: t.username,
        name: t.name,
        role: t.role,
        tokenId: id,
        scope: t.scope,
        ip: client.ip,
        userAgent: client.userAgent,
        pendingMfa: false,
      };
    });
  }

  // ------------------------------------------------------------- account

  async me(ctx: AuthCtx): Promise<UserView> {
    return this.db.tx(ctx, async (q) => {
      const r = await q.query('select * from users where id = $1', [ctx.userId]);
      if (!r.rows[0]) throw notFound('user_not_found');
      return this.toView(r.rows[0]);
    });
  }

  async setLocale(ctx: AuthCtx, locale: string): Promise<void> {
    if (locale !== 'ar' && locale !== 'en') throw badRequest('invalid_locale');
    await this.db.tx(ctx, (q) => q.query('update users set locale = $2 where id = $1', [ctx.userId, locale]));
  }

  async logout(ctx: AuthCtx): Promise<void> {
    await this.db.tx(ctx, async (q) => {
      if (ctx.sessionId) await q.query('update sessions set revoked_at = now() where id = $1', [ctx.sessionId]);
      await this.audit.log(q, this.actor(ctx), { action: 'auth.logout', entityType: 'user', entityId: ctx.userId });
    });
  }

  actor(ctx: AuthCtx): Actor {
    return { orgId: ctx.orgId, userId: ctx.userId, name: ctx.username, ip: ctx.ip };
  }

  async changePassword(ctx: AuthCtx, current: string, next: string): Promise<void> {
    if (typeof next !== 'string' || next.length < MIN_PASSWORD_LENGTH || next.length > 200) throw badRequest('password_too_short', { min: MIN_PASSWORD_LENGTH });
    await this.db.tx(ctx, async (q) => {
      const u = (await q.query('select * from users where id = $1', [ctx.userId])).rows[0];
      if (!(await bcrypt.compare(String(current ?? ''), u.password_hash))) {
        await this.audit.log(q, this.actor(ctx), { action: 'user.password_change', entityType: 'user', entityId: u.id, result: 'failure' });
        throw forbidden('wrong_password');
      }
      await q.query('update users set password_hash = $2 where id = $1', [u.id, await bcrypt.hash(next, BCRYPT_COST)]);
      // sign out every other session after a password change
      await q.query('update sessions set revoked_at = now() where user_id = $1 and id <> $2 and revoked_at is null', [u.id, ctx.sessionId ?? null]);
      await this.audit.log(q, this.actor(ctx), { action: 'user.password_change', entityType: 'user', entityId: u.id });
    });
  }

  // ------------------------------------------------------------------ MFA

  async mfaSetup(ctx: AuthCtx) {
    if (!this.cfg.mfaEnabled) throw forbidden('mfa_disabled');
    return this.db.tx(ctx, async (q) => {
      const u = (await q.query('select * from users where id = $1', [ctx.userId])).rows[0];
      if (u.mfa_enabled) throw badRequest('mfa_already_enabled');
      const secret = generateTotpSecret();
      await q.query('update users set mfa_pending_secret = $2 where id = $1', [u.id, this.crypto.encryptSecret(secret)]);
      return { secret, otpauthUri: otpauthUri(u.username, secret, 'Bunyan') };
    });
  }

  async mfaEnable(ctx: AuthCtx, code: string) {
    if (!this.cfg.mfaEnabled) throw forbidden('mfa_disabled');
    return this.db.tx(ctx, async (q) => {
      const u = (await q.query('select * from users where id = $1', [ctx.userId])).rows[0];
      if (!u.mfa_pending_secret) throw badRequest('mfa_setup_required');
      const secret = this.crypto.decryptSecret(u.mfa_pending_secret);
      if (!verifyTotp(secret, code)) throw badRequest('invalid_mfa_code');
      const codes = Array.from({ length: 8 }, () => crypto.randomBytes(5).toString('hex'));
      await q.query(
        'update users set mfa_enabled = true, mfa_secret = $2, mfa_pending_secret = null, mfa_recovery = $3::jsonb where id = $1',
        [u.id, u.mfa_pending_secret, JSON.stringify(codes.map((c) => this.crypto.sha256(c)))],
      );
      await this.audit.log(q, this.actor(ctx), { action: 'auth.mfa_enabled', entityType: 'user', entityId: u.id });
      return { recoveryCodes: codes };
    });
  }

  async mfaDisable(ctx: AuthCtx, password: string, code: string): Promise<void> {
    await this.db.tx(ctx, async (q) => {
      const u = (await q.query('select * from users where id = $1', [ctx.userId])).rows[0];
      if (!u.mfa_enabled) throw badRequest('mfa_not_enabled');
      if (!(await bcrypt.compare(String(password ?? ''), u.password_hash))) throw forbidden('wrong_password');
      if (!verifyTotp(this.crypto.decryptSecret(u.mfa_secret), code)) throw badRequest('invalid_mfa_code');
      await q.query('update users set mfa_enabled = false, mfa_secret = null, mfa_recovery = $2::jsonb where id = $1', [u.id, '[]']);
      await this.audit.log(q, this.actor(ctx), { action: 'auth.mfa_disabled', entityType: 'user', entityId: u.id });
    });
  }

  /** Second step of sign-in: upgrades a pending session after a valid TOTP or recovery code. */
  async mfaVerify(ctx: AuthCtx, code: string, client: ClientInfo) {
    const failed = await this.db.tx(ctx, async (q) => {
      const u = (await q.query('select * from users where id = $1', [ctx.userId])).rows[0];
      let ok = false;
      let usedRecovery = false;
      const normalized = String(code ?? '').trim().toLowerCase();
      if (/^\d{3}\s?\d{3}$/.test(normalized)) {
        ok = verifyTotp(this.crypto.decryptSecret(u.mfa_secret), normalized);
      } else if (/^[0-9a-f]{10}$/.test(normalized)) {
        const hashes: string[] = u.mfa_recovery ?? [];
        const h = this.crypto.sha256(normalized);
        if (hashes.includes(h)) {
          ok = true;
          usedRecovery = true;
          await q.query('update users set mfa_recovery = $2::jsonb where id = $1', [u.id, JSON.stringify(hashes.filter((x) => x !== h))]);
        }
      }
      if (!ok) {
        const attempts = Number(u.failed_attempts) + 1;
        const lock = attempts >= this.cfg.lockoutThreshold;
        await q.query('update users set failed_attempts = $2, locked_until = $3 where id = $1', [
          u.id,
          lock ? 0 : attempts,
          lock ? new Date(Date.now() + this.cfg.lockoutMinutes * 60_000) : null,
        ]);
        if (lock && ctx.sessionId) await q.query('update sessions set revoked_at = now() where id = $1', [ctx.sessionId]);
        await this.audit.log(q, this.actor(ctx), { action: 'auth.mfa_verify', entityType: 'user', entityId: u.id, result: 'failure', details: { attempts } });
        return true;
      }
      await q.query('update users set failed_attempts = 0 where id = $1', [u.id]);
      const expiresAt = new Date(Date.now() + this.cfg.sessionHours * 3_600_000);
      await q.query('update sessions set pending_mfa = false, expires_at = $2 where id = $1', [ctx.sessionId, expiresAt]);
      await this.audit.log(q, this.actor(ctx), { action: 'auth.login', entityType: 'user', entityId: u.id, details: { mfa: true, recovery: usedRecovery } });
      return false;
    });
    if (failed) throw unauthorized('invalid_mfa_code');
    return this.me(ctx);
  }

  async adminResetMfa(ctx: AuthCtx, userId: string): Promise<void> {
    await this.db.tx(ctx, async (q) => {
      const r = await q.query('update users set mfa_enabled = false, mfa_secret = null, mfa_pending_secret = null, mfa_recovery = $2::jsonb where id = $1 returning id', [userId, '[]']);
      if (!r.rows[0]) throw notFound('user_not_found');
      await this.audit.log(q, this.actor(ctx), { action: 'auth.mfa_reset', entityType: 'user', entityId: userId });
    });
  }

  // ------------------------------------------------------------- sessions

  async listSessions(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          `select id, kind, created_at, last_seen_at, expires_at, ip, user_agent from sessions
           where user_id = $1 and revoked_at is null and expires_at > now() and pending_mfa = false order by last_seen_at desc`,
          [ctx.userId],
        )
      ).rows.map((s) => ({ ...s, current: s.id === ctx.sessionId })),
    );
  }

  async revokeSession(ctx: AuthCtx, id: string): Promise<void> {
    await this.db.tx(ctx, async (q) => {
      const r = await q.query('update sessions set revoked_at = now() where id = $1 and user_id = $2 and revoked_at is null returning id', [id, ctx.userId]);
      if (!r.rows[0]) throw notFound('session_not_found');
      await this.audit.log(q, this.actor(ctx), { action: 'auth.session_revoked', entityType: 'session', entityId: id });
    });
  }

  async revokeOtherSessions(ctx: AuthCtx): Promise<number> {
    return this.db.tx(ctx, async (q) => {
      const r = await q.query('update sessions set revoked_at = now() where user_id = $1 and id <> $2 and revoked_at is null returning id', [ctx.userId, ctx.sessionId ?? null]);
      await this.audit.log(q, this.actor(ctx), { action: 'auth.sessions_revoked_others', entityType: 'user', entityId: ctx.userId, details: { count: r.rows.length } });
      return r.rows.length;
    });
  }

  // ----------------------------------------------------------- API tokens

  async listTokens(ctx: AuthCtx) {
    return this.db.tx(ctx, async (q) =>
      (
        await q.query(
          'select id, name, scope, created_at, last_used_at, expires_at, revoked_at from api_tokens where user_id = $1 order by created_at desc',
          [ctx.userId],
        )
      ).rows,
    );
  }

  async createToken(ctx: AuthCtx, input: { name: string; scope?: string; expiresInDays?: number }) {
    const name = String(input?.name ?? '').trim();
    if (!name || name.length > 100) throw badRequest('invalid_token_name');
    const scope = input?.scope === 'write' ? 'write' : 'read';
    const days = input?.expiresInDays;
    if (days !== undefined && (!Number.isInteger(days) || days < 1 || days > 365)) throw badRequest('invalid_token_expiry');
    return this.db.tx(ctx, async (q) => {
      const secret = this.crypto.randomToken(32);
      const expires = days ? new Date(Date.now() + days * 86_400_000) : null;
      const r = await q.query(
        'insert into api_tokens(org_id, user_id, name, scope, secret_hash, expires_at) values ($1,$2,$3,$4,$5,$6) returning id, name, scope, created_at, expires_at',
        [ctx.orgId, ctx.userId, name, scope, this.crypto.sha256(secret), expires],
      );
      await this.audit.log(q, this.actor(ctx), { action: 'auth.token_created', entityType: 'api_token', entityId: r.rows[0].id, details: { scope } });
      // The token is shown once; only its hash is stored.
      return { ...r.rows[0], token: `atl_t.${ctx.orgId}.${r.rows[0].id}.${secret}` };
    });
  }

  async revokeToken(ctx: AuthCtx, id: string): Promise<void> {
    await this.db.tx(ctx, async (q) => {
      const r = await q.query('update api_tokens set revoked_at = now() where id = $1 and user_id = $2 and revoked_at is null returning id', [id, ctx.userId]);
      if (!r.rows[0]) throw notFound('token_not_found');
      await this.audit.log(q, this.actor(ctx), { action: 'auth.token_revoked', entityType: 'api_token', entityId: id });
    });
  }
}
