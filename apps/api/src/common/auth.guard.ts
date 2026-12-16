import { CanActivate, ExecutionContext, Inject, Injectable, SetMetadata } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Permission, can } from '@bunyan/metamodel';
import { AuthService } from '../auth/auth.service';
import { AppConfig, CONFIG } from '../config';
import { AppError, forbidden, unauthorized } from '../errors';
import { IS_PUBLIC, PERMISSION_KEY, RATE_LIMIT_KEY } from './auth-context';
import { RateLimiter } from './rate-limiter';

export const ALLOW_PENDING_MFA = 'bunyan:allow-pending-mfa';
/** Route that a session still waiting for its second factor may call. */
export const AllowPendingMfa = () => SetMetadata(ALLOW_PENDING_MFA, true);

/**
 * Global guard: rate limiting, session / API-token authentication and permission checks.
 * Everything is denied by default unless a route is marked @Public().
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AuthService,
    private readonly limiter: RateLimiter,
    @Inject(CONFIG) private readonly cfg: AppConfig,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const handler = context.getHandler();
    const cls = context.getClass();
    const ip: string = req.ip || req.socket?.remoteAddress || 'unknown';
    const userAgent: string | undefined = req.headers['user-agent'];

    // --- abuse prevention: rate limiting per client address
    const wait = this.limiter.hit(`ip:${ip}`, this.cfg.rateLimitPerMinute);
    if (wait) throw new AppError(429, 'rate_limited', { retryAfter: wait });
    const bucket = this.reflector.getAllAndOverride<string | undefined>(RATE_LIMIT_KEY, [handler, cls]);
    if (bucket) {
      const limit = bucket === 'login' ? this.cfg.loginRateLimitPerMinute : this.cfg.sensitiveRateLimitPerMinute;
      const w = this.limiter.hit(`${bucket}:${ip}`, limit);
      if (w) throw new AppError(429, 'rate_limited', { retryAfter: w });
    }

    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [handler, cls]);
    const header: string | undefined = req.headers['authorization'];
    const bearer = header?.startsWith('Bearer ') ? header.slice(7).trim() : undefined;

    if (isPublic) return true;
    if (!bearer) throw unauthorized('unauthenticated');

    const caller = await this.auth.resolve(bearer, { ip, userAgent });
    if (!caller) throw unauthorized('invalid_session');

    if (caller.tokenId) {
      const w = this.limiter.hit(`token:${caller.tokenId}`, this.cfg.rateLimitPerMinute / 2);
      if (w) throw new AppError(429, 'rate_limited', { retryAfter: w });
    }

    const { pendingMfa, ...ctx } = caller;
    if (pendingMfa && !this.reflector.getAllAndOverride<boolean>(ALLOW_PENDING_MFA, [handler, cls])) {
      throw unauthorized('mfa_required');
    }
    if (ctx.tokenId && ctx.scope === 'read' && !['GET', 'HEAD', 'OPTIONS'].includes(req.method)) {
      throw forbidden('token_read_only');
    }

    const needed = this.reflector.getAllAndOverride<Permission | '*' | undefined>(PERMISSION_KEY, [handler, cls]);
    if (needed && needed !== '*' && !this.auth.allows(ctx.role, ctx.username, needed)) {
      throw forbidden('permission_denied', { permission: needed });
    }
    req.auth = ctx;
    return true;
  }
}
