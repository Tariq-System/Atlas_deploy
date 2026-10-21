import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { AuthCtx, Authenticated, Public, RateLimit } from '../common/auth-context';
import { AllowPendingMfa } from '../common/auth.guard';
import { RateLimiter } from '../common/rate-limiter';
import { Auth, Client } from '../common/decorators';
import { AppError } from '../errors';
import { AuthService, ClientInfo } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly limiter: RateLimiter,
  ) {}

  @Public()
  @RateLimit('login')
  @Post('login')
  @HttpCode(200)
  login(@Body() body: { username?: string; password?: string }, @Client() client: ClientInfo) {
    const name = String(body?.username ?? '').trim().toLowerCase();
    // per-account throttle on top of the per-address limit
    const wait = this.limiter.hit(`login-user:${name}`, 20);
    if (wait) throw new AppError(429, 'rate_limited', { retryAfter: wait });
    return this.auth.login(body?.username as string, body?.password as string, client);
  }

  @Authenticated()
  @AllowPendingMfa()
  @Post('mfa/verify')
  @HttpCode(200)
  mfaVerify(@Auth() ctx: AuthCtx, @Body() body: { code?: string }, @Client() client: ClientInfo) {
    return this.auth.mfaVerify(ctx, body?.code as string, client);
  }

  @Authenticated()
  @AllowPendingMfa()
  @Post('logout')
  @HttpCode(204)
  async logout(@Auth() ctx: AuthCtx) {
    await this.auth.logout(ctx);
  }

  @Authenticated()
  @Get('me')
  me(@Auth() ctx: AuthCtx) {
    return this.auth.me(ctx);
  }

  @Authenticated()
  @Patch('me')
  async setLocale(@Auth() ctx: AuthCtx, @Body() body: { locale?: string }) {
    await this.auth.setLocale(ctx, body?.locale as string);
    return { ok: true };
  }

  @Authenticated()
  @Post('password')
  @HttpCode(204)
  async password(@Auth() ctx: AuthCtx, @Body() body: { current?: string; next?: string }) {
    await this.auth.changePassword(ctx, body?.current as string, body?.next as string);
  }

  @Authenticated()
  @Post('mfa/setup')
  mfaSetup(@Auth() ctx: AuthCtx) {
    return this.auth.mfaSetup(ctx);
  }

  @Authenticated()
  @Post('mfa/enable')
  mfaEnable(@Auth() ctx: AuthCtx, @Body() body: { code?: string }) {
    return this.auth.mfaEnable(ctx, body?.code as string);
  }

  @Authenticated()
  @Post('mfa/disable')
  @HttpCode(204)
  async mfaDisable(@Auth() ctx: AuthCtx, @Body() body: { password?: string; code?: string }) {
    await this.auth.mfaDisable(ctx, body?.password as string, body?.code as string);
  }

  @Authenticated()
  @Get('sessions')
  sessions(@Auth() ctx: AuthCtx) {
    return this.auth.listSessions(ctx);
  }

  @Authenticated()
  @Post('sessions/revoke-others')
  async revokeOthers(@Auth() ctx: AuthCtx) {
    return { revoked: await this.auth.revokeOtherSessions(ctx) };
  }

  @Authenticated()
  @Delete('sessions/:id')
  @HttpCode(204)
  async revokeSession(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    await this.auth.revokeSession(ctx, id);
  }

  @Authenticated()
  @Get('tokens')
  tokens(@Auth() ctx: AuthCtx) {
    return this.auth.listTokens(ctx);
  }

  @Authenticated()
  @Post('tokens')
  createToken(@Auth() ctx: AuthCtx, @Body() body: { name?: string; scope?: string; expiresInDays?: number }) {
    return this.auth.createToken(ctx, body as any);
  }

  @Authenticated()
  @Delete('tokens/:id')
  @HttpCode(204)
  async revokeToken(@Auth() ctx: AuthCtx, @Param('id') id: string) {
    await this.auth.revokeToken(ctx, id);
  }
}
